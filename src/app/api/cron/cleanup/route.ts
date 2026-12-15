import { timingSafeEqual } from 'node:crypto';
import { internalClient } from '@/lib/server/supabase';
import { config } from '@/lib/server/config';
import { databaseError,HttpError,json,route } from '@/lib/server/http';
import { z } from 'zod';
export const runtime='nodejs';
export const maxDuration=60;
// Scheduling is configured outside the app. POST only, authenticated internal job.
export async function POST(request:Request){return route(async()=>{
  const expected=process.env.CRON_SECRET;const token=request.headers.get('authorization')?.replace(/^Bearer /,'');
  if(!expected||!token||Buffer.byteLength(token)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(expected),Buffer.from(token)))throw new HttpError(401,'UNAUTHORIZED','Unauthorized.');
  if(!config().demo)throw new HttpError(403,'DEMO_DISABLED','Demo cleanup is disabled in this environment.');
  const client=internalClient();
  const {data:result,error}=await client.rpc('qf_cleanup_demo');if(error)databaseError(error);
  const data=z.object({workspaces_deleted:z.number().int().nonnegative(),pending_user_ids:z.array(z.uuid()).max(100)}).loose().parse(result);
  let removed=0;let pending=0;
  const batch=data.pending_user_ids.slice(0,3);
  pending=data.pending_user_ids.length-batch.length;
  await Promise.all(batch.map(async userId=>{
    if(typeof userId!=='string'||!/^[0-9a-f-]{36}$/i.test(userId)){pending++;return;}
    const [{data:userData,error:userError},staff,customers]=await Promise.all([
      client.auth.admin.getUserById(userId),
      client.from('memberships').select('id').eq('user_id',userId).eq('active',true).limit(1),
      client.from('customer_memberships').select('id').eq('user_id',userId).eq('active',true).limit(1)
    ]);
    if(userError?.status===404){const result=await client.rpc('qf_complete_identity_cleanup',{p_user_id:userId});if(result.error)pending++;return;}
    if(userError||staff.error||customers.error||!userData.user?.is_anonymous||staff.data?.length||customers.data?.length){pending++;return;}
    const deleted=await client.auth.admin.deleteUser(userId);
    if(deleted.error){pending++;return;}
    const completed=await client.rpc('qf_complete_identity_cleanup',{p_user_id:userId});if(completed.error)pending++;else removed++;
  }));
  return json({ok:true,workspaces_deleted:data?.workspaces_deleted??0,identities_deleted:removed,pending_identity_cleanup:pending});
});}
