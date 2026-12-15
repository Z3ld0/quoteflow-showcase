import { z } from 'zod';
import { userClient } from '@/lib/server/supabase';
import { HttpError,json,route } from '@/lib/server/http';
export async function GET(_request:Request,{params}:{params:Promise<{slug:string}>}){return route(async()=>{
  const {slug}=await params;if(!z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(80).safeParse(slug).success)throw new HttpError(404,'NOT_FOUND','Business not found.');
  const {data,error}=await (await userClient()).rpc('qf_public_business',{p_slug:slug});if(error||!data)throw new HttpError(404,'NOT_FOUND','Business not found or public requests are not configured.');return json({data});
});}
