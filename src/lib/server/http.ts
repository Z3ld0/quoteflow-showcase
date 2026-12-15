import { NextResponse } from 'next/server';
import { z } from 'zod';

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}
export const privateHeaders = { 'Cache-Control': 'private, no-store, max-age=0', Vary: 'Cookie', 'X-Content-Type-Options': 'nosniff' };
export function json(data: unknown, status = 200) { return NextResponse.json(data, { status, headers: privateHeaders }); }

/** One bounded, timed reader shared by JSON and multipart upload handlers. */
export async function boundedBytes(request: Request, maxBytes: number): Promise<Buffer> {
  const declaredLength = request.headers.get('content-length');
  if (declaredLength !== null && (!/^\d+$/.test(declaredLength) || !Number.isSafeInteger(Number(declaredLength)))) throw new HttpError(400, 'INVALID_INPUT', 'Invalid request length.');
  if (declaredLength !== null && Number(declaredLength) > maxBytes) throw new HttpError(413, 'TOO_LARGE', 'Request is too large.');
  if (!request.body) throw new HttpError(400, 'INVALID_INPUT', 'A request body is required.');
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = []; let size = 0;
  let deadlineReached = false;
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => { timeout = setTimeout(() => {
    deadlineReached = true;
    void reader.cancel().catch(() => undefined);
    reject(new HttpError(408, 'REQUEST_TIMEOUT', 'Request timed out. Please retry.'));
  }, 15_000); });
  try {
    while (true) { const chunk = await Promise.race([reader.read(), deadline]); if (deadlineReached) throw new HttpError(408, 'REQUEST_TIMEOUT', 'Request timed out. Please retry.'); if (chunk.done) break; size += chunk.value.byteLength; if (size > maxBytes) { await reader.cancel(); throw new HttpError(413, 'TOO_LARGE', 'Request is too large.'); } chunks.push(chunk.value); }
    return Buffer.concat(chunks);
  } catch (error) { if (error instanceof HttpError) throw error; throw new HttpError(400, 'INVALID_INPUT', 'Invalid request body.'); }
  finally { clearTimeout(timeout); reader.releaseLock(); }
}

export async function body<T>(request: Request, schema: z.ZodType<T>, maxBytes = 96_000): Promise<T> {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') ?? '')) throw new HttpError(415, 'CONTENT_TYPE', 'JSON required.');
  const bytes = await boundedBytes(request, maxBytes);
  try {
    const result = schema.safeParse(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)));
    if (!result.success) throw new HttpError(422, 'INVALID_INPUT', result.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join('; '));
    return result.data;
  } catch (error) { if (error instanceof HttpError) throw error; throw new HttpError(400, 'INVALID_INPUT', 'Invalid request body.'); }
}

export function assertOrigin(request: Request) {
  const configured = process.env.APP_URL ?? 'http://127.0.0.1:3000';
  const expected = new URL(configured).origin;
  if (request.headers.get('origin') !== expected || request.headers.get('sec-fetch-site') === 'cross-site') throw new HttpError(403, 'CSRF', 'Request origin is not allowed.');
}

export function databaseError(error: { code?: string; message: string }): never {
  const businessMessages:Record<string,string>={
    QUOTE_NOT_SENDABLE:'Save a non-zero draft with a valid expiry date before recording delivery.',
    APPROVAL_REQUIRED:'Approve the current proposal before creating a job or recording a deposit.',
    COMMENT_REQUIRED:'Add a comment to explain the requested changes.',
    DELIVERY_REFERENCE_REQUIRED:'Add a reference describing how the proposal was delivered.',
    CANNOT_REVOKE_SELF:'Another owner must review removal of your own access.',
    DISCOUNT_REVIEW_REQUIRED:'A different owner must review this discount before delivery.'
  };
  const businessCode=Object.keys(businessMessages).find(code=>error.message.includes(code));
  if(businessCode)throw new HttpError(422,businessCode,businessMessages[businessCode]);
  if (['40001', '23505', 'QF409'].includes(error.code ?? '') || /CONFLICT|STALE|superseded/i.test(error.message)) throw new HttpError(409, 'CONFLICT', 'This record changed. Reload the latest version; your draft has been kept.');
  if (/AUTH_REQUIRED|SESSION_REQUIRED|SESSION_REVOKED/i.test(error.message)) throw new HttpError(401, 'SESSION_REQUIRED', 'Sign in again to continue.');
  if (/RATE_LIMIT|QUOTA_EXCEEDED/i.test(error.message)) throw new HttpError(429, 'RATE_LIMITED', 'The request limit has been reached. Please retry later.');
  if (error.code === '42501' || /FORBIDDEN|MFA|permission|expired|not authorized|DEMO_DISABLED/i.test(error.message)) throw new HttpError(403, 'FORBIDDEN', /MFA/i.test(error.message) ? 'Recent two-step verification is required.' : 'This action is not permitted or this access has expired.');
  if (/NOT_FOUND/i.test(error.message)) throw new HttpError(404, 'NOT_FOUND', 'The record is unavailable or you do not have access.');
  if (['22023', '22P02', '23514', '23503', '22003', '22007'].includes(error.code ?? '') || /INVALID_|DISCOUNT_EXCEEDS|DISCOUNT_REVIEW_REQUIRED/i.test(error.message)) throw new HttpError(422, 'INVALID_INPUT', 'The submitted data does not meet the business rules.');
  throw new HttpError(503, 'DATABASE_UNAVAILABLE', 'The operation could not be confirmed. Please retry.');
}

export async function route(work: () => Promise<Response>): Promise<Response> {
  const requestId = crypto.randomUUID();
  try { const response = await work(); response.headers.set('X-Request-ID', requestId); return response; }
  catch (error) {
    if (error instanceof HttpError) { const response = json({ error: { code: error.code, message: error.message, request_id: requestId }, message: error.message }, error.status); response.headers.set('X-Request-ID', requestId); return response; }
    console.error(JSON.stringify({ event: 'request_failed', request_id: requestId, error_type: error instanceof Error ? error.name : 'UnknownError' }));
    const response = json({ error: { code: 'INTERNAL', message: 'The operation could not be confirmed. Please retry.', request_id: requestId } }, 500); response.headers.set('X-Request-ID', requestId); return response;
  }
}
