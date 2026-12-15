import { authInputSchema } from '@/lib/domain';
import { cookies } from 'next/headers';
import { assertOrigin,body,HttpError,json,route } from '@/lib/server/http';
import { userClient } from '@/lib/server/supabase';
import { config } from '@/lib/server/config';
import { rateLimit } from '@/lib/server/rate-limit';
import { demoActors } from '@/lib/demo-session';
export async function POST(request:Request){return route(async()=>{
  assertOrigin(request);const input=await body(request,authInputSchema,5000);
  await rateLimit(request,`auth:${input.action}`,input.action==='login'?15:6,900);
  const client=await userClient();const env=config();
  if(input.action==='login'){
    const {error}=await client.auth.signInWithPassword({email:input.email,password:input.password});
    if(error)throw new HttpError(401,'INVALID_CREDENTIALS','Unable to sign in. Check your credentials and email confirmation.');
    return json({ok:true,redirect:'/app/today'});
  }
  if(input.action==='signup'){
    if(env.demo)throw new HttpError(403,'DEMO_ONLY','Use the isolated demo. External email delivery is disabled here.');
    const {error}=await client.auth.signUp({email:input.email,password:input.password,options:{emailRedirectTo:`${env.appUrl}/auth/callback`}});
    if(error)throw new HttpError(400,'SIGNUP_FAILED','Account setup could not be completed. Please retry or contact your administrator.');
    return json({ok:true,message:'If registration is available, follow the confirmation email. Access still requires an invitation.'});
  }
  if(input.action==='recover'){
    if(env.demo)throw new HttpError(403,'DEMO_ONLY','External recovery emails are disabled in the demo. Start a new demo session.');
    const {error}=await client.auth.resetPasswordForEmail(input.email,{redirectTo:`${env.appUrl}/auth/callback?next=/recovery/update`});
    if(error)throw new HttpError(503,'RECOVERY_UNAVAILABLE','Password recovery is temporarily unavailable.');
    return json({ok:true,message:'If the account is eligible, recovery instructions will be sent.'});
  }
  if(input.action==='logout'){
    if(env.demo){
      for(const actor of demoActors){const actorClient=await userClient(actor);const {data:{user:actorUser}}=await actorClient.auth.getUser();if(actorUser){const {error}=await actorClient.auth.signOut({scope:'global'});if(error)throw new HttpError(503,'LOGOUT_FAILED','Logout could not be confirmed for every demo actor. Retry.');}}
    }else{const {error}=await client.auth.signOut({scope:'global'});if(error)throw new HttpError(503,'LOGOUT_FAILED','Logout could not be confirmed. Retry.');}
    const jar=await cookies();for(const cookie of jar.getAll())if(cookie.name.startsWith('sb-')||cookie.name.startsWith('qf-'))jar.delete(cookie.name);
    return json({ok:true,redirect:'/login'});
  }
  const {data:{user}}=await client.auth.getUser();if(!user)throw new HttpError(401,'SESSION_REQUIRED','Sign in to continue.');
  if(input.action==='update_password'){
    const {data}=await client.auth.getClaims();const amr=data?.claims.amr as {method:string;timestamp:number}[]|undefined;
    if(!amr?.some(a=>['recovery','otp','password','totp','mfa/totp'].includes(a.method)&&Date.now()/1000-a.timestamp<600))throw new HttpError(403,'REAUTH_REQUIRED','Sign in again or use a fresh recovery link.');
    const {error}=await client.auth.updateUser({password:input.password});if(error)throw new HttpError(422,'PASSWORD_FAILED','Password could not be updated.');return json({ok:true});
  }
  if(input.action==='mfa_list'){const {data,error}=await client.auth.mfa.listFactors();if(error)throw new HttpError(503,'MFA_UNAVAILABLE','Two-step verification is unavailable.');return json({data:data.totp.map(f=>({id:f.id,friendly_name:f.friendly_name,status:f.status}))});}
  if(input.action==='mfa_enroll'){const {data,error}=await client.auth.mfa.enroll({factorType:'totp',friendlyName:'QuoteFlow authenticator'});if(error)throw new HttpError(422,'MFA_FAILED','Authenticator setup could not be started.');return json({...data,data});}
  const {error}=await client.auth.mfa.challengeAndVerify({factorId:input.factor_id,code:input.code});if(error)throw new HttpError(401,'MFA_INVALID','The verification code was not accepted.');
  if(input.action==='mfa_unenroll'){const {error}=await client.auth.mfa.unenroll({factorId:input.factor_id});if(error)throw new HttpError(403,'MFA_FAILED','Authenticator could not be removed.');}
  return json({ok:true});
});}
