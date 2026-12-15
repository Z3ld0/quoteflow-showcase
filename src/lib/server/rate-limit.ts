import 'server-only';
import { createHmac } from 'node:crypto';
import { internalClient } from './supabase';
import { HttpError } from './http';

export async function rateLimit(request: Request, scope: string, limit: number, windowSeconds = 900, identity?: string) {
  const salt = process.env.RATE_LIMIT_SALT;
  if (!salt) throw new HttpError(503,'SETUP_REQUIRED','Shared abuse controls must be configured before this action.');
  const configuredLimit=process.env[`RATE_LIMIT_${scope.replace(/[^a-z0-9]/gi,'_').toUpperCase()}`];
  if(configuredLimit!==undefined){const value=Number(configuredLimit);if(!Number.isInteger(value)||value<1||value>1000)throw new HttpError(503,'SETUP_REQUIRED','An abuse-control threshold is invalid.');limit=value;}
  // On Vercel x-vercel-forwarded-for is supplied by the trusted ingress. Locally use a fixed bucket.
  const address = process.env.VERCEL ? request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown' : 'local';
  const key=createHmac('sha256',salt).update(`${scope}:${identity ?? address}`).digest('hex');
  const {data,error}=await internalClient().rpc('qf_rate_limit',{p_scope:scope,p_key:key,p_limit:limit,p_window_seconds:windowSeconds});
  if(error) throw new HttpError(503,'RATE_LIMIT_UNAVAILABLE','Abuse controls are unavailable. Please retry later.');
  if(!data) throw new HttpError(429,'RATE_LIMITED','Too many attempts. Please try again later.');
}
