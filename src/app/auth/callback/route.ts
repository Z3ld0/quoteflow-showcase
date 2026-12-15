import { NextResponse } from 'next/server';
import { userClient } from '@/lib/server/supabase';
import { config } from '@/lib/server/config';
import { privateHeaders } from '@/lib/server/http';
export async function GET(request:Request){
  const url=new URL(request.url);const next=url.searchParams.get('next');
  const target=next==='/recovery/update'?'/recovery/update':'/app/today';
  try{const client=await userClient();const code=url.searchParams.get('code');
    if(code){const {error}=await client.auth.exchangeCodeForSession(code);if(!error)return NextResponse.redirect(new URL(target,config().appUrl),{headers:privateHeaders});}
    const tokenHash=url.searchParams.get('token_hash');const type=url.searchParams.get('type');
    if(tokenHash&&['invite','recovery','signup','email'].includes(type??'')){
      const {error}=await client.auth.verifyOtp({token_hash:tokenHash,type:type as 'invite'|'recovery'|'signup'|'email'});
      if(!error)return NextResponse.redirect(new URL(type==='recovery'?'/recovery/update':target,config().appUrl),{headers:privateHeaders});
    }
  }catch{/* Do not expose provider or token details in URLs/logs. */}
  return NextResponse.redirect(new URL('/login?error=callback',config().appUrl),{headers:privateHeaders});
}
