import { commandSchema } from '@/lib/domain';
import { context,userClient } from '@/lib/server/supabase';
import { assertOrigin,body,databaseError,HttpError,json,route } from '@/lib/server/http';
import { rateLimit } from '@/lib/server/rate-limit';
export async function POST(request:Request){return route(async()=>{
  assertOrigin(request);const payload=await body(request,commandSchema);
  if(payload.action==='accept_invitation'){
    const client=await userClient();const {data:{user}}=await client.auth.getUser();if(!user)throw new HttpError(401,'SESSION_REQUIRED','Sign in to accept your invitation.');
    await rateLimit(request,'invitation-consume',6,900,user.id);const {data,error}=await client.rpc('qf_command',{payload:{...payload,request_id:crypto.randomUUID()}});if(error)databaseError(error);return json({data,ok:true});
  }
  const ctx=await context();
  await rateLimit(request,'commands',120,60,ctx.user.id);
  const {data,error}=await ctx.supabase.rpc('qf_command',{payload:{...payload,organization_id:ctx.organization.id,request_id:crypto.randomUUID()}});
  if(error)databaseError(error);return json({data,ok:true});
});}
