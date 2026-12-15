import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { z } from 'zod';
import type { Database, Tables } from '@/lib/database.types';
import { config } from './config';
import { HttpError } from './http';
import { activeDemoActor,demoCookieName,type DemoActor } from '@/lib/demo-session';

// One instance per request. All Auth work happens on the BFF; cookies never enter JS.
export async function userClient(actorOverride?: DemoActor) {
  const env = config();
  if (!env.configured) throw new HttpError(503, 'SETUP_REQUIRED', 'Supabase is not configured. No data has been saved.');
  const jar = await cookies();
  const actor=actorOverride??activeDemoActor(jar.get('qf-demo-active')?.value,env.demo);
  if(actor!=='owner'&&!env.demo)throw new HttpError(403,'DEMO_DISABLED','Demo actors are disabled in this environment.');
  const name=demoCookieName(actor);
  return createServerClient<Database>(env.url, env.key, {
    cookieOptions: { ...(name?{name}:{}), httpOnly: true, secure: env.production && new URL(env.appUrl).protocol === 'https:', sameSite: 'lax', path: '/' },
    cookies: { encode: 'tokens-only', getAll: () => jar.getAll(), setAll: values => { for (const {name,value,options} of values) jar.set(name, value, {...options, httpOnly: true, secure: new URL(env.appUrl).protocol === 'https:', sameSite: 'lax', path: '/'}); } },
    global: { fetch: (url, init) => fetch(url, { ...init, cache: 'no-store', signal: init?.signal ?? AbortSignal.timeout(12_000) }) }
  });
}

export function internalClient() {
  const env = config();
  if (!env.configured || !env.service) throw new HttpError(503, 'SETUP_REQUIRED', 'The shared abuse-control store is not configured.');
  return createClient<Database>(env.url, env.service, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (url,init) => fetch(url,{...init,cache:'no-store',signal:AbortSignal.timeout(12_000)}) } });
}

const organizationValues=z.object({currency:z.literal('CAD'),locale:z.enum(['en-CA','es']),tax_config:z.array(z.object({name:z.string(),rate_bps:z.number().int().min(0).max(10000)}))});
type Organization = Omit<Tables<'organizations'>,'currency'|'locale'|'tax_config'> & z.infer<typeof organizationValues> & { expires_at: string | null };
function normalizeOrganization(row:Tables<'organizations'>):Organization {
  const result=organizationValues.safeParse(row);
  if(!result.success)throw new HttpError(503,'DATABASE_UNAVAILABLE','Workspace configuration is invalid.');
  return {...row,...result.data,expires_at:null};
}
type WorkspaceMembership = {
  id: string;
  organization_id: string;
  user_id: string;
  active: boolean;
  role: 'owner' | 'coordinator' | 'estimator' | 'customer';
  display_name: string;
  organizations: Organization;
  customer_id?: string;
};
const staffRole = z.enum(['owner','coordinator','estimator']);

export async function context() {
  const supabase = await userClient();
  const {data: {user}, error} = await supabase.auth.getUser();
  if (error || !user) throw new HttpError(401, 'SESSION_REQUIRED', 'Sign in to continue.');
  const {data: memberships, error: memberError} = await supabase.from('memberships').select('*, organizations(*)').eq('user_id',user.id).eq('active',true);
  if (memberError) throw new HttpError(503,'DATABASE_UNAVAILABLE','Workspace configuration is unavailable.');
  const desired = (await cookies()).get('qf-organization')?.value;
  const {data: customers,error: customerError} = await supabase.from('customer_memberships').select('*').eq('user_id',user.id).eq('active',true);
  if(customerError)throw new HttpError(503,'DATABASE_UNAVAILABLE','Workspace configuration is unavailable.');
  const available:WorkspaceMembership[]=[];
  for(const member of memberships??[]){
    const parsedRole=staffRole.safeParse(member.role);
    if(!parsedRole.success||!member.organizations)continue;
    available.push({id:member.id,organization_id:member.organization_id,user_id:member.user_id,active:member.active,role:parsedRole.data,display_name:member.display_name,organizations:normalizeOrganization(member.organizations)});
  }
  for(const customer of customers??[]){
    if(available.some(m=>m.organization_id===customer.organization_id))continue;
    const {data:org,error:orgError}=await supabase.from('organizations').select('*').eq('id',customer.organization_id).maybeSingle();
    if(orgError)throw new HttpError(503,'DATABASE_UNAVAILABLE','Workspace configuration is unavailable.');
    if(org)available.push({...customer,role:'customer',display_name:user.email??'Customer',organizations:normalizeOrganization(org)});
  }
  const membership = available.find(row=>row.organization_id===desired) ?? available[0];
  const organization=membership?.organizations;
  if (!organization || !membership) {
    if(user.is_anonymous&&config().demo)throw new HttpError(403,'DEMO_EXPIRED','This demo workspace expired or is unavailable. Start a new demo.');
    throw new HttpError(403,'MEMBERSHIP_REQUIRED','Your account has no active workspace membership.');
  }
  if(organization.is_demo){
    if(!organization.demo_workspace_id)throw new HttpError(403,'DEMO_EXPIRED','This demo workspace is unavailable.');
    const {data:workspace,error:workspaceError}=await supabase.from('demo_workspaces').select('expires_at').eq('id',organization.demo_workspace_id).maybeSingle();
    if(workspaceError||!workspace||Date.parse(workspace.expires_at)<=Date.now())throw new HttpError(403,'DEMO_EXPIRED','This demo workspace expired. Start a new demo.');
    organization.expires_at=workspace.expires_at;
  }
  if (organization.expires_at && Date.parse(organization.expires_at) <= Date.now()) throw new HttpError(403,'DEMO_EXPIRED','This demo workspace expired. Start a new demo.');
  if (organization.is_demo && !config().demo) throw new HttpError(403,'DEMO_DISABLED','This environment does not allow demo workspaces.');
  return {supabase,user,membership,organization,memberships:available};
}
