import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { activeDemoActor,demoCookieName } from '@/lib/demo-session';

export async function proxy(request: NextRequest) {
  const nonce=Buffer.from(crypto.randomUUID()).toString('base64');
  const development=process.env.NODE_ENV!=='production';
  const https=request.nextUrl.protocol==='https:';
  const csp=["default-src 'self'",`script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${development ? " 'unsafe-eval'" : ''}`,"style-src 'self' 'unsafe-inline'","img-src 'self' data: blob:","font-src 'self'","connect-src 'self'"+(development?' ws:':''),"object-src 'none'","base-uri 'self'","form-action 'self'","frame-ancestors 'none'",...(https?['upgrade-insecure-requests']:[])].join('; ');
  const headers=new Headers(request.headers);headers.set('x-nonce',nonce);headers.set('Content-Security-Policy',csp);
  let response=NextResponse.next({request:{headers}});
  const privatePage=/^\/(app|portal|api|auth)(\/|$)/.test(request.nextUrl.pathname);
  if(privatePage && process.env.SUPABASE_URL && process.env.SUPABASE_PUBLISHABLE_KEY){
    const actor=activeDemoActor(request.cookies.get('qf-demo-active')?.value,process.env.DEMO_ENABLED==='true'&&process.env.APP_ENV!=='production');
    const name=demoCookieName(actor);
    const client=createServerClient(process.env.SUPABASE_URL,process.env.SUPABASE_PUBLISHABLE_KEY,{
      cookieOptions:{...(name?{name}:{}),httpOnly:true,secure:request.nextUrl.protocol==='https:',sameSite:'lax',path:'/'},
      cookies:{encode:'tokens-only',getAll:()=>request.cookies.getAll(),setAll:values=>{for(const {name,value} of values)request.cookies.set(name,value);const refreshedHeaders=new Headers(request.headers);refreshedHeaders.set('x-nonce',nonce);refreshedHeaders.set('Content-Security-Policy',csp);response=NextResponse.next({request:{headers:refreshedHeaders}});for(const {name,value,options} of values)response.cookies.set(name,value,{...options,httpOnly:true,secure:request.nextUrl.protocol==='https:',sameSite:'lax',path:'/'});}}
    });
    // Refresh runs only here or in route handlers, where Set-Cookie is allowed.
    await client.auth.getUser();
  }
  response.headers.set('Content-Security-Policy',csp);
  if(privatePage || response.headers.has('set-cookie')){response.headers.set('Cache-Control','private, no-store, max-age=0');response.headers.append('Vary','Cookie');}
  return response;
}
export const config={matcher:['/((?!_next/static|_next/image|favicon.ico|icons/|sw.js|manifest.webmanifest|offline.html).*)']};
