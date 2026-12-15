import { z } from 'zod';
import { cookies } from 'next/headers';
import { assertOrigin,body,databaseError,HttpError,json,route } from '@/lib/server/http';
import { config } from '@/lib/server/config';
import { userClient,internalClient } from '@/lib/server/supabase';
import { rateLimit } from '@/lib/server/rate-limit';
import { demoActors,type DemoActor } from '@/lib/demo-session';
const inputSchema=z.discriminatedUnion('action',[
  z.object({action:z.literal('start')}).strict(),
  z.object({action:z.literal('reset')}).strict(),
  z.object({action:z.literal('switch'),actor:z.enum(demoActors),quote_id:z.uuid().optional()}).strict()
]);
async function activate(actor:DemoActor,organizationId?:string){
  const jar=await cookies();const options={httpOnly:true,secure:new URL(config().appUrl).protocol==='https:',sameSite:'lax' as const,path:'/',maxAge:7200};
  jar.set('qf-demo-active',actor,options);
  if(organizationId)jar.set('qf-organization',organizationId,options);else jar.delete('qf-organization');
}
export async function POST(request:Request){return route(async()=>{
  assertOrigin(request);
  if(!config().demo)throw new HttpError(503,'DEMO_UNAVAILABLE','The authenticated demo is not configured in this environment. The sample preview is read-only.');
  const input=await body(request,inputSchema);
  const ownerClient=await userClient('owner');
  const {data:{user:owner}}=await ownerClient.auth.getUser();
  if(owner&&!owner.is_anonymous)throw new HttpError(409,'SIGNED_IN','Sign out before starting an isolated demo.');
  if(input.action==='start'){
    await rateLimit(request,'demo:start',12,3600);
    if(!owner){const {error}=await ownerClient.auth.signInAnonymously();if(error)throw new HttpError(503,'DEMO_AUTH_UNAVAILABLE','Anonymous demo authentication is unavailable.');}
    let bootstrap=await ownerClient.rpc('qf_bootstrap_demo');
    if(bootstrap.error?.message.includes('DEMO_IDENTITY_EXPIRED')){
      const ended=await ownerClient.auth.signOut({scope:'global'});if(ended.error)throw new HttpError(503,'DEMO_AUTH_UNAVAILABLE','The expired demo session could not be closed. Please retry.');
      const fresh=await ownerClient.auth.signInAnonymously();if(fresh.error)throw new HttpError(503,'DEMO_AUTH_UNAVAILABLE','A new demo identity could not be created.');
      const jar=await cookies();for(const cookie of jar.getAll())if(/^qf-demo-(owner_review|customer|coordinator|estimator)-auth/.test(cookie.name))jar.delete(cookie.name);
      bootstrap=await ownerClient.rpc('qf_bootstrap_demo');
    }
    if(bootstrap.error)databaseError(bootstrap.error);await activate('owner');return json({data:bootstrap.data,redirect:'/app/today'});
  }
  if(!owner)throw new HttpError(401,'SESSION_REQUIRED','Start a demo before choosing a perspective.');
  await rateLimit(request,`demo:${input.action}`,input.action==='switch'?60:6,3600,owner.id);
  if(input.action==='reset'){
    const {data,error}=await ownerClient.rpc('qf_reset_demo');if(error)databaseError(error);
    const jar=await cookies();for(const cookie of jar.getAll())if(/^qf-demo-(owner_review|customer|coordinator|estimator)-auth/.test(cookie.name))jar.delete(cookie.name);
    await activate('owner');return json({data,redirect:'/app/today'});
  }
  // An owner-session attestation and a bounded DB lease precede creation of a
  // separate provider-issued identity. No production equivalent exists.
  const actorClient=await userClient(input.actor);
  if(input.actor!=='owner'){
    const service=internalClient();
    const reservation=await service.rpc('qf_reserve_demo_actor',{p_owner_user_id:owner.id,p_actor_role:input.actor});if(reservation.error)databaseError(reservation.error);
    const lease=z.object({user_id:z.uuid().nullable(),lease_id:z.uuid().nullable(),busy:z.boolean()}).parse(reservation.data);
    if(lease.busy)throw new HttpError(409,'CONFLICT','This perspective is being prepared in another tab. Please retry.');
    const {data:{user:existing}}=await actorClient.auth.getUser();
    if(lease.user_id){
      if(existing?.id!==lease.user_id||!existing.is_anonymous)throw new HttpError(409,'CONFLICT','This perspective session is unavailable. Reset your demo to create a fresh one.');
    }else{
      if(!lease.lease_id)throw new HttpError(503,'DEMO_AUTH_UNAVAILABLE','This demo perspective could not be reserved.');
      const signedIn=existing?.is_anonymous?{data:{user:existing},error:null}:await actorClient.auth.signInAnonymously();
      if(signedIn.error||!signedIn.data.user)throw new HttpError(503,'DEMO_AUTH_UNAVAILABLE','This demo perspective could not be authenticated. Please retry after a minute.');
      const actorUser=signedIn.data.user;
      const provision=await service.rpc('qf_provision_demo_actor',{p_owner_user_id:owner.id,p_actor_user_id:actorUser.id,p_actor_role:input.actor,p_lease_id:lease.lease_id});
      if(provision.error){
        // Confirm an ambiguous network outcome before considering the operation
        // failed. Preserve this provider identity so a safe retry can reuse it.
        const confirmation=await service.rpc('qf_reserve_demo_actor',{p_owner_user_id:owner.id,p_actor_role:input.actor});
        const confirmed=z.object({user_id:z.uuid().nullable()}).safeParse(confirmation.data);
        if(confirmation.error||!confirmed.success||confirmed.data.user_id!==actorUser.id)databaseError(provision.error);
      }
    }
  }
  const {data:membership}=await actorClient.from(input.actor==='customer'?'customer_memberships':'memberships').select('organization_id').eq('active',true).limit(1).maybeSingle();
  const organizationId=membership?.organization_id;
  if(!organizationId)throw new HttpError(403,'MEMBERSHIP_REQUIRED','This demo perspective is unavailable or expired.');
  let redirect='/app/today';
  if(input.actor==='customer'){
    let visible=actorClient.from('quotes').select('id').eq('organization_id',organizationId).is('archived_at',null);
    if(input.quote_id)visible=visible.eq('id',input.quote_id);
    const {data:quote,error}=await visible.order('created_at').limit(1).maybeSingle();if(error)databaseError(error);
    if(!quote)throw new HttpError(404,'NOT_FOUND','No current delivered proposal is available for this demo customer.');redirect=`/portal/quotes/${quote.id}`;
  }else if(input.actor==='owner_review')redirect='/app/quotes';else if(input.actor==='estimator')redirect='/app/opportunities';
  if(input.actor!=='customer'&&input.quote_id){const {data:quote}=await actorClient.from('quotes').select('id').eq('id',input.quote_id).eq('organization_id',organizationId).maybeSingle();if(quote)redirect=`/app/quotes/${quote.id}`;}
  await activate(input.actor,organizationId);return json({ok:true,redirect});
});}
