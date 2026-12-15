import { publicRequestSchema } from '@/lib/domain';
import { internalClient } from '@/lib/server/supabase';
import { assertOrigin,body,databaseError,HttpError,json,route } from '@/lib/server/http';
import { rateLimit } from '@/lib/server/rate-limit';
export async function POST(request:Request,{params}:{params:Promise<{slug:string}>}){return route(async()=>{
  assertOrigin(request);await rateLimit(request,'public-intake',5,3600);const {slug}=await params;
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)||slug.length>80)throw new HttpError(404,'NOT_FOUND','Business not found.');
  const payload=await body(request,publicRequestSchema,10000);
  const {data,error}=await internalClient().rpc('qf_request_quote',{p_slug:slug,p_payload:payload});if(error)databaseError(error);return json({data,ok:true},201);
});}
