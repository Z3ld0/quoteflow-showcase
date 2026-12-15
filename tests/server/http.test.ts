import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { assertOrigin, body, boundedBytes, databaseError, HttpError, json, route } from '../../src/lib/server/http';

const url = 'http://127.0.0.1:3000/api/commands';
const schema = z.object({ name: z.string() }).strict();
const request = (value: string, headers: Record<string, string> = {}) => new Request(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: value });
afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); vi.useRealTimers(); });

describe('BFF bounded JSON request parsing', () => {
  it('accepts JSON media type with charset and validates the allowlist', async () => {
    await expect(body(request('{"name":"Fictional"}', { 'content-type': 'application/json; charset=utf-8' }), schema)).resolves.toEqual({ name: 'Fictional' });
    await expect(body(request('{"name":"Fictional","role":"owner"}'), schema)).rejects.toMatchObject({ status: 422, code: 'INVALID_INPUT' });
  });
  it('rejects misleading media types and malformed JSON', async () => {
    await expect(body(request('{}', { 'content-type': 'application/jsonp' }), schema)).rejects.toMatchObject({ status: 415 });
    await expect(body(request('{invalid'), schema)).rejects.toMatchObject({ status: 400 });
  });
  it('enforces declared size and streamed byte size without trusting Content-Length', async () => {
    await expect(body(request('{}', { 'content-length': '97' }), schema, 20)).rejects.toMatchObject({ status: 413 });
    await expect(body(request('{"name":"A sufficiently long value"}'), schema, 20)).rejects.toMatchObject({ status: 413 });
    await expect(body(request('{}', { 'content-length': '-1' }), schema)).rejects.toMatchObject({ status: 400 });
    await expect(body(request('{}', { 'content-length': 'NaN' }), schema)).rejects.toMatchObject({ status: 400 });
  });
  it('measures UTF-8 bytes rather than character count', async () => {
    await expect(body(request('{"name":"ééééé"}'), schema, 18)).rejects.toMatchObject({ status: 413 });
  });
  it('applies the same bounded byte reader to non-JSON upload requests', async () => {
    const upload = new Request(url, { method: 'POST', headers: { 'content-type': 'multipart/form-data; boundary=sample' }, body: 'a'.repeat(30) });
    await expect(boundedBytes(upload, 20)).rejects.toMatchObject({ status: 413 });
  });
  it('rejects malformed UTF-8 rather than silently replacing bytes', async () => {
    const bytes = new Uint8Array([123, 34, 110, 97, 109, 101, 34, 58, 34, 0xff, 34, 125]);
    await expect(body(new Request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: bytes }), schema)).rejects.toMatchObject({ status: 400 });
  });
  it('terminates an incomplete slow body with an actionable timeout', async () => {
    vi.useFakeTimers();
    const stream = new ReadableStream<Uint8Array>({ start() { /* Intentionally never complete. */ } });
    const slow = new Request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: stream, duplex: 'half' } as RequestInit & { duplex: 'half' });
    const parsed = body(slow, schema);
    const assertion = expect(parsed).rejects.toMatchObject({ status: 408, code: 'REQUEST_TIMEOUT' });
    await vi.advanceTimersByTimeAsync(15_001);
    await assertion;
  });
});

describe('CSRF origin enforcement', () => {
  it('requires exact configured origin even when cookies use SameSite', () => {
    vi.stubEnv('APP_URL', 'https://quotes.sample.example');
    expect(() => assertOrigin(new Request(url, { headers: { origin: 'https://quotes.sample.example', 'sec-fetch-site': 'same-origin' } }))).not.toThrow();
    for (const origin of ['https://evil.example', 'https://quotes.sample.example.evil.example', 'null', 'http://quotes.sample.example', '']) {
      expect(() => assertOrigin(new Request(url, { headers: { origin } }))).toThrow(HttpError);
    }
    expect(() => assertOrigin(new Request(url, { headers: { origin: 'https://quotes.sample.example', 'sec-fetch-site': 'cross-site' } }))).toThrow(HttpError);
  });
});

describe('private responses and redacted failures', () => {
  it('uses no-store for all JSON success and error responses', async () => {
    const response = await route(async () => json({ ok: true }));
    expect(response.headers.get('cache-control')).toContain('private, no-store');
    expect(response.headers.get('vary')).toContain('Cookie');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/);
  });
  it('correlates typed errors without exposing underlying exception content', async () => {
    const response = await route(async () => { throw new HttpError(409, 'CONFLICT', 'Reload the latest version.'); });
    const result = await response.json();
    expect(response.status).toBe(409);
    expect(result.error.request_id).toBe(response.headers.get('x-request-id'));
  });
  it('redacts unknown errors from response and structured log', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const response = await route(async () => { throw new Error('secret-token-and-private-document'); });
    expect(response.status).toBe(500);
    expect(JSON.stringify(await response.json())).not.toContain('secret-token');
    expect(JSON.stringify(log.mock.calls)).not.toContain('secret-token');
  });
  it.each([
    [{ code: '40001', message: 'STALE_VERSION' }, 409],
    [{ code: 'P0001', message: 'INVALID_DISCOUNT' }, 422],
    [{ code: 'P0001', message: 'AUTH_REQUIRED' }, 401],
    [{ code: '42501', message: 'MFA_REQUIRED' }, 403],
    [{ code: 'P0001', message: 'RATE_LIMITED' }, 429],
    [{ code: '23503', message: 'foreign key violation' }, 422],
    [{ code: 'XX000', message: 'database internals' }, 503],
  ])('maps known database failures to recoverable HTTP statuses', (error, status) => {
    try { databaseError(error); } catch (failure) { expect(failure).toMatchObject({ status }); return; }
    throw new Error('Expected a typed HTTP failure.');
  });
});
