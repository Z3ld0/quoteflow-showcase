/** Operator-only onboarding; never exposed as an HTTP endpoint. */
import pg from 'pg';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
const env=z.object({
  APP_ENV:z.enum(['service','production']),DEMO_ENABLED:z.literal('false'),
  PROVISION_CONFIRM:z.literal('create-designated-service-organization'),
  SERVICE_DATABASE_URL:z.string().url(),SUPABASE_URL:z.string().url(),SUPABASE_SECRET_KEY:z.string().min(20),
  ORGANIZATION_OWNER_USER_ID:z.uuid(),ORGANIZATION_NAME:z.string().min(2).max(120),
  ORGANIZATION_SLUG:z.string().regex(/^[a-z0-9][a-z0-9-]{2,69}$/)
}).safeParse(process.env);
if(!env.success){console.error('Refused: configure a real service environment, designated confirmed owner, database, unique organization name/slug and PROVISION_CONFIRM=create-designated-service-organization. No data changed.');process.exit(2);}
const input=env.data;
const provider=createClient(input.SUPABASE_URL,input.SUPABASE_SECRET_KEY,{auth:{autoRefreshToken:false,persistSession:false}});
const {data:{user},error}=await provider.auth.admin.getUserById(input.ORGANIZATION_OWNER_USER_ID);
if(error||!user?.email_confirmed_at||user.is_anonymous||!user.factors?.some(f=>f.factor_type==='totp'&&f.status==='verified')){
  console.error('Refused: the designated owner must be a confirmed non-demo provider account with verified TOTP.');process.exit(2);
}
const db=new pg.Client({connectionString:input.SERVICE_DATABASE_URL});await db.connect();
try{
  await db.query('begin');
  const demo=(await db.query('select demo_enabled from private.runtime_settings where id')).rows[0];
  if(demo?.demo_enabled||(await db.query('select exists(select 1 from public.organizations where is_demo) value')).rows[0].value)throw new Error('Demo project refused.');
  const identity=(await db.query('select email,email_confirmed_at from auth.users where id=$1',[user.id])).rows[0];
  if(!identity?.email_confirmed_at||identity.email!==user.email)throw new Error('Provider and database identity do not match.');
  const organization=(await db.query('insert into public.organizations(name,slug,published,is_demo) values($1,$2,false,false) returning id',[input.ORGANIZATION_NAME,input.ORGANIZATION_SLUG])).rows[0];
  await db.query("insert into public.memberships(organization_id,user_id,role,display_name) values($1,$2,'owner',$3)",[organization.id,user.id,input.ORGANIZATION_NAME+' owner']);
  await db.query("insert into public.audit_events(organization_id,actor_id,resource_id,action,details) values($1,$2,$1,'operator_provisioned_organization','{\"operator_provisioned\":true}')",[organization.id,user.id]);
  await db.query('commit');console.log(JSON.stringify({organization_id:organization.id,published:false,next:'Owner signs in and completes settings. Public intake remains unpublished.'}));
}catch{await db.query('rollback');console.error('Provisioning failed; transaction rolled back. Check designated environment, unique slug and operator permissions without printing credentials.');process.exitCode=1;}finally{await db.end();}
