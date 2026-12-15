import { cookies } from 'next/headers';
import { z } from 'zod';
import { config } from '@/lib/server/config';
import { context, userClient } from '@/lib/server/supabase';
import { assertOrigin, body, HttpError, json, route } from '@/lib/server/http';
import { activeDemoActor } from '@/lib/demo-session';
export const dynamic='force-dynamic';
export async function GET(){return route(async()=>{
  const base={configured:config().configured,user:null,organization:null,membership:null,demo:config().demo,demo_actor:activeDemoActor((await cookies()).get('qf-demo-active')?.value,config().demo)};
  if(!base.configured)return json(base);
  const client=await userClient();const {data:{user}}=await client.auth.getUser();
  if(!user)return json(base);
  try{const ctx=await context();return json({...base,user:{id:user.id,email:user.email,is_anonymous:user.is_anonymous},organization:ctx.organization,membership:ctx.membership,organizations:ctx.memberships.map(m=>m.organizations)});}
  catch(e){if(e instanceof HttpError&&e.status===403)return json({...base,user:{id:user.id,email:user.email},access_error:e.code});throw e;}
});}
export async function POST(request:Request){return route(async()=>{
  assertOrigin(request);const input=await body(request,z.object({organization_id:z.uuid()}).strict());const ctx=await context();
  if(!ctx.memberships.some(m=>m.organization_id===input.organization_id))throw new HttpError(403,'FORBIDDEN','Workspace is not available.');
  (await cookies()).set('qf-organization',input.organization_id,{httpOnly:true,sameSite:'lax',secure:new URL(config().appUrl).protocol==='https:',path:'/'});
  return json({ok:true});
});}
