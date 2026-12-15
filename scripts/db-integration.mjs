/** Real PostgreSQL SQL/RLS/transaction test. This does not emulate or certify Auth. */
import pg from 'pg';
import assert from 'node:assert/strict';
import { readFile, readdir, mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

const url = process.env.TEST_DATABASE_URL;
if (!url || process.env.QF_TEST_DATABASE_ACK !== 'isolated-test-database' || !/quoteflow_test/.test(new URL(url).pathname)) {
  console.error('Set TEST_DATABASE_URL to a NEW isolated database whose name contains quoteflow_test and QF_TEST_DATABASE_ACK=isolated-test-database. Never use a Supabase service database: the harness supplies isolated provider-owned test schemas. No database was modified.');
  process.exit(2);
}
const admin = new pg.Client({connectionString:url});
await admin.connect();
const checks=[];
async function check(name,fn){try{await fn();checks.push({name,status:'passed'});console.log(`PASS ${name}`);}catch(error){checks.push({name,status:'failed',error:String(error)});throw error;}}
const uid=randomUUID();const other=randomUUID();const owner2=randomUUID();const clientId=randomUUID();const coordinatorId=randomUUID();const estimatorId=randomUUID();
let org,secondOrg,quote,version,slug,client,expiredActor;
async function actor(user=uid,jwt={}){
 const c=new pg.Client({connectionString:url});await c.connect();
 await c.query('set role authenticated');
 await c.query(`select set_config('request.jwt.claims',$1,false)`,[JSON.stringify({sub:user,role:'authenticated',aal:'aal1',email:'demo@quoteflow.example',...jwt})]);
 return c;
}
async function command(c,payload){return (await c.query('select public.qf_command($1::jsonb) value',[JSON.stringify({organization_id:org,...payload})])).rows[0].value;}
async function expectDenied(fn,pattern=/FORBIDDEN|permission denied|row-level security|MFA_REQUIRED|SESSION_REVOKED|DEMO_EXPIRED/i){await assert.rejects(fn,pattern);}
async function provision(role,user){const lease=(await admin.query('select qf_reserve_demo_actor($1,$2) value',[uid,role])).rows[0].value;return (await admin.query('select qf_provision_demo_actor($1,$2,$3,$4) value',[uid,user,role,lease.lease_id])).rows[0].value;}
try {
 const existing=(await admin.query(`select to_regclass('auth.users') is not null or to_regclass('public.organizations') is not null populated`)).rows[0].populated;
 if(existing)throw new Error('Refusing a populated database. Create a NEW empty isolated quoteflow_test database. Provider schemas were not modified.');
 // Isolated harness supplies the provider-owned schemas ONLY to exercise SQL.
 // Its claim setters are test infrastructure, never part of the app migration.
 await admin.query(`create schema if not exists extensions;create schema if not exists auth;create schema if not exists storage;
 do $$begin create role anon nologin;exception when duplicate_object then null;end$$;
 do $$begin create role authenticated nologin;exception when duplicate_object then null;end$$;
 do $$begin create role service_role nologin bypassrls;exception when duplicate_object then null;end$$;
 create table if not exists auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,is_anonymous boolean not null default true);
 create table if not exists auth.sessions(id uuid primary key,user_id uuid references auth.users(id));
 create or replace function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 create or replace function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
 create table if not exists storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 create table if not exists storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,owner_id text);
 alter table storage.objects enable row level security;grant usage on schema auth,storage to anon,authenticated,service_role;
 grant execute on function auth.jwt(),auth.uid() to anon,authenticated,service_role;grant select,insert on storage.objects to authenticated;`);
 for(const file of (await readdir('supabase/migrations')).filter(n=>n.endsWith('.sql')).sort())await admin.query(await readFile(`supabase/migrations/${file}`,'utf8'));
 await check('all exposed tables enable RLS; no ordinary direct writes',async()=>{
  const bad=await admin.query(`select c.relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity`);assert.deepEqual(bad.rows,[]);
  const writes=await admin.query(`select table_name,privilege_type from information_schema.role_table_grants where grantee='authenticated' and table_schema='public' and privilege_type in ('INSERT','UPDATE','DELETE')`);assert.deepEqual(writes.rows,[]);
 });
 await admin.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now()),($3,$4,now()),($5,$6,now()),($7,$8,now()),($9,$10,now()),($11,$12,now())',[uid,'demo@quoteflow.example',other,'other@quoteflow.example',owner2,'reviewer@quoteflow.example',clientId,'customer@harbour.example',coordinatorId,'coordinator@staff.example',estimatorId,'estimator@staff.example']);
 await admin.query('select public.qf_configure_environment(true)');
 const c=await actor();const c2=await actor(other);
 await check('visitor-isolated seed: two organizations, four customers, ten visible opportunities',async()=>{
  const boot=(await c.query('select qf_bootstrap_demo() value')).rows[0].value;org=boot.organization_id;
  const all=(await admin.query('select id,slug from organizations order by created_at')).rows;secondOrg=all.find(x=>x.id!==org).id;slug=all.find(x=>x.id===org).slug;
  assert.equal((await admin.query('select count(*)::integer n from organizations')).rows[0].n,2);
  assert.equal((await admin.query('select count(*)::integer n from customers')).rows[0].n,4);
  assert.equal((await c.query('select count(*)::integer n from opportunities')).rows[0].n,10);
  assert.equal((await c.query('select count(*)::integer n from organizations')).rows[0].n,1);
  assert.equal((await c2.query('select count(*)::integer n from customers')).rows[0].n,0);
 });
 await check('demo actors reserve concurrently once, bind normal memberships, and cannot self-provision',async()=>{
  const secondAdmin=new pg.Client({connectionString:url});await secondAdmin.connect();
  const reservations=await Promise.all([admin.query('select qf_reserve_demo_actor($1,$2) value',[uid,'customer']),secondAdmin.query('select qf_reserve_demo_actor($1,$2) value',[uid,'customer'])]);
  const values=reservations.map(r=>r.rows[0].value);assert.equal(values.filter(v=>v.busy).length,1);const reservation=values.find(v=>v.lease_id);
  await expectDenied(()=>admin.query('select qf_provision_demo_actor($1,$2,$3,$4)',[uid,clientId,'customer',randomUUID()]),/CONFLICT_DEMO_ACTOR_LEASE_EXPIRED/);
  await admin.query(`update private.demo_actor_leases set expires_at=now()-interval '1 second' where lease_id=$1`,[reservation.lease_id]);
  await expectDenied(()=>admin.query('select qf_provision_demo_actor($1,$2,$3,$4)',[uid,clientId,'customer',reservation.lease_id]),/CONFLICT_DEMO_ACTOR_LEASE_EXPIRED/);
  const customer=await provision('customer',clientId);assert.equal(customer.organization_id,org);
  await provision('owner_review',owner2);await provision('coordinator',coordinatorId);await provision('estimator',estimatorId);
  assert.equal((await admin.query('select count(*)::integer n from private.demo_actors')).rows[0].n,4);
  await expectDenied(()=>c.query('select qf_reserve_demo_actor($1,$2)',[uid,'customer']));
  await expectDenied(()=>c.query('select qf_provision_demo_actor($1,$2,$3,$4)',[uid,clientId,'customer',randomUUID()]));
  client=await actor(clientId);
  assert.equal((await client.query('select * from demo_workspaces')).rowCount,1);
  assert.equal((await client.query('select * from customer_memberships')).rowCount,1);
  assert.equal((await client.query('select * from opportunities')).rowCount,0);
  await expectDenied(()=>client.query('select qf_bootstrap_demo()'),/DEMO_ACTOR_CANNOT_CREATE_WORKSPACE/);
  const estimator=await actor(estimatorId);assert.equal((await estimator.query('select * from opportunities')).rowCount,1);await estimator.end();await secondAdmin.end();
 });
 await check('required CAD rounding: SQL and persisted values equal 368.40',async()=>{
  const op=(await c.query(`select id from opportunities where number='OP-0001'`)).rows[0];const created=await command(c,{action:'create_quote',opportunity_id:op.id});quote=created.id;
  const row=(await c.query('select id version_id,row_version,total_cents from quote_versions where id=$1',[created.version_id])).rows[0];version=row.version_id;
  const saved=await command(c,{action:'save_quote',id:quote,expected_version:row.row_version,lines:[{description:'Test service',quantity:'3',unit:'each',unit_price_cents:12995,discount_type:'none',discount_value:0}],discount_type:'percentage',discount_value:1000,taxes:[{name:'Fictional test tax',rate_bps:500}],valid_until:'2030-01-01'});
  const v=(await c.query('select * from quote_versions where id=$1',[saved.version_id])).rows[0];assert.equal(Number(v.subtotal_cents),38985);assert.equal(Number(v.discount_cents),3899);assert.equal(Number(v.net_cents),35086);assert.equal(Number(v.tax_cents),1754);assert.equal(Number(v.total_cents),36840);
  version=v.id;
 });
 await check('operational timezone: historical DST and Vancouver permanent UTC-7 in 2026',async()=>{
  const samples=[['2025-03-09T09:59:00Z','2025-03-09 01:59'],['2025-03-09T10:00:00Z','2025-03-09 03:00'],['2025-11-02T08:59:00Z','2025-11-02 01:59'],['2025-11-02T09:00:00Z','2025-11-02 01:00'],['2026-11-02T12:00:00Z','2026-11-02 05:00']];
  for(const [instant,expected] of samples)assert.equal((await admin.query(`select to_char($1::timestamptz at time zone 'America/Vancouver','YYYY-MM-DD HH24:MI') value`,[instant])).rows[0].value,expected);
 });
 await check('settings validate tax shape and existing quote snapshots stay unchanged',async()=>{
  let row=(await c.query('select * from organizations where id=$1',[org])).rows[0];
  await expectDenied(()=>command(c,{action:'save_settings',expected_version:row.row_version,tax_config:[{name:'Missing rate'}]}),/INVALID_TAX/);
  await command(c,{action:'save_settings',expected_version:row.row_version,tax_config:[{name:'Different fictional tax',rate_bps:700}],services:['Painting','Commercial cleaning','Maintenance']});
  const old=(await c.query('select tax_cents,total_cents from quote_versions where id=$1',[version])).rows[0];assert.equal(Number(old.tax_cents),1754);assert.equal(Number(old.total_cents),36840);
 });
 await check('sent version immutable; edit produces v2; stale v1 approval conflicts',async()=>{
  let v=(await c.query('select * from quote_versions where id=$1',[version])).rows[0];
  await command(c,{action:'send_quote',id:quote,expected_version:v.row_version,delivery_mode:'simulated'});
  v=(await c.query('select * from quote_versions where id=$1',[version])).rows[0];
  const saved=await command(c,{action:'save_quote',id:quote,expected_version:v.row_version,lines:[{description:'Revised service',quantity:'3',unit:'each',unit_price_cents:12995,discount_type:'none',discount_value:0}],discount_type:'percentage',discount_value:1000,taxes:[{name:'Fictional test tax',rate_bps:500}],valid_until:'2030-01-01'});
  assert.notEqual(saved.version_id,version);assert.equal((await c.query('select version_number from quote_versions where id=$1',[saved.version_id])).rows[0].version_number,2);
  await expectDenied(()=>command(client,{action:'decide_quote',id:quote,version_id:version,decision:'approved',confirmation:'I approve this proposal.'}),/CONFLICT_STALE_VERSION/);
  assert.equal(Number((await c.query('select total_cents from quote_versions where id=$1',[version])).rows[0].total_cents),36840);
  version=saved.version_id;
 });
 await check('two concurrent approvals create one approval and one job',async()=>{
  const v=(await c.query('select row_version from quote_versions where id=$1',[version])).rows[0];
  await command(c,{action:'send_quote',id:quote,expected_version:v.row_version,delivery_mode:'simulated'});
  const tab2=await actor(clientId);
  const body={action:'decide_quote',id:quote,version_id:version,decision:'approved',confirmation:'I approve this proposal.'};
  await expectDenied(()=>command(c,body));
  const results=await Promise.all([command(client,body),command(tab2,body)]);assert.ok(results[0].approval_id);assert.ok(results[1].approval_id);
  assert.equal((await c.query('select count(*)::integer n from approvals where quote_version_id=$1',[version])).rows[0].n,1);assert.equal((await c.query('select count(*)::integer n from jobs where quote_id=$1',[quote])).rows[0].n,1);await tab2.end();
 });
 await check('manual payment requires staff; retry is idempotent',async()=>{
  const body={action:'record_payment',id:quote,amount_cents:10000,reference:'Fictional manual receipt',idempotency_key:randomUUID()};await command(c,body);await command(c,body);
  assert.equal((await c.query('select count(*)::integer n from payment_records where quote_id=$1',[quote])).rows[0].n,1);
  await expectDenied(()=>command(c,{...body,amount_cents:9999}),/CONFLICT_IDEMPOTENCY_KEY_REUSED/);
  await expectDenied(()=>command(c2,body));
 });
 await check('Direct database table/RPC/child cross-tenant reads and writes denied',async()=>{
  assert.equal((await c2.query('select * from quote_versions where id=$1',[version])).rowCount,0);assert.equal((await c2.query('select * from quote_lines where quote_version_id=$1',[version])).rowCount,0);
  await expectDenied(()=>c2.query(`update memberships set role='owner'`));
  const foreignCustomer=(await admin.query('select id from customers where organization_id=$1 limit 1',[secondOrg])).rows[0].id;
  await expectDenied(()=>command(c,{action:'create_opportunity',customer_id:foreignCustomer,title:'Tenant attack',service:'Painting'}));
 });
 await check('public request slug resolution and repeat receipt are idempotent',async()=>{
  const payload={idempotency_key:randomUUID(),name:'Test intake',email:'intake@business.example',service:'Painting',location:'Vancouver fictional site',description:'Fictional quotation request for testing.'};
  const first=(await admin.query('select qf_request_quote($1,$2) value',[slug,JSON.stringify(payload)])).rows[0].value;const again=(await admin.query('select qf_request_quote($1,$2) value',[slug,JSON.stringify({...payload,organization_id:secondOrg})])).rows[0].value;assert.equal(first.reference,again.reference);assert.equal(again.idempotent,true);
  await expectDenied(()=>admin.query('select qf_request_quote($1,$2)',[slug,JSON.stringify({...payload,description:'A different request with a reused key must conflict.'})]),/CONFLICT_IDEMPOTENCY_KEY_REUSED/);
  const before=(await admin.query('select count(*)::integer n from customers where organization_id=$1',[org])).rows[0].n;
  const existingCustomer=(await admin.query(`select id from customers where organization_id=$1 and number='CUS-001'`,[org])).rows[0].id;
  const demoReceipt=(await admin.query('select qf_request_quote($1,$2) value',[slug,JSON.stringify({...payload,idempotency_key:randomUUID(),email:'jordan@harbour.example'})])).rows[0].value;
  assert.equal((await admin.query('select count(*)::integer n from customers where organization_id=$1',[org])).rows[0].n,before);
  assert.equal((await admin.query('select customer_id from opportunities where number=$1',[demoReceipt.reference])).rows[0].customer_id,existingCustomer);
 });
 await check('direct client cannot self-approve discount or use expired/reused invitation',async()=>{
  const q6=(await c.query(`select q.id,v.id version_id,v.row_version from quotes q join quote_versions v on v.id=q.current_version_id where q.number='Q-2026-006'`)).rows[0];await expectDenied(()=>command(c,{action:'review_discount',id:q6.id,version_id:q6.version_id,expected_version:q6.row_version}),/SEPARATE_REVIEWER_REQUIRED/);
  await admin.query('update organizations set is_demo=false,demo_workspace_id=null where id=$1',[org]);
  const session=randomUUID();await admin.query('insert into auth.sessions(id,user_id) values($1,$2)',[session,uid]);
  const secure=await actor(uid,{aal:'aal2',session_id:session,amr:[{method:'totp',timestamp:Math.floor(Date.now()/1000)}]});
  const invite=await command(secure,{action:'invite_member',email:'other@quoteflow.example',role:'coordinator'});
  await command(c2,{action:'consume_invitation',token:invite.token});await expectDenied(()=>command(c2,{action:'consume_invitation',token:invite.token}),/INVITATION_INVALID/);
  const exp=await command(secure,{action:'invite_member',email:'other@quoteflow.example',role:'coordinator'});await admin.query('update invitations set expires_at=now()-interval \'1 second\' where id=$1',[exp.id]);await expectDenied(()=>command(c2,{action:'consume_invitation',token:exp.token}),/INVITATION_INVALID/);await secure.end();
 });
 await check('retained JWT loses reads and RPC writes immediately after membership revocation',async()=>{
  assert.ok((await c2.query('select * from opportunities')).rowCount>0);
  const a=(await admin.query('select * from attachments where organization_id=$1 limit 1',[org])).rows[0];
  await admin.query('insert into storage.objects(bucket_id,name) values($1,$2)',['quote-attachments',a.storage_path]);
  assert.equal((await c2.query('select * from storage.objects where name=$1',[a.storage_path])).rowCount,1);
  await admin.query('update memberships set active=false where organization_id=$1 and user_id=$2',[org,other]);
  assert.equal((await c2.query('select * from opportunities')).rowCount,0);assert.equal((await c2.query('select * from attachments')).rowCount,0);assert.equal((await c2.query('select * from storage.objects where name=$1',[a.storage_path])).rowCount,0);
  await expectDenied(()=>command(c2,{action:'create_customer',name:'Denied customer',email:'denied@example.com'}));
 });
 await check('estimator assignment scope and customer portal hide drafts and internal records',async()=>{
  const estimator=randomUUID();const clientUser=randomUUID();const membership=randomUUID();
  await admin.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now()),($3,$4,now())',[estimator,'estimator@staff.example',clientUser,'client@customer.example']);
  await admin.query(`insert into memberships(id,organization_id,user_id,role) values($1,$2,$3,'estimator')`,[membership,org,estimator]);
  const ownQuote=(await admin.query('select * from quotes where id=$1',[quote])).rows[0];
  await admin.query('update opportunities set assignee_id=$1 where id=$2',[membership,ownQuote.opportunity_id]);
  await admin.query('insert into customer_memberships(organization_id,customer_id,user_id) values($1,$2,$3)',[org,ownQuote.customer_id,clientUser]);
  await admin.query(`insert into opportunity_notes(organization_id,opportunity_id,body,visibility,author_id) values($1,$2,'Visible sample message','customer',$3)`,[org,ownQuote.opportunity_id,uid]);
  const e=await actor(estimator);const customer=await actor(clientUser);
  assert.equal((await e.query('select * from opportunities')).rowCount,1);
  await expectDenied(()=>command(e,{action:'save_catalog_item',name:'Forbidden price',unit:'each',unit_price_cents:10}));
  assert.equal((await customer.query('select * from opportunities')).rowCount,0);assert.equal((await customer.query(`select * from opportunity_notes where visibility='internal'`)).rowCount,0);assert.ok((await customer.query(`select * from opportunity_notes where visibility='customer'`)).rowCount>=1);assert.equal((await customer.query('select * from service_items')).rowCount,0);
  assert.equal((await customer.query(`select * from quote_versions where status='draft' or not is_current`)).rowCount,0);
  assert.equal((await customer.query('select * from quote_versions where id=$1',[version])).rowCount,1);
  await expectDenied(()=>command(customer,{action:'record_payment',id:quote,amount_cents:1,reference:'Must not mark money received',idempotency_key:randomUUID()}));
  await e.end();await customer.end();
 });
 await check('a separate owner can review an excessive discount; stale review conflicts',async()=>{
  await admin.query(`insert into memberships(organization_id,user_id,role) values($1,$2,'owner') on conflict(organization_id,user_id) do nothing`,[org,owner2]);
  const reviewer=await actor(owner2);const row=(await c.query(`select q.id,v.id version_id,v.row_version from quotes q join quote_versions v on v.id=q.current_version_id where q.number='Q-2026-006'`)).rows[0];
  await command(reviewer,{action:'review_discount',id:row.id,version_id:row.version_id,expected_version:row.row_version});
  await expectDenied(()=>command(reviewer,{action:'review_discount',id:row.id,version_id:row.version_id,expected_version:row.row_version}),/CONFLICT_STALE_VERSION/);
  const current=(await c.query('select row_version from quote_versions where id=$1',[row.version_id])).rows[0];
  await command(c,{action:'send_quote',id:row.id,expected_version:current.row_version,delivery_mode:'manual',manual_reference:'Fictional manual delivery recorded by staff'});await reviewer.end();
 });
 await check('Storage inserts cannot bypass BFF validation; missing uploads cannot finalize',async()=>{
  const op=(await c.query('select id from opportunities limit 1')).rows[0].id;
  const pending=await command(c,{action:'create_attachment',opportunity_id:op,name:'Test photo.png',mime_type:'image/png',size_bytes:1024});
  await expectDenied(()=>c.query('insert into storage.objects(bucket_id,name) values($1,$2)',['quote-attachments',pending.storage_path]));
  await expectDenied(()=>command(c,{action:'finalize_attachment',id:pending.id,success:true}),/UPLOAD_NOT_FOUND/);
 });
 await check('aal1 cannot execute sensitive operations in real environment',async()=>{
  await admin.query('update organizations set is_demo=false,demo_workspace_id=null where id=$1',[org]);await expectDenied(()=>command(c,{action:'invite_member',email:'test@example.com',role:'owner'}),/MFA_REQUIRED/);
  await admin.query('update organizations set is_demo=true,demo_workspace_id=(select id from demo_workspaces where owner_user_id=$1) where id=$2',[uid,org]);
 });
 await check('shared limiter persists and enforces limit',async()=>{
  const key=randomUUID();const a=(await admin.query('select qf_rate_limit($1,$2,1,60) v',['test',key])).rows[0].v;const b=(await admin.query('select qf_rate_limit($1,$2,1,60) v',['test',key])).rows[0].v;assert.equal(a,true);assert.equal(b,false);
  await expectDenied(()=>c.query('select qf_rate_limit($1,$2,10000,60)',['test',key]));
 });
 await check('own demo reset is concurrent-idempotent and cannot reset another visitor',async()=>{
  const ownBefore=org;const otherDemo=(await c2.query('select qf_bootstrap_demo() value')).rows[0].value.organization_id;
  const otherLease=(await admin.query('select qf_reserve_demo_actor($1,$2) value',[other,'customer'])).rows[0].value;
  await expectDenied(()=>admin.query('select qf_provision_demo_actor($1,$2,$3,$4)',[other,clientId,'customer',otherLease.lease_id]),/DEMO_ACTOR_ALREADY_BOUND/);
  await expectDenied(()=>command(client,{action:'reset_demo'}));
  const cross=await command(c,{action:'reset_demo',organization_id:otherDemo});assert.equal(cross.organization_id,ownBefore);
  const tab=await actor();const results=await Promise.all([command(c,{action:'reset_demo',organization_id:ownBefore}),command(tab,{action:'reset_demo',organization_id:ownBefore})]);
  assert.equal(results[0].organization_id,results[1].organization_id);assert.notEqual(results[0].organization_id,ownBefore);org=results[0].organization_id;
  assert.equal((await client.query('select * from quote_versions')).rowCount,0);await expectDenied(()=>client.query('select qf_bootstrap_demo()'),/DEMO_IDENTITY_EXPIRED/);
  const rebound=(await admin.query('select qf_reserve_demo_actor($1,$2) value',[uid,'customer'])).rows[0].value;
  await expectDenied(()=>admin.query('select qf_provision_demo_actor($1,$2,$3,$4)',[uid,clientId,'customer',rebound.lease_id]),/DEMO_ACTOR_EXPIRED/);
  await admin.query(`update private.demo_actor_leases set expires_at=now()-interval '1 second' where lease_id=$1`,[rebound.lease_id]);
  assert.equal((await c2.query('select count(*)::integer n from opportunities')).rows[0].n,10);await tab.end();
 });
 await check('demo expiration denies access before cleanup',async()=>{
  const actorId=randomUUID();await admin.query('insert into auth.users(id) values($1)',[actorId]);await provision('customer',actorId);expiredActor=actorId;
  const mapped=await actor(actorId);assert.ok((await mapped.query('select * from quote_versions')).rowCount>0);
  await admin.query(`update demo_workspaces set expires_at=now()-interval '1 second' where owner_user_id=$1`,[uid]);assert.equal((await c.query('select * from opportunities')).rowCount,0);await expectDenied(()=>command(c,{action:'create_customer',name:'Denied',email:'a@b.example'}));
  assert.equal((await mapped.query('select * from quote_versions')).rowCount,0);assert.equal((await mapped.query('select * from demo_workspaces')).rowCount,0);await expectDenied(()=>command(mapped,{action:'decide_quote',id:quote,version_id:version,decision:'approved',confirmation:'Expired actor must be denied.'}));await mapped.end();
 });
 await c.end();await c2.end();await client.end();
 await check('cleanup idempotent and deletes only expired demo workspaces',async()=>{
  const staleOwner=await actor(uid);
  const concurrent=await Promise.allSettled([admin.query('select qf_cleanup_demo() value'),staleOwner.query('select qf_bootstrap_demo()')]);
  assert.equal(concurrent[0].status,'fulfilled');assert.equal(concurrent[1].status,'rejected');assert.match(String(concurrent[1].reason),/DEMO_IDENTITY_EXPIRED/);await staleOwner.end();
  const first=concurrent[0].value.rows[0].value;
  assert.equal(first.workspaces_deleted,1);assert.ok(first.pending_user_ids.includes(uid));
  for(const user of [clientId,owner2,coordinatorId,estimatorId,expiredActor])assert.ok(first.pending_user_ids.includes(user));
  const again=(await admin.query('select qf_cleanup_demo() value')).rows[0].value;assert.equal(again.deleted,0);assert.equal((await admin.query('select count(*)::integer n from demo_workspaces')).rows[0].n,1);
  const denied=await actor(uid);await expectDenied(()=>denied.query('select qf_complete_identity_cleanup($1)',[uid]));await denied.end();
  for(const user of first.pending_user_ids)await admin.query('select qf_complete_identity_cleanup($1)',[user]);await admin.query('select qf_complete_identity_cleanup($1)',[uid]);
  assert.equal((await admin.query('select qf_cleanup_demo() value')).rows[0].value.pending_user_ids.length,0);
 });
} finally {
 const engine=(await admin.query('select version() version')).rows[0].version;
 await admin.end();await mkdir('artifacts',{recursive:true});
 const timestamp=new Date().toISOString();
 await writeFile('artifacts/database-test-results.json',JSON.stringify({engine,scope:'Real SQL transactions and RLS against isolated provider-schema harness; NOT Supabase Auth, REST or Storage integration.',timestamp,checks},null,2));
 await mkdir('docs',{recursive:true});
 await writeFile('docs/DB_TEST_REPORT.md',`# PostgreSQL verification\n\nRun: ${timestamp}\n\nEngine: ${engine}\n\n${checks.filter(c=>c.status==='passed').length}/${checks.length} checks passed.\n\nThis run used a real PostgreSQL database and real row-level policies, grants, locks, transactions, constraints and concurrent connections. The isolated harness supplies test-owned auth and storage metadata schemas and test claims. It does **not** prove Supabase Auth session issuance/revocation, MFA enrolment, Data API HTTP behaviour, Storage byte scanning or download behaviour. Those provider integration checks remain pending a running local Supabase stack.\n\n| Check | Result |\n| --- | --- |\n${checks.map(c=>`| ${c.name} | ${c.status} |`).join('\n')}\n\n## Reproduce\n\nUse a **new empty** PostgreSQL 17 database with a name containing quoteflow_test. Existing provider/application schemas cause refusal. Set TEST_DATABASE_URL and QF_TEST_DATABASE_ACK=isolated-test-database, then run pnpm test:integration. CI creates a fresh PostgreSQL service database. A rerun needs a fresh database.\n\nThe local verification used temporary PostgreSQL 17 binaries outside the checkout because Docker/Podman is unavailable. No database password, connection string or JWT is included in the report. The full local Supabase stack remains configured in supabase/config.toml for Docker Desktop.\n`);
}

