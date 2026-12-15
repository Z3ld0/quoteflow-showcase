-- QuoteFlow: all application writes enter audited, permission-checked transactions.
-- organization_id is the mandatory tenant key. Currency values are integer CAD cents.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;
create extension if not exists pgcrypto with schema extensions;

create table public.demo_workspaces (
 id uuid primary key default gen_random_uuid(), owner_user_id uuid not null references auth.users(id),
 expires_at timestamptz not null default now()+interval '2 hours', created_at timestamptz not null default now(),
 unique(owner_user_id)
);
create table public.organizations (
 id uuid primary key default gen_random_uuid(), name text not null check(length(name) between 2 and 120),
 slug text unique not null check(slug ~ '^[a-z0-9][a-z0-9-]{2,69}$'), currency text not null default 'CAD' check(currency='CAD'),
 timezone text not null default 'America/Vancouver', locale text not null default 'en-CA' check(locale in ('en-CA','es')),
 tax_config jsonb not null default '[{"name":"Example tax — verify before use","rate_bps":500}]',
 discount_limit_bps integer not null default 1000 check(discount_limit_bps between 0 and 10000),
 coverage_area text not null default 'Vancouver, Burnaby & Richmond (fictional locations)',
 services text[] not null default array['Painting','Commercial cleaning','Maintenance'],
 published boolean not null default false, is_demo boolean not null default false,
 demo_workspace_id uuid references public.demo_workspaces(id) on delete cascade,
 retention_days integer not null default 365 check(retention_days between 30 and 3650),
 row_version integer not null default 1, created_at timestamptz not null default now(),
 check(is_demo=(demo_workspace_id is not null))
);
create table public.memberships (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 user_id uuid not null references auth.users(id), role text not null check(role in ('owner','coordinator','estimator')),
 active boolean not null default true, display_name text not null default 'Team member', created_at timestamptz not null default now(), unique(organization_id,user_id),unique(organization_id,id)
);
create table public.customers (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 number text not null default 'CUS-NEW', name text not null check(length(name) between 2 and 150), contact_name text not null default '',
 email text not null check(length(email)<=254), phone text not null default '' check(length(phone)<=40),
 address text not null default '', archived_at timestamptz, row_version integer not null default 1,
 created_at timestamptz not null default now(), unique(organization_id,id)
);
create table public.customer_contacts (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, customer_id uuid not null,
 name text not null,email text not null,phone text not null default '',unique(organization_id,id),
 foreign key(organization_id,customer_id) references public.customers(organization_id,id) on delete cascade
);
create table public.customer_memberships (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null, customer_id uuid not null,
 user_id uuid not null references auth.users(id), active boolean not null default true, created_at timestamptz not null default now(),
 unique(organization_id,customer_id,user_id),unique(organization_id,id),
 foreign key(organization_id,customer_id) references public.customers(organization_id,id) on delete cascade
);
create table public.opportunities (
 id uuid primary key default gen_random_uuid(), organization_id uuid not null references public.organizations(id) on delete cascade,
 customer_id uuid not null,title text not null check(length(title) between 2 and 160),description text not null default '',
 number text not null,service text not null,location text not null default '',
 status text not null default 'new' check(status in ('new','qualified','visit','quote','won','lost')),
 source text not null default 'manual',desired_date date,assignee_id uuid,loss_reason text,
 row_version integer not null default 1,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 unique(organization_id,id),unique(organization_id,number),
 foreign key(organization_id,customer_id) references public.customers(organization_id,id) on delete cascade,
 foreign key(organization_id,assignee_id) references public.memberships(organization_id,id),
 check(status<>'lost' or length(loss_reason)>0)
);
create table public.opportunity_notes (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,opportunity_id uuid not null,
 body text not null check(length(body) between 1 and 4000),visibility text not null default 'internal' check(visibility in ('internal','customer')),
 author_id uuid not null references auth.users(id),created_at timestamptz not null default now(),unique(organization_id,id),
 foreign key(organization_id,opportunity_id) references public.opportunities(organization_id,id) on delete cascade
);
create table public.site_visits (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,opportunity_id uuid not null,
 scheduled_at timestamptz not null,notes text not null default '',assignee_id uuid,status text not null default 'requested' check(status in ('requested','confirmed','completed','cancelled')),
 created_at timestamptz not null default now(),unique(organization_id,id),
 foreign key(organization_id,opportunity_id) references public.opportunities(organization_id,id) on delete cascade,
 foreign key(organization_id,assignee_id) references public.memberships(organization_id,id)
);
create table public.service_items (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,
 name text not null,description text not null default '',unit text not null default 'each',unit_price_cents bigint not null check(unit_price_cents between 0 and 9000000000000),
 category text not null default 'service',active boolean not null default true,row_version integer not null default 1,
 unique(organization_id,id)
);
create table public.quotes (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,
 customer_id uuid not null,opportunity_id uuid,number text not null,title text not null,current_version_id uuid,
 archived_at timestamptz,row_version integer not null default 1,created_at timestamptz not null default now(),
 unique(organization_id,id),unique(organization_id,number),
 foreign key(organization_id,customer_id) references public.customers(organization_id,id) on delete cascade,
 foreign key(organization_id,opportunity_id) references public.opportunities(organization_id,id) on delete cascade
);
create table public.quote_versions (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,quote_id uuid not null,
 version_number integer not null check(version_number>0),status text not null default 'draft' check(status in ('draft','sent','approved','rejected','expired','superseded')),
 is_current boolean not null default true,row_version integer not null default 1,
 scope text not null default '',exclusions text not null default '',terms text not null default '',valid_until date not null,
 discount_type text not null default 'none' check(discount_type in ('none','fixed','percentage')),
 discount_value bigint not null default 0 check(discount_value>=0),tax_config jsonb not null default '[]',
 locale text not null default 'en-CA' check(locale in ('en-CA','es')), line_discount_cents bigint not null default 0,subtotal_cents bigint not null default 0,discount_cents bigint not null default 0,net_cents bigint not null default 0,tax_cents bigint not null default 0,total_cents bigint not null default 0,
 deposit_requested_cents bigint not null default 0,discount_approved_by uuid references auth.users(id),discount_requested_by uuid references auth.users(id),
 created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),sent_at timestamptz,
 unique(organization_id,id),unique(quote_id,version_number),
 foreign key(organization_id,quote_id) references public.quotes(organization_id,id) on delete cascade,
 check(subtotal_cents between 0 and 9000000000000 and discount_cents between 0 and subtotal_cents and net_cents>=0 and tax_cents>=0 and total_cents between 0 and 9000000000000 and deposit_requested_cents between 0 and total_cents),
 check(discount_type<>'percentage' or discount_value<=10000)
);
create unique index quote_versions_one_current on public.quote_versions(quote_id) where is_current;
alter table public.quotes add foreign key(organization_id,current_version_id) references public.quote_versions(organization_id,id) deferrable initially deferred;
create table public.quote_lines (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,quote_version_id uuid not null,
 description text not null,quantity numeric(12,3) not null check(quantity>0),unit text not null,
 unit_price_cents bigint not null check(unit_price_cents between 0 and 9000000000000),
 discount_type text not null default 'none' check(discount_type in ('none','fixed','percentage')),discount_value bigint not null default 0 check(discount_value>=0),
 net_cents bigint not null check(net_cents>=0),position integer not null,unique(organization_id,id),unique(quote_version_id,position),
 foreign key(organization_id,quote_version_id) references public.quote_versions(organization_id,id) on delete cascade,
 check(discount_type<>'percentage' or discount_value<=10000)
);
create table public.tax_snapshots (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,quote_version_id uuid not null,
 name text not null,rate_bps integer not null check(rate_bps between 0 and 10000),amount_cents bigint not null check(amount_cents>=0),
 unique(organization_id,id),foreign key(organization_id,quote_version_id) references public.quote_versions(organization_id,id) on delete cascade
);
create table public.approvals (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,quote_version_id uuid not null unique,
 actor_id uuid not null references auth.users(id),decision text not null check(decision in ('approved','rejected','changes_requested')),
 comment text not null default '',confirmation text not null,created_at timestamptz not null default now(),unique(organization_id,id),
 foreign key(organization_id,quote_version_id) references public.quote_versions(organization_id,id) on delete cascade
);
create table public.jobs (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,quote_id uuid not null unique,
 quote_version_id uuid not null,number text not null,status text not null default 'planned',created_at timestamptz not null default now(),
 unique(organization_id,id),foreign key(organization_id,quote_id) references public.quotes(organization_id,id) on delete cascade,
 foreign key(organization_id,quote_version_id) references public.quote_versions(organization_id,id) on delete cascade
);
create table public.follow_ups (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,
 opportunity_id uuid,quote_id uuid,assignee_id uuid,title text not null,due_at timestamptz not null,completed_at timestamptz,
 row_version integer not null default 1,created_at timestamptz not null default now(),unique(organization_id,id),
 foreign key(organization_id,opportunity_id) references public.opportunities(organization_id,id) on delete cascade,
 foreign key(organization_id,quote_id) references public.quotes(organization_id,id) on delete cascade,
 foreign key(organization_id,assignee_id) references public.memberships(organization_id,id)
);
create table public.attachments (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,opportunity_id uuid not null,
 name text not null,storage_path text not null unique,mime_type text not null check(mime_type in ('image/jpeg','image/png','image/webp','application/pdf')),
 size_bytes integer not null check(size_bytes between 1 and 3145728),status text not null default 'pending' check(status in ('pending','ready','rejected')),
 shared_with_customer boolean not null default false,synthetic boolean not null default false,created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),unique(organization_id,id),
 foreign key(organization_id,opportunity_id) references public.opportunities(organization_id,id) on delete cascade
);
create table public.delivery_attempts (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,quote_version_id uuid not null,
 mode text not null check(mode in ('simulated','manual')),status text not null check(status in ('simulated','recorded')),
 reference text not null,prepared_body text not null default '',actor_id uuid not null references auth.users(id),created_at timestamptz not null default now(),
 unique(organization_id,id),foreign key(organization_id,quote_version_id) references public.quote_versions(organization_id,id) on delete cascade
);
create table public.payment_records (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null,quote_id uuid not null,
 amount_cents bigint not null check(amount_cents>0),reference text not null check(length(reference) between 3 and 150),
 idempotency_key uuid not null,recorded_by uuid not null references auth.users(id),recorded_at timestamptz not null default now(),
 unique(organization_id,id),unique(organization_id,idempotency_key),foreign key(organization_id,quote_id) references public.quotes(organization_id,id) on delete cascade
);
create table public.audit_events (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,
 actor_id uuid references auth.users(id),resource_id uuid,action text not null,request_id uuid not null default gen_random_uuid(),
 details jsonb not null default '{}',created_at timestamptz not null default now(),unique(organization_id,id)
);
create table public.invitations (
 id uuid primary key default gen_random_uuid(),organization_id uuid not null references public.organizations(id) on delete cascade,
 customer_id uuid,email text not null,role text not null check(role in ('owner','coordinator','estimator','customer')),
 token_hash text not null unique,expires_at timestamptz not null,consumed_at timestamptz,created_by uuid not null references auth.users(id),created_at timestamptz not null default now(),
 unique(organization_id,id),foreign key(organization_id,customer_id) references public.customers(organization_id,id) on delete cascade,check((role='customer')=(customer_id is not null))
);
create table private.rate_limits(scope text not null,key_hash text not null,bucket timestamptz not null,hits integer not null,primary key(scope,key_hash,bucket));
create table private.public_receipts(organization_id uuid not null references public.organizations(id) on delete cascade,idempotency_key uuid not null,opportunity_id uuid not null,request_hash text not null,primary key(organization_id,idempotency_key));
create table private.runtime_settings(id boolean primary key default true check(id),demo_enabled boolean not null default false);
create table private.demo_identity_cleanup(user_id uuid primary key,queued_at timestamptz not null default now());
alter table private.rate_limits enable row level security;
alter table private.public_receipts enable row level security;
alter table private.runtime_settings enable row level security;
alter table private.demo_identity_cleanup enable row level security;
insert into private.runtime_settings(id,demo_enabled) values(true,false);

create index memberships_user_active on public.memberships(user_id,organization_id) where active;
create index customer_memberships_user_active on public.customer_memberships(user_id,organization_id,customer_id) where active;
create index opportunities_tenant_status on public.opportunities(organization_id,status,created_at desc);
create index opportunities_assignee on public.opportunities(organization_id,assignee_id);
create index opportunities_customer on public.opportunities(organization_id,customer_id);
create index customers_search on public.customers(organization_id,name);
create index quotes_tenant_created on public.quotes(organization_id,created_at desc);
create index quote_versions_quote on public.quote_versions(organization_id,quote_id);
create index quote_lines_version on public.quote_lines(organization_id,quote_version_id);
create index follow_ups_due on public.follow_ups(organization_id,due_at) where completed_at is null;
create index attachments_opportunity on public.attachments(organization_id,opportunity_id);
create index audit_events_recent on public.audit_events(organization_id,created_at desc);
create index demo_workspaces_expiry on public.demo_workspaces(expires_at);

-- A current membership and an unexpired workspace are checked on EVERY database access.
create function private.tenant_live(p_org uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.organizations o left join public.demo_workspaces d on d.id=o.demo_workspace_id
 where o.id=p_org and (not o.is_demo or (d.expires_at>now() and d.owner_user_id=auth.uid())))
$$;
create function private.staff_role(p_org uuid) returns text language sql stable security definer set search_path='' as $$
 select m.role from public.memberships m where m.organization_id=p_org and m.user_id=auth.uid() and m.active and private.tenant_live(p_org)
$$;
create function private.is_customer(p_org uuid,p_customer uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.customer_memberships c where c.organization_id=p_org and c.customer_id=p_customer and c.user_id=auth.uid() and c.active and private.tenant_live(p_org))
$$;
create function private.is_opportunity_customer(p_org uuid,p_opportunity uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.opportunities o where o.id=p_opportunity and o.organization_id=p_org and private.is_customer(p_org,o.customer_id))
$$;
create function private.can_opportunity(p_org uuid,p_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.opportunities o where o.id=p_id and o.organization_id=p_org and
 (private.staff_role(p_org) in ('owner','coordinator') or (private.staff_role(p_org)='estimator' and exists(select 1 from public.memberships m where m.id=o.assignee_id and m.organization_id=o.organization_id and m.user_id=auth.uid() and m.active))))
$$;
create function private.can_customer(p_org uuid,p_customer uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.customers c where c.id=p_customer and c.organization_id=p_org and
 (private.staff_role(p_org) in ('owner','coordinator') or private.is_customer(p_org,p_customer) or exists(select 1 from public.opportunities o where o.organization_id=p_org and o.customer_id=p_customer and private.can_opportunity(p_org,o.id))))
$$;
create function private.can_quote(p_org uuid,p_quote uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.quotes q where q.id=p_quote and q.organization_id=p_org and (private.staff_role(p_org) in ('owner','coordinator') or private.can_opportunity(p_org,q.opportunity_id) or (private.is_customer(p_org,q.customer_id) and exists(select 1 from public.quote_versions v where v.id=q.current_version_id and v.is_current and v.status<>'draft'))))
$$;
create function private.can_version(p_org uuid,p_version uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.quote_versions v join public.quotes q on q.id=v.quote_id and q.organization_id=v.organization_id where v.id=p_version and v.organization_id=p_org and private.can_quote(p_org,v.quote_id)
 and (private.staff_role(p_org) is not null or (v.is_current and v.status<>'draft')))
$$;
create function private.can_attachment(p_org uuid,p_attachment uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.attachments a join public.opportunities o on o.id=a.opportunity_id and o.organization_id=a.organization_id where a.id=p_attachment and a.organization_id=p_org and
 (private.can_opportunity(p_org,o.id) or (a.status='ready' and a.shared_with_customer and private.is_customer(p_org,o.customer_id))))
$$;

do $$declare t text; begin
 foreach t in array array['demo_workspaces','organizations','memberships','customers','customer_contacts','customer_memberships','opportunities','opportunity_notes','site_visits','service_items','quotes','quote_versions','quote_lines','tax_snapshots','approvals','jobs','follow_ups','attachments','delivery_attempts','payment_records','audit_events','invitations'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from anon, authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 end loop;
end $$;
-- Public wrappers expose only bounded JSON commands. Their implementations stay
-- in private; every branch applies role, tenant and resource scope checks.
create function private.command(p_payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare a text:=p_payload->>'action';org uuid:=(p_payload->>'organization_id')::uuid;rid uuid:=(p_payload->>'id')::uuid;
 role_name text;result jsonb;new_id uuid;vid uuid;token text;ref text;v public.quote_versions; q public.quotes;o public.opportunities; existing public.approvals;
 expected integer:=(p_payload->>'expected_version')::integer;requested_discount numeric;limit_bps integer;cust uuid;nonce uuid;taxes_input jsonb;tax_item jsonb;revoked_user uuid;prior_payment public.payment_records;begin
 if auth.uid() is null then raise exception using errcode='42501',message='AUTH_REQUIRED';end if;
 if a='record_payment' then rid:=coalesce(rid,(p_payload->>'quote_id')::uuid);end if;
 if p_payload ? 'channel' then p_payload:=p_payload||jsonb_build_object('delivery_mode',p_payload->>'channel','manual_reference',coalesce(p_payload->>'note',''));end if;
 if pg_column_size(p_payload)>131072 then raise exception 'REQUEST_TOO_LARGE';end if;
 if not private.rate_limit('commands',auth.uid()::text,120,60) then raise exception 'RATE_LIMITED';end if;
 if a in ('consume_invitation','accept_invitation') then
  select i.id into new_id from public.invitations i join auth.users u on u.id=auth.uid()
   where i.token_hash=encode(extensions.digest(coalesce(p_payload->>'token',''),'sha256'),'hex') and i.expires_at>now() and i.consumed_at is null
   and lower(i.email)=lower(u.email) and u.email_confirmed_at is not null for update of i;
  if new_id is null then raise exception using errcode='42501',message='INVITATION_INVALID';end if;
  select organization_id into org from public.invitations where id=new_id;
  if not private.tenant_live(org) then raise exception using errcode='42501',message='FORBIDDEN';end if;
  insert into public.memberships(organization_id,user_id,role)
   select organization_id,auth.uid(),role from public.invitations where id=new_id and role<>'customer'
   on conflict(organization_id,user_id) do update set active=true,role=excluded.role;
  insert into public.customer_memberships(organization_id,customer_id,user_id)
   select organization_id,customer_id,auth.uid() from public.invitations where id=new_id and role='customer'
   on conflict(organization_id,customer_id,user_id) do update set active=true;
  update public.invitations set consumed_at=now() where id=new_id;
  return jsonb_build_object('id',new_id,'organization_id',org);
 end if;
 if a='reset_demo' then return private.reset_demo(org);end if;
 if a='decide_quote' then
  select * into q from public.quotes where id=rid and organization_id=org for update;
  if q.id is null or not private.is_customer(org,q.customer_id) then raise exception using errcode='42501',message='FORBIDDEN';end if;
  vid:=(p_payload->>'version_id')::uuid;
  select * into v from public.quote_versions where id=vid and organization_id=org and quote_id=q.id for update;
  if v.id is null or q.current_version_id<>vid or not v.is_current then raise exception 'CONFLICT_STALE_VERSION';end if;
  select * into existing from public.approvals where quote_version_id=vid;
  if existing.id is not null then
   if existing.actor_id=auth.uid() and existing.decision=p_payload->>'decision' then return jsonb_build_object('id',q.id,'version_id',vid,'approval_id',existing.id,'idempotent',true);end if;
   raise exception 'CONFLICT_ALREADY_DECIDED';
  end if;
  if v.status<>'sent' or v.valid_until<(now() at time zone (select timezone from public.organizations where id=org))::date then raise exception 'CONFLICT_EXPIRED_OR_NOT_SENT';end if;
  if p_payload->>'decision' not in ('approved','rejected','changes_requested') or length(coalesce(p_payload->>'confirmation','')) not between 5 and 500 then raise exception 'INVALID_DECISION';end if;
  if p_payload->>'decision'<>'approved' and length(trim(coalesce(p_payload->>'comment','')))=0 then raise exception 'COMMENT_REQUIRED';end if;
  insert into public.approvals(organization_id,quote_version_id,actor_id,decision,comment,confirmation)
   values(org,vid,auth.uid(),p_payload->>'decision',left(coalesce(p_payload->>'comment',''),4000),p_payload->>'confirmation') returning id into new_id;
  update public.quote_versions set status=case when p_payload->>'decision'='approved' then 'approved' else 'rejected' end,row_version=row_version+1 where id=vid;
  if p_payload->>'decision'='approved' then
   insert into public.jobs(organization_id,quote_id,quote_version_id,number) values(org,q.id,vid,'JOB-'||q.number) on conflict(quote_id) do nothing;
   update public.opportunities set status='won',row_version=row_version+1 where id=q.opportunity_id and organization_id=org;
  end if;
  insert into public.audit_events(organization_id,actor_id,resource_id,action,details) values(org,auth.uid(),vid,'quote.'||(p_payload->>'decision'),jsonb_build_object('version_number',v.version_number));
  return jsonb_build_object('id',q.id,'version_id',vid,'approval_id',new_id);
 end if;
 role_name:=private.assert_actor(org);
 if a='create_customer' then
  if role_name='estimator' then raise exception using errcode='42501',message='FORBIDDEN';end if;
  insert into public.customers(organization_id,name,email,phone,address,contact_name,number) values(org,p_payload->>'name',p_payload->>'email',coalesce(p_payload->>'phone',''),coalesce(p_payload->>'address',p_payload->>'location',''),coalesce(p_payload->>'contact_name',''),'CUS-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))) returning id into new_id;
 elsif a='update_customer' then
  if role_name='estimator' then raise exception using errcode='42501',message='FORBIDDEN';end if;
  update public.customers set name=p_payload->>'name',email=p_payload->>'email',phone=coalesce(p_payload->>'phone',''),address=coalesce(p_payload->>'address',p_payload->>'location',''),contact_name=coalesce(p_payload->>'contact_name',''),row_version=row_version+1 where id=rid and organization_id=org and row_version=expected returning id into new_id;
  if new_id is null then raise exception 'CONFLICT_STALE_VERSION';end if;
 elsif a='create_opportunity' then
  if role_name='estimator' then raise exception using errcode='42501',message='FORBIDDEN';end if;
  cust:=(p_payload->>'customer_id')::uuid;
  if not private.can_customer(org,cust) then raise exception using errcode='42501',message='FORBIDDEN';end if;
  insert into public.opportunities(organization_id,customer_id,title,number,service,description,location,source,desired_date,assignee_id)
  values(org,cust,p_payload->>'title','OP-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)),p_payload->>'service',coalesce(p_payload->>'description',''),coalesce(p_payload->>'location',''),coalesce(p_payload->>'source','manual'),(p_payload->>'desired_date')::date,(p_payload->>'assignee_id')::uuid) returning id into new_id;
 elsif a='update_opportunity' then
  if not private.can_opportunity(org,rid) then raise exception using errcode='42501',message='FORBIDDEN';end if;
  if role_name='estimator' and (p_payload ? 'assignee_id' or p_payload ? 'customer_id') then raise exception using errcode='42501',message='FORBIDDEN';end if;
  if p_payload ? 'customer_id' and not private.can_customer(org,(p_payload->>'customer_id')::uuid) then raise exception using errcode='42501',message='FORBIDDEN';end if;
  update public.opportunities set title=coalesce(p_payload->>'title',title),description=coalesce(p_payload->>'description',description),status=coalesce(p_payload->>'status',status),
  customer_id=coalesce((p_payload->>'customer_id')::uuid,customer_id),source=coalesce(p_payload->>'source',source),service=coalesce(p_payload->>'service',service),location=coalesce(p_payload->>'location',location),loss_reason=coalesce(p_payload->>'loss_reason',loss_reason),
  assignee_id=case when p_payload ? 'assignee_id' then (p_payload->>'assignee_id')::uuid else assignee_id end,
  desired_date=case when p_payload ? 'desired_date' then (p_payload->>'desired_date')::date else desired_date end,row_version=row_version+1,updated_at=now()
  where id=rid and organization_id=org and row_version=expected returning id into new_id;
  if new_id is null then raise exception 'CONFLICT_STALE_VERSION';end if;
 elsif a in ('add_note','schedule_visit') then
  rid:=coalesce((p_payload->>'opportunity_id')::uuid,rid);
  if not private.can_opportunity(org,rid) then raise exception using errcode='42501',message='FORBIDDEN';end if;
  if a='add_note' then
   insert into public.opportunity_notes(organization_id,opportunity_id,body,visibility,author_id) values(org,rid,p_payload->>'body',coalesce(p_payload->>'visibility','internal'),auth.uid()) returning id into new_id;
  else
   insert into public.site_visits(organization_id,opportunity_id,scheduled_at,notes,assignee_id) values(org,rid,(p_payload->>'scheduled_at')::timestamptz,coalesce(p_payload->>'notes',''),(p_payload->>'assignee_id')::uuid) returning id into new_id;
   update public.opportunities set status='visit',row_version=row_version+1 where id=rid;
  end if;
 elsif a='create_quote' then
  rid:=(p_payload->>'opportunity_id')::uuid;
  if not private.can_opportunity(org,rid) then raise exception using errcode='42501',message='FORBIDDEN';end if;
  select * into o from public.opportunities where id=rid and organization_id=org for update;
  insert into public.quotes(organization_id,customer_id,opportunity_id,number,title) values(org,o.customer_id,o.id,'Q-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)),coalesce(nullif(p_payload->>'title',''),o.title)) returning id into new_id;
  vid:=private.write_version(org,new_id,jsonb_build_object('lines',jsonb_build_array(jsonb_build_object('description',o.service,'quantity','1','unit','each','unit_price_cents',0,'discount_type','none','discount_value',0)),'taxes',(select tax_config from public.organizations where id=org),'valid_until',((now() at time zone (select timezone from public.organizations where id=org))::date+30),'scope',o.description,'terms','Commercial approval recorded in QuoteFlow.'));
  update public.opportunities set status='quote',row_version=row_version+1 where id=rid;
  result:=jsonb_build_object('version_id',vid);
 elsif a in ('save_quote','send_quote','review_discount','convert_job','record_payment','archive_quote','prepare_email') then
  select * into q from public.quotes where id=rid and organization_id=org for update;
  if q.id is null or (role_name='estimator' and not private.can_opportunity(org,q.opportunity_id)) then raise exception using errcode='42501',message='FORBIDDEN';end if;
  select * into v from public.quote_versions where id=q.current_version_id for update;
  new_id:=q.id;
  if a='save_quote' then
   if expected is null or expected<>v.row_version then raise exception 'CONFLICT_STALE_VERSION';end if;
   if v.status='approved' then raise exception 'CONFLICT_APPROVED_IMMUTABLE';end if;
   vid:=private.write_version(org,q.id,p_payload,case when v.status='draft' then v.id else null end);
   result:=jsonb_build_object('version_id',vid,'row_version',(select row_version from public.quote_versions where id=vid));
  elsif a='review_discount' then
   perform private.assert_actor(org,array['owner']);
   if expected is null or expected<>v.row_version or coalesce((p_payload->>'version_id')::uuid,v.id)<>v.id then raise exception 'CONFLICT_STALE_VERSION';end if;
   if v.status<>'draft' then raise exception 'CONFLICT_NOT_DRAFT';end if;
   if v.discount_requested_by=auth.uid() or v.created_by=auth.uid() then raise exception using errcode='42501',message='SEPARATE_REVIEWER_REQUIRED';end if;
   update public.quote_versions set discount_approved_by=auth.uid(),row_version=row_version+1 where id=v.id;
  elsif a='send_quote' then
   if expected is null or expected<>v.row_version then raise exception 'CONFLICT_STALE_VERSION';end if;
   if v.status<>'draft' or v.total_cents<=0 or v.valid_until<(now() at time zone (select timezone from public.organizations where id=org))::date then raise exception 'QUOTE_NOT_SENDABLE';end if;
   select discount_limit_bps into limit_bps from public.organizations where id=org;
   requested_discount:=v.line_discount_cents+v.discount_cents;
   if (requested_discount>round(v.subtotal_cents::numeric*limit_bps/10000) or (v.discount_type='percentage' and v.discount_value>limit_bps)) and v.discount_approved_by is null then raise exception 'DISCOUNT_REVIEW_REQUIRED';end if;
   if p_payload->>'delivery_mode'='simulated' then
    if not (select is_demo from public.organizations where id=org) then raise exception 'SIMULATION_DEMO_ONLY';end if;
    ref:='Demo — simulated delivery. No external email sent.';
   elsif p_payload->>'delivery_mode'='manual' and length(trim(coalesce(p_payload->>'manual_reference','')))>=3 then ref:=left(p_payload->>'manual_reference',250);
   else raise exception 'DELIVERY_REFERENCE_REQUIRED';end if;
   insert into public.delivery_attempts(organization_id,quote_version_id,mode,status,reference,actor_id,prepared_body)
    values(org,v.id,p_payload->>'delivery_mode',case when p_payload->>'delivery_mode'='simulated' then 'simulated' else 'recorded' end,ref,auth.uid(),left(coalesce(p_payload->>'prepared_body',''),6000));
   update public.quote_versions set status='sent',sent_at=now(),row_version=row_version+1 where id=v.id;
  elsif a='prepare_email' then
   insert into public.delivery_attempts(organization_id,quote_version_id,mode,status,reference,actor_id,prepared_body) values(org,v.id,'simulated','simulated','Draft only — no delivery',auth.uid(),left(coalesce(p_payload->>'body',''),6000));
  elsif a='convert_job' then
   if v.status<>'approved' then raise exception 'APPROVAL_REQUIRED';end if;
   insert into public.jobs(organization_id,quote_id,quote_version_id,number) values(org,q.id,v.id,'JOB-'||q.number) on conflict(quote_id) do nothing;
   select jsonb_build_object('job_id',id) into result from public.jobs where quote_id=q.id;
  elsif a='record_payment' then
   perform private.assert_actor(org,array['owner','coordinator']);
   if v.status<>'approved' then raise exception 'APPROVAL_REQUIRED';end if;
   nonce:=(p_payload->>'idempotency_key')::uuid;
   if nonce is null then raise exception 'IDEMPOTENCY_KEY_REQUIRED';end if;
   select * into prior_payment from public.payment_records where organization_id=org and idempotency_key=nonce;
   if prior_payment.id is not null then
    if prior_payment.quote_id=q.id and prior_payment.amount_cents=(p_payload->>'amount_cents')::bigint and prior_payment.reference=p_payload->>'reference' then return jsonb_build_object('id',q.id,'idempotent',true);end if;
    raise exception 'CONFLICT_IDEMPOTENCY_KEY_REUSED';
   end if;
   if coalesce((p_payload->>'amount_cents')::bigint,0)<=0 or (p_payload->>'amount_cents')::bigint+coalesce((select sum(amount_cents) from public.payment_records where quote_id=q.id),0)>v.total_cents then raise exception 'INVALID_PAYMENT_AMOUNT';end if;
   insert into public.payment_records(organization_id,quote_id,amount_cents,reference,idempotency_key,recorded_by) values(org,q.id,(p_payload->>'amount_cents')::bigint,p_payload->>'reference',nonce,auth.uid());
  else update public.quotes set archived_at=now(),row_version=row_version+1 where id=q.id;
  end if;
 elsif a='create_follow_up' then
  rid:=(p_payload->>'opportunity_id')::uuid;
  if not private.can_opportunity(org,rid) then raise exception using errcode='42501',message='FORBIDDEN';end if;
  insert into public.follow_ups(organization_id,opportunity_id,quote_id,assignee_id,title,due_at) values(org,rid,(p_payload->>'quote_id')::uuid,(p_payload->>'assignee_id')::uuid,p_payload->>'title',(p_payload->>'due_at')::timestamptz) returning id into new_id;
 elsif a='complete_follow_up' then
  if not exists(select 1 from public.follow_ups f where f.id=rid and f.organization_id=org and (role_name in ('owner','coordinator') or private.can_opportunity(org,f.opportunity_id))) then raise exception using errcode='42501',message='FORBIDDEN';end if;
  if exists(select 1 from public.follow_ups where id=rid and completed_at is not null) then return jsonb_build_object('id',rid,'idempotent',true);end if;
  update public.follow_ups set completed_at=coalesce(completed_at,now()),row_version=row_version+1 where id=rid and (expected is null or row_version=expected) returning id into new_id;
  if new_id is null then raise exception 'CONFLICT_STALE_VERSION';end if;
 elsif a='save_catalog_item' then
  perform private.assert_actor(org,array['owner']);
  if rid is null then
   insert into public.service_items(organization_id,name,description,unit,unit_price_cents,category) values(org,p_payload->>'name',coalesce(p_payload->>'description',''),p_payload->>'unit',(p_payload->>'unit_price_cents')::bigint,coalesce(p_payload->>'category','service')) returning id into new_id;
  else
   update public.service_items set name=p_payload->>'name',description=coalesce(p_payload->>'description',''),unit=p_payload->>'unit',unit_price_cents=(p_payload->>'unit_price_cents')::bigint,active=coalesce((p_payload->>'active')::boolean,true),category=coalesce(p_payload->>'category',category),row_version=row_version+1 where id=rid and organization_id=org and row_version=expected returning id into new_id;
   if new_id is null then raise exception 'CONFLICT_STALE_VERSION';end if;
  end if;
 elsif a='save_settings' then
  perform private.assert_actor(org,array['owner']);
  if p_payload ? 'discount_limit_bps' or p_payload ? 'published' or p_payload ? 'retention_days' then perform private.assert_sensitive(org);end if;
  if p_payload ? 'timezone' and not exists(select 1 from pg_timezone_names where name=p_payload->>'timezone') then raise exception 'INVALID_TIMEZONE';end if;
  taxes_input:=coalesce(p_payload->'taxes',p_payload->'tax_config');
  if taxes_input is not null then
   if jsonb_typeof(taxes_input)<>'array' or jsonb_array_length(taxes_input)>5 then raise exception 'INVALID_TAXES';end if;
   for tax_item in select * from jsonb_array_elements(taxes_input) loop
    if jsonb_typeof(tax_item)<>'object' or jsonb_typeof(tax_item->'rate_bps') is distinct from 'number' or length(trim(coalesce(tax_item->>'name',''))) not between 1 and 80 or
     (tax_item->>'rate_bps')::numeric<>(tax_item->>'rate_bps')::integer or (tax_item->>'rate_bps')::integer not between 0 and 10000 then raise exception 'INVALID_TAX';end if;
   end loop;
  end if;
  if p_payload ? 'services' and (jsonb_typeof(p_payload->'services')<>'array' or jsonb_array_length(p_payload->'services') not between 1 and 20) then raise exception 'INVALID_SERVICES';end if;
  if p_payload ? 'services' and exists(select 1 from jsonb_array_elements(p_payload->'services') s where jsonb_typeof(s)<>'string' or length(trim(s#>>'{}')) not between 1 and 80) then raise exception 'INVALID_SERVICES';end if;
  update public.organizations set name=coalesce(p_payload->>'name',name),timezone=coalesce(p_payload->>'timezone',timezone),locale=coalesce(p_payload->>'locale',locale),
  coverage_area=coalesce(p_payload->>'coverage_area',coverage_area),services=case when p_payload ? 'services' then array(select jsonb_array_elements_text(p_payload->'services')) else services end,tax_config=coalesce(p_payload->'taxes',p_payload->'tax_config',tax_config),
  discount_limit_bps=coalesce((p_payload->>'discount_limit_bps')::integer,discount_limit_bps),published=coalesce((p_payload->>'published')::boolean,published),retention_days=coalesce((p_payload->>'retention_days')::integer,retention_days),row_version=row_version+1
  where id=org and row_version=expected returning id into new_id;
  if new_id is null then raise exception 'CONFLICT_STALE_VERSION';end if;
 elsif a='invite_member' then
  perform private.assert_sensitive(org);
  if not private.rate_limit('invitations',org::text,10,3600) then raise exception 'RATE_LIMITED';end if;
  if p_payload->>'role' not in ('owner','coordinator','estimator','customer') then raise exception 'INVALID_ROLE';end if;
  token:=encode(extensions.gen_random_bytes(32),'hex');
  insert into public.invitations(organization_id,customer_id,email,role,token_hash,expires_at,created_by) values(org,(p_payload->>'customer_id')::uuid,lower(p_payload->>'email'),p_payload->>'role',encode(extensions.digest(token,'sha256'),'hex'),now()+interval '48 hours',auth.uid()) returning id into new_id;
  result:=jsonb_build_object('token',token,'expires_at',now()+interval '48 hours','delivery','manual_link');
 elsif a='revoke_member' then
  perform private.assert_sensitive(org);
  if exists(select 1 from public.memberships where id=rid and organization_id=org and user_id=auth.uid()) or exists(select 1 from public.customer_memberships where id=rid and organization_id=org and user_id=auth.uid()) then raise exception 'CANNOT_REVOKE_SELF';end if;
  update public.memberships set active=false where id=rid and organization_id=org returning id,user_id into new_id,revoked_user;
  if new_id is null then update public.customer_memberships set active=false where id=rid and organization_id=org returning id,user_id into new_id,revoked_user;end if;
  if new_id is null then raise exception using errcode='42501',message='FORBIDDEN';end if;
  update public.customer_memberships set active=false where organization_id=org and user_id=revoked_user;
 elsif a in ('create_attachment','begin_attachment','register_attachment') then
  rid:=(p_payload->>'opportunity_id')::uuid;
  if not private.can_opportunity(org,rid) then raise exception using errcode='42501',message='FORBIDDEN';end if;
  if (select is_demo from public.organizations where id=org) then raise exception 'DEMO_PERSONAL_UPLOADS_DISABLED';end if;
  if coalesce(p_payload->>'mime_type',p_payload->>'media_type') not in ('image/jpeg','image/png','image/webp') then raise exception 'UNSUPPORTED_FILE_TYPE';end if;
  if not private.rate_limit('uploads',org::text,40,3600) then raise exception 'RATE_LIMITED';end if;
  perform pg_advisory_xact_lock(hashtextextended(org::text||':uploads',0));
  if (select count(*) from public.attachments where organization_id=org and status<>'rejected')>=100 or
   (select coalesce(sum(size_bytes),0) from public.attachments where organization_id=org and status<>'rejected')+coalesce(p_payload->>'size_bytes',p_payload->>'byte_size')::integer>31457280 then raise exception 'STORAGE_QUOTA_EXCEEDED';end if;
  new_id:=gen_random_uuid();
  insert into public.attachments(id,organization_id,opportunity_id,name,storage_path,mime_type,size_bytes,shared_with_customer,created_by)
  values(new_id,org,rid,left(coalesce(p_payload->>'name',p_payload->>'filename'),200),org::text||'/'||new_id::text,coalesce(p_payload->>'mime_type',p_payload->>'media_type'),coalesce(p_payload->>'size_bytes',p_payload->>'byte_size')::integer,coalesce((p_payload->>'shared_with_customer')::boolean,false),auth.uid());
  result:=jsonb_build_object('storage_path',org::text||'/'||new_id::text);
 elsif a='finalize_attachment' then
  if not exists(select 1 from public.attachments where id=rid and organization_id=org and created_by=auth.uid() and private.can_opportunity(org,opportunity_id)) then raise exception using errcode='42501',message='FORBIDDEN';end if;
  if coalesce((p_payload->>'success')::boolean,false) and not exists(select 1 from storage.objects s join public.attachments a on a.storage_path=s.name where a.id=rid and s.bucket_id='quote-attachments') then raise exception 'UPLOAD_NOT_FOUND';end if;
  update public.attachments set status=case when (p_payload->>'success')::boolean then 'ready' else 'rejected' end where id=rid returning id into new_id;
 else raise exception 'UNKNOWN_COMMAND';end if;
 insert into public.audit_events(organization_id,actor_id,resource_id,action,request_id,details) values(org,auth.uid(),new_id,a,coalesce((p_payload->>'request_id')::uuid,gen_random_uuid()),jsonb_build_object('expected_version',expected));
 return coalesce(result,'{}'::jsonb)||jsonb_build_object('id',new_id);
end $$;
create function public.qf_command(payload jsonb) returns jsonb language sql security invoker set search_path='' as $$select private.command(payload)$$;

create function private.seed_demo(p_org uuid,p_actor uuid,p_primary boolean) returns void language plpgsql security definer set search_path='' as $$
declare c1 uuid:=gen_random_uuid();c2 uuid:=gen_random_uuid();m uuid;op uuid;q uuid;vid uuid;attachment_id uuid;i integer;st text;org_day date;begin
 org_day:=(now() at time zone (select timezone from public.organizations where id=p_org))::date;
 insert into public.customers(id,organization_id,number,name,contact_name,email,phone,address) values
 (c1,p_org,'CUS-001',case when p_primary then 'Harbour Sample Offices' else 'Maple Test Properties' end,'Jordan Example','jordan@harbour.example','+1 604 555 0101','Fictional site, Vancouver'),
 (c2,p_org,'CUS-002',case when p_primary then 'Pacific Demo Workspace' else 'Richmond Sample Retail' end,'Alex Sample','alex@pacific.example','+1 604 555 0102','Fictional site, Burnaby');
 insert into public.customer_contacts(organization_id,customer_id,name,email) values(p_org,c1,'Jordan Example','jordan@harbour.example'),(p_org,c2,'Alex Sample','alex@pacific.example');
 if p_primary then
  select id into m from public.memberships where organization_id=p_org and user_id=p_actor;
 end if;
 insert into public.service_items(organization_id,name,description,unit,unit_price_cents,category) values
 (p_org,'Interior wall painting','Preparation and two coats; fictional example price.','room',12995,'service'),
 (p_org,'Commercial cleaning','Fictional example rate.','hour',6500,'service'),
 (p_org,'Preventive maintenance','Fictional example visit.','visit',24000,'service'),
 (p_org,'Low-VOC paint allowance','Fictional example material allowance.','can',7800,'material');
 for i in 1..case when p_primary then 10 else 2 end loop
  op:=gen_random_uuid();
  insert into public.opportunities(id,organization_id,customer_id,number,title,description,service,location,status,source,desired_date,assignee_id,created_at)
  values(op,p_org,case when i%2=1 then c1 else c2 end,'OP-'||lpad(i::text,4,'0'),
   (array['Reception refresh','Weekly office care','Hallway painting','Seasonal maintenance','Meeting room refresh','Move-out clean','Exterior touch-ups','Warehouse care','Lobby refresh','Site assessment'])[i],
   'Fictional portfolio request. Confirm measurements and scope during the site visit.',
   (array['Painting','Commercial cleaning','Maintenance'])[(i%3)+1],
   (array['Vancouver — fictional site','Burnaby — fictional site','Richmond — fictional site'])[(i%3)+1],
   case when i<=6 then 'quote' when i=7 then 'qualified' when i=8 then 'visit' else 'new' end,'demo',org_day+(i*2),case when i>=9 then null else m end,now()-(i||' days')::interval);
  insert into public.opportunity_notes(organization_id,opportunity_id,body,visibility,author_id) values(p_org,op,'Internal demonstration note. No real customer information.','internal',p_actor);
  if i=1 and p_primary then insert into public.opportunity_notes(organization_id,opportunity_id,body,visibility,author_id) values(p_org,op,'Fictional customer message: please review the proposed scope before your site visit.','customer',p_actor);end if;
  if i=1 and p_primary then
   attachment_id:=gen_random_uuid();
   insert into public.attachments(id,organization_id,opportunity_id,name,storage_path,mime_type,size_bytes,status,shared_with_customer,synthetic,created_by)
   values(attachment_id,p_org,op,'Fictional site plan.png','synthetic/'||p_org::text||'/'||attachment_id::text,'image/png',1024,'ready',true,true,p_actor);
  end if;
  if i<=6 and p_primary then
   q:=gen_random_uuid();
   insert into public.quotes(id,organization_id,customer_id,opportunity_id,number,title,created_at) values(q,p_org,case when i%2=1 then c1 else c2 end,op,'Q-2026-'||lpad(i::text,3,'0'),(select title from public.opportunities where id=op),now()-(i||' days')::interval);
   vid:=private.write_version(p_org,q,jsonb_build_object('lines',jsonb_build_array(jsonb_build_object('description','Interior preparation and painting — fictional example','quantity','3','unit','room','unit_price_cents',12995,'discount_type','none','discount_value',0)),
    'discount_type','percentage','discount_value',case when i=6 then 2000 else 1000 end,'taxes',jsonb_build_array(jsonb_build_object('name','Example tax — verify before use','rate_bps',500)),
    'scope','Prepare surfaces and apply two coats. Protect adjacent finishes and leave the work area tidy.','exclusions','Structural repairs, hazardous materials and permits are excluded.','terms','CAD. Fictional example pricing. Commercial approval is recorded; no certified signature is provided.','valid_until',case when i=4 then org_day-1 else org_day+21 end,'deposit_requested_cents',10000));
   st:=case i when 1 then 'sent' when 2 then 'draft' when 3 then 'approved' when 4 then 'expired' when 5 then 'sent' else 'draft' end;
   update public.quote_versions set status=st,sent_at=case when st<>'draft' then now()-interval '2 days' else null end where id=vid;
   if i=5 then
    update public.quote_versions set status='sent' where id=vid;
    vid:=private.write_version(p_org,q,jsonb_build_object('lines',jsonb_build_array(jsonb_build_object('description','Revised scope — fictional example','quantity','3','unit','room','unit_price_cents',12995,'discount_type','none','discount_value',0)),'discount_type','percentage','discount_value',1000,'taxes',jsonb_build_array(jsonb_build_object('name','Example tax — verify before use','rate_bps',500)),'scope','Revised preparation and two coats.','terms','Fictional demonstration terms.','valid_until',org_day+21));
    update public.quote_versions set status='sent',sent_at=now()-interval '1 day' where id=vid;
   end if;
   if st in ('sent','approved','expired') then insert into public.delivery_attempts(organization_id,quote_version_id,mode,status,reference,actor_id,prepared_body) values(p_org,vid,'simulated','simulated','Demo — simulated delivery. No external email sent.',p_actor,'Fictional proposal prepared for review.');end if;
   if i=3 then
    insert into public.approvals(organization_id,quote_version_id,actor_id,decision,confirmation) values(p_org,vid,p_actor,'approved','Fictional commercial approval for portfolio demonstration.');
    insert into public.jobs(organization_id,quote_id,quote_version_id,number) values(p_org,q,vid,'JOB-Q-2026-003');
    update public.opportunities set status='won' where id=op;
   end if;
   if i in (1,2,5,6) then insert into public.follow_ups(organization_id,opportunity_id,quote_id,assignee_id,title,due_at) values(p_org,op,q,m,case when i=6 then 'Review requested discount' else 'Follow up on proposal' end,now()+((i-3)||' days')::interval);end if;
  end if;
 end loop;
end $$;
create function private.bootstrap_demo() returns jsonb language plpgsql security definer set search_path='' as $$
declare w uuid;org uuid;org2 uuid;exp timestamptz;begin
 if auth.uid() is null then raise exception using errcode='42501',message='AUTH_REQUIRED';end if;
 if not (select demo_enabled from private.runtime_settings where id) then raise exception 'DEMO_NOT_CONFIGURED';end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 select id,expires_at into w,exp from public.demo_workspaces where owner_user_id=auth.uid();
 if w is not null then
  if exp<=now() then raise exception 'DEMO_EXPIRED';end if;
  select o.id into org from public.organizations o join public.memberships m on m.organization_id=o.id and m.user_id=auth.uid() and m.active where o.demo_workspace_id=w order by o.created_at limit 1;
  if org is null then raise exception using errcode='42501',message='FORBIDDEN';end if;
  return jsonb_build_object('organization_id',org,'expires_at',exp);
 end if;
 if not private.rate_limit('demo-create',auth.uid()::text,3,86400) then raise exception 'RATE_LIMITED';end if;
 perform pg_advisory_xact_lock(hashtextextended('quoteflow:demo-capacity',0));
 if (select count(*) from public.demo_workspaces where expires_at>now())>=1000 then raise exception 'DEMO_CAPACITY_REACHED';end if;
 insert into public.demo_workspaces(owner_user_id) values(auth.uid()) returning id,expires_at into w,exp;
 org:=gen_random_uuid();org2:=gen_random_uuid();
 insert into public.organizations(id,name,slug,is_demo,demo_workspace_id,published) values
 (org,'Cedar Demo Services','cedar-demo-'||substr(replace(org::text,'-',''),1,12),true,w,true),
 (org2,'Harbour Demo Maintenance','harbour-demo-'||substr(replace(org2::text,'-',''),1,12),true,w,false);
 insert into public.memberships(organization_id,user_id,role,display_name) values(org,auth.uid(),'owner','Taylor Demo');
 perform private.seed_demo(org,auth.uid(),true);perform private.seed_demo(org2,auth.uid(),false);
 insert into public.audit_events(organization_id,actor_id,action) values(org,auth.uid(),'demo.created');
 return jsonb_build_object('organization_id',org,'expires_at',exp);
end $$;
create function public.qf_bootstrap_demo() returns jsonb language sql security invoker set search_path='' as $$select private.bootstrap_demo()$$;
create function private.reset_demo(p_expected_org uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare w uuid;begin
 if auth.uid() is null then raise exception using errcode='42501',message='AUTH_REQUIRED';end if;
 if not (select demo_enabled from private.runtime_settings where id) then raise exception 'DEMO_NOT_CONFIGURED';end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 if not private.rate_limit('demo-reset',auth.uid()::text,5,3600) then raise exception 'RATE_LIMITED';end if;
 select id into w from public.demo_workspaces where owner_user_id=auth.uid() and expires_at>now() for update;
 if w is null then raise exception using errcode='42501',message='DEMO_EXPIRED';end if;
 if p_expected_org is not null and not exists(select 1 from public.organizations where id=p_expected_org and demo_workspace_id=w) then return private.bootstrap_demo();end if;
 delete from public.demo_workspaces where id=w;
 return private.bootstrap_demo();
end $$;
create function public.qf_reset_demo() returns jsonb language sql security invoker set search_path='' as $$select private.reset_demo(null)$$;

create function private.public_business(p_slug text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('name',o.name,'slug',o.slug,'coverage_area',o.coverage_area,'services',o.services,'is_demo',o.is_demo,'locale',o.locale)
 from public.organizations o left join public.demo_workspaces d on d.id=o.demo_workspace_id
 where o.slug=p_slug and o.published and (not o.is_demo or d.expires_at>now())
$$;
create function public.qf_public_business(p_slug text) returns jsonb language sql security invoker set search_path='' as $$select private.public_business(p_slug)$$;
create function private.request_quote(p_slug text,p_payload jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare org public.organizations;cid uuid;op uuid;nonce uuid:=(p_payload->>'idempotency_key')::uuid;ref text;fingerprint text;prior_hash text;begin
 if length(p_slug)>70 or nonce is null or pg_column_size(p_payload)>12000 then raise exception 'INVALID_REQUEST';end if;
 select o.* into org from public.organizations o left join public.demo_workspaces d on d.id=o.demo_workspace_id where o.slug=p_slug and o.published and (not o.is_demo or d.expires_at>now());
 if org.id is null then raise exception 'BUSINESS_NOT_FOUND';end if;
 if not private.rate_limit('public-request-org',org.id::text,50,3600) then raise exception 'RATE_LIMITED';end if;
 perform pg_advisory_xact_lock(hashtextextended(org.id::text||nonce::text,0));
 fingerprint:=encode(extensions.digest(jsonb_build_object('name',p_payload->>'name','email',lower(p_payload->>'email'),'phone',coalesce(p_payload->>'phone',''),'service',p_payload->>'service','location',coalesce(p_payload->>'location',''),'description',p_payload->>'description','desired_date',p_payload->>'desired_date')::text,'sha256'),'hex');
 select opportunity_id,request_hash into op,prior_hash from private.public_receipts where organization_id=org.id and idempotency_key=nonce;
 if op is not null then
  if prior_hash<>fingerprint then raise exception 'CONFLICT_IDEMPOTENCY_KEY_REUSED';end if;
  return jsonb_build_object('reference',(select number from public.opportunities where id=op),'idempotent',true);
 end if;
 if length(trim(coalesce(p_payload->>'name',''))) not between 2 and 150 or length(trim(coalesce(p_payload->>'email',''))) not between 3 and 254 or position('@' in p_payload->>'email')<2 or length(trim(coalesce(p_payload->>'description',''))) not between 10 and 4000 or length(coalesce(p_payload->>'location',''))>300 or not (p_payload->>'service'=any(org.services)) or length(coalesce(p_payload->>'phone',''))>40 then raise exception 'INVALID_REQUEST';end if;
 if coalesce(p_payload->>'website','')<>'' then raise exception 'INVALID_REQUEST';end if;
 if org.is_demo and right(lower(p_payload->>'email'),8)<>'.example' then raise exception 'DEMO_EXAMPLE_EMAIL_REQUIRED';end if;
 -- Only synthetic demo intake can reuse a seeded fictional contact. Real intake
 -- always creates a new unverified lead and never merges accounts by email.
 if org.is_demo then select id into cid from public.customers where organization_id=org.id and lower(email)=lower(p_payload->>'email') order by number limit 1;end if;
 if cid is null then insert into public.customers(organization_id,name,email,phone,address,number) values(org.id,p_payload->>'name',lower(p_payload->>'email'),coalesce(p_payload->>'phone',''),coalesce(p_payload->>'location',''),'CUS-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8))) returning id into cid;end if;
 ref:='REQ-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
 insert into public.opportunities(organization_id,customer_id,title,number,service,location,description,source,desired_date) values(org.id,cid,left((p_payload->>'service')||' request — '||(p_payload->>'name'),160),ref,p_payload->>'service',coalesce(p_payload->>'location',''),p_payload->>'description','public_form',(p_payload->>'desired_date')::date) returning id into op;
 insert into private.public_receipts(organization_id,idempotency_key,opportunity_id,request_hash) values(org.id,nonce,op,fingerprint);
 insert into public.audit_events(organization_id,resource_id,action) values(org.id,op,'public_request.received');
 return jsonb_build_object('reference',ref);
end $$;
create function public.qf_request_quote(p_slug text,p_payload jsonb) returns jsonb language sql security invoker set search_path='' as $$select private.request_quote(p_slug,p_payload)$$;

create function public.qf_dashboard(p_organization_id uuid) returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
 'stats',jsonb_build_object(
 'open_opportunities',(select count(*) from public.opportunities where organization_id=p_organization_id and status not in ('won','lost')),
 'open_pipeline_cents',(select coalesce(sum(v.total_cents),0) from public.quotes q join public.quote_versions v on v.id=q.current_version_id where q.organization_id=p_organization_id and v.status in ('draft','sent') and q.archived_at is null),
 'pending_quotes',(select count(*) from public.quote_versions where organization_id=p_organization_id and is_current and status='sent'),
 'overdue_follow_ups',(select count(*) from public.follow_ups where organization_id=p_organization_id and due_at<now() and completed_at is null),
 'unassigned_opportunities',(select count(*) from public.opportunities where organization_id=p_organization_id and assignee_id is null and status not in ('won','lost')),
 'approved_this_month_cents',(select coalesce(sum(v.total_cents),0) from public.quote_versions v join public.approvals a on a.quote_version_id=v.id where v.organization_id=p_organization_id and a.decision='approved' and a.created_at>=date_trunc('month',now()))),
 'follow_ups',(select coalesce(jsonb_agg(to_jsonb(f)||jsonb_build_object('opportunities',(select jsonb_build_object('id',o.id,'title',o.title,'number',o.number) from public.opportunities o where o.id=f.opportunity_id))),'[]'::jsonb) from (select * from public.follow_ups where organization_id=p_organization_id and completed_at is null order by due_at limit 10) f),
 'quotes',(select coalesce(jsonb_agg(to_jsonb(q)||jsonb_build_object('customers',(select jsonb_build_object('id',c.id,'name',c.name,'email',c.email) from public.customers c where c.id=q.customer_id),'current_version',(select to_jsonb(v) from public.quote_versions v where v.id=q.current_version_id))),'[]'::jsonb) from (select q.* from public.quotes q join public.quote_versions v on v.id=q.current_version_id where q.organization_id=p_organization_id and v.status='sent' order by q.created_at desc limit 10) q),
 'opportunities',(select coalesce(jsonb_agg(to_jsonb(o)||jsonb_build_object('customers',(select jsonb_build_object('id',c.id,'name',c.name,'email',c.email) from public.customers c where c.id=o.customer_id))),'[]'::jsonb) from (select * from public.opportunities where organization_id=p_organization_id order by created_at desc limit 10) o))
$$;

create function private.cleanup_demo() returns jsonb language plpgsql security definer set search_path='' as $$
declare n integer;begin
 if not (select demo_enabled from private.runtime_settings where id) then return jsonb_build_object('deleted',0,'workspaces_deleted',0,'pending_user_ids','[]'::jsonb);end if;
 -- Storage deletion is intentionally handled by the cleanup worker before this
 -- function; demo uploads are prohibited and seeds have no stored personal files.
 with expired as (delete from public.demo_workspaces where expires_at<=now() returning owner_user_id),
 enqueued as (insert into private.demo_identity_cleanup(user_id) select owner_user_id from expired on conflict(user_id) do nothing returning user_id)
 select count(*)::integer into n from expired;
 delete from private.rate_limits where bucket<now()-interval '2 days';
 return jsonb_build_object('deleted',n,'workspaces_deleted',n,'pending_user_ids',(select coalesce(jsonb_agg(user_id),'[]'::jsonb) from (select user_id from private.demo_identity_cleanup order by queued_at limit 100) p));
end $$;
create function public.qf_cleanup_demo() returns jsonb language sql security invoker set search_path='' as $$select private.cleanup_demo()$$;
create function private.complete_identity_cleanup(p_user_id uuid) returns void language sql security definer set search_path='' as $$delete from private.demo_identity_cleanup where user_id=p_user_id$$;
create function public.qf_complete_identity_cleanup(p_user_id uuid) returns void language sql security invoker set search_path='' as $$select private.complete_identity_cleanup(p_user_id)$$;
create function private.configure_environment(p_demo_enabled boolean) returns void language plpgsql security definer set search_path='' as $$begin
 if p_demo_enabled and exists(select 1 from public.organizations where not is_demo) then raise exception 'REAL_DATA_PREVENTS_DEMO_MODE';end if;
 update private.runtime_settings set demo_enabled=p_demo_enabled where id;
end $$;
create function public.qf_configure_environment(p_demo_enabled boolean) returns void language sql security invoker set search_path='' as $$select private.configure_environment(p_demo_enabled)$$;

-- Private Storage: object path and active authorization must both match metadata.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('quote-attachments','quote-attachments',false,3145728,array['image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
create policy quote_attachment_download on storage.objects for select to authenticated using(bucket_id='quote-attachments' and exists(select 1 from public.attachments a where a.storage_path=storage.objects.name and a.status='ready' and private.can_attachment(a.organization_id,a.id)));
-- Direct user Storage writes are denied. The BFF uploads validated processed images using a narrowly scoped internal capability.


create policy own_workspace on public.demo_workspaces for select to authenticated using(owner_user_id=(select auth.uid()) and expires_at>now());
create policy organization_read on public.organizations for select to authenticated using(private.staff_role(id) is not null or exists(select 1 from public.customer_memberships c where c.organization_id=id and c.user_id=(select auth.uid()) and c.active and private.tenant_live(id)));
create policy memberships_read on public.memberships for select to authenticated using(private.staff_role(organization_id) is not null);
create policy customer_read on public.customers for select to authenticated using(private.can_customer(organization_id,id));
create policy contacts_read on public.customer_contacts for select to authenticated using(private.can_customer(organization_id,customer_id));
create policy customer_memberships_read on public.customer_memberships for select to authenticated using((user_id=(select auth.uid()) or private.staff_role(organization_id)='owner') and private.tenant_live(organization_id));
create policy opportunity_read on public.opportunities for select to authenticated using(private.can_opportunity(organization_id,id));
create policy notes_read on public.opportunity_notes for select to authenticated using(private.can_opportunity(organization_id,opportunity_id) or (visibility='customer' and private.is_opportunity_customer(organization_id,opportunity_id)));
create policy visits_read on public.site_visits for select to authenticated using(private.can_opportunity(organization_id,opportunity_id));
create policy catalog_read on public.service_items for select to authenticated using(private.staff_role(organization_id) is not null);
create policy quote_read on public.quotes for select to authenticated using(private.can_quote(organization_id,id));
create policy version_read on public.quote_versions for select to authenticated using(private.can_version(organization_id,id));
create policy lines_read on public.quote_lines for select to authenticated using(private.can_version(organization_id,quote_version_id));
create policy taxes_read on public.tax_snapshots for select to authenticated using(private.can_version(organization_id,quote_version_id));
create policy approvals_read on public.approvals for select to authenticated using(private.can_version(organization_id,quote_version_id));
create policy jobs_read on public.jobs for select to authenticated using(private.staff_role(organization_id) in ('owner','coordinator') or exists(select 1 from public.quotes q where q.id=quote_id and private.can_opportunity(organization_id,q.opportunity_id)));
create policy follow_ups_read on public.follow_ups for select to authenticated using(private.staff_role(organization_id) in ('owner','coordinator') or private.can_opportunity(organization_id,opportunity_id));
create policy attachment_read on public.attachments for select to authenticated using(private.can_attachment(organization_id,id));
create policy delivery_read on public.delivery_attempts for select to authenticated using(private.staff_role(organization_id) is not null and private.can_version(organization_id,quote_version_id));
create policy payment_read on public.payment_records for select to authenticated using(private.can_quote(organization_id,quote_id));
create policy audit_read on public.audit_events for select to authenticated using(private.staff_role(organization_id)='owner');
create policy invitations_read on public.invitations for select to authenticated using(private.staff_role(organization_id)='owner');

-- No INSERT/UPDATE/DELETE grants exist for application users. This intentionally
-- denies all alternative Data API write paths, including state/role/totals changes.
-- Writes use the narrow functions below, which check scope before bypassing RLS.
create function private.assert_actor(p_org uuid,p_roles text[] default array['owner','coordinator','estimator']) returns text language plpgsql security definer set search_path='' as $$
declare r text; begin
 if auth.uid() is null then raise exception using errcode='42501',message='AUTH_REQUIRED'; end if;
 r:=private.staff_role(p_org);
 if r is null or not r=any(p_roles) then raise exception using errcode='42501',message='FORBIDDEN'; end if;
 return r;
end $$;
create function private.assert_sensitive(p_org uuid) returns void language plpgsql security definer set search_path='' as $$
declare recent boolean; begin
 perform private.assert_actor(p_org,array['owner']);
 if (select is_demo from public.organizations where id=p_org) then return; end if;
 select exists(select 1 from jsonb_array_elements(coalesce(auth.jwt()->'amr','[]'::jsonb)) x where x->>'method'='totp' and (x->>'timestamp')::bigint>extract(epoch from now()-interval '10 minutes')) into recent;
 if coalesce(auth.jwt()->>'aal','')<>'aal2' or not coalesce(recent,false) then raise exception using errcode='42501',message='MFA_REQUIRED'; end if;
 if not exists(select 1 from auth.sessions s where s.id=(auth.jwt()->>'session_id')::uuid and s.user_id=auth.uid() and ((to_jsonb(s)->>'not_after') is null or (to_jsonb(s)->>'not_after')::timestamptz>now())) then raise exception using errcode='42501',message='SESSION_REVOKED'; end if;
end $$;
create function private.rate_limit(p_scope text,p_key text,p_limit integer,p_window_seconds integer) returns boolean language plpgsql security definer set search_path='' as $$
declare n integer; b timestamptz; begin
 if p_limit not between 1 and 10000 or p_window_seconds not between 1 and 86400 then raise exception 'INVALID_RATE_CONFIG'; end if;
 b:=to_timestamp(floor(extract(epoch from now())/p_window_seconds)*p_window_seconds);
 insert into private.rate_limits(scope,key_hash,bucket,hits) values(p_scope,encode(extensions.digest(p_key,'sha256'),'hex'),b,1)
 on conflict(scope,key_hash,bucket) do update set hits=private.rate_limits.hits+1 returning hits into n;
 return n<=p_limit;
end $$;
create function public.qf_rate_limit(p_scope text,p_key text,p_limit integer default 30,p_window_seconds integer default 60) returns boolean language sql security invoker set search_path='' as $$
 select private.rate_limit(p_scope,coalesce(auth.uid()::text,'anonymous')||':'||p_key,p_limit,p_window_seconds)
$$;

-- Shared money algorithm: PostgreSQL numeric round is half-away-from-zero;
-- all monetary bases here are nonnegative, so it is exactly half-up.
create function private.discount(p_base bigint,p_type text,p_value bigint) returns bigint language plpgsql immutable set search_path='' as $$
declare d bigint; begin
 if p_value<0 or (p_type='none' and p_value<>0) or p_type not in ('none','fixed','percentage') then raise exception 'INVALID_DISCOUNT'; end if;
 if p_type='percentage' and p_value>10000 then raise exception 'INVALID_DISCOUNT'; end if;
 d:=case p_type when 'none' then 0 when 'fixed' then p_value else round(p_base::numeric*p_value/10000)::bigint end;
 if d>p_base then raise exception 'DISCOUNT_EXCEEDS_SUBTOTAL'; end if;
 return d;
end $$;
create function private.write_version(p_org uuid,p_quote uuid,p_payload jsonb,p_existing uuid default null) returns uuid language plpgsql security definer set search_path='' as $$
declare v_id uuid:=coalesce(p_existing,gen_random_uuid()); l jsonb;t jsonb;sub bigint:=0;line_discounts bigint:=0;line_net bigint;gross bigint;ld bigint;gd bigint;net bigint;tax bigint:=0;ta bigint;pos integer:=0;vn integer;qty numeric;tv bigint; taxes jsonb; dtype text;dvalue bigint; begin
 if jsonb_typeof(p_payload->'lines')<>'array' or jsonb_array_length(p_payload->'lines') not between 1 and 100 then raise exception 'INVALID_LINES'; end if;
 taxes:=coalesce(p_payload->'taxes',p_payload->'tax_config','[]'::jsonb);
 if jsonb_typeof(taxes)<>'array' or jsonb_array_length(taxes)>5 then raise exception 'INVALID_TAXES'; end if;
 dtype:=coalesce(p_payload->>'discount_type','none');dvalue:=coalesce((p_payload->>'discount_value')::bigint,0);
 for l in select * from jsonb_array_elements(p_payload->'lines') loop
  qty:=(l->>'quantity')::numeric;
  if qty<=0 or qty>999999999.999 or qty<>round(qty,3) or length(coalesce(l->>'description','')) not between 1 and 300 or length(coalesce(l->>'unit','')) not between 1 and 30 or (l->>'unit_price_cents')::bigint not between 0 and 9000000000000 then raise exception 'INVALID_LINE'; end if;
  gross:=round(qty*(l->>'unit_price_cents')::numeric)::bigint;
  ld:=private.discount(gross,coalesce(l->>'discount_type','none'),coalesce((l->>'discount_value')::bigint,0));sub:=sub+gross;line_discounts:=line_discounts+ld;
 end loop;
 gd:=private.discount(sub-line_discounts,dtype,dvalue);net:=sub-line_discounts-gd;
 for t in select * from jsonb_array_elements(taxes) loop
  if length(coalesce(t->>'name','')) not between 1 and 100 or (t->>'rate_bps')::integer not between 0 and 10000 then raise exception 'INVALID_TAX'; end if;
  tax:=tax+round(net::numeric*(t->>'rate_bps')::integer/10000)::bigint;
 end loop;
 tv:=net+tax;
 if tv>9000000000000 or sub>9000000000000 or coalesce((p_payload->>'deposit_requested_cents')::bigint,0) not between 0 and tv then raise exception 'INVALID_TOTAL'; end if;
 if p_existing is null then
  select coalesce(max(version_number),0)+1 into vn from public.quote_versions where quote_id=p_quote;
  update public.quote_versions set is_current=false,status=case when status in ('draft','sent') then 'superseded' else status end where quote_id=p_quote and is_current;
  insert into public.quote_versions(id,organization_id,quote_id,version_number,valid_until,created_by) values(v_id,p_org,p_quote,vn,coalesce((p_payload->>'valid_until')::date,((now() at time zone (select timezone from public.organizations where id=p_org))::date+30)),auth.uid());
 else
  delete from public.quote_lines where quote_version_id=v_id;
  delete from public.tax_snapshots where quote_version_id=v_id;
 end if;
 update public.quote_versions set scope=coalesce(p_payload->>'scope',''),exclusions=coalesce(p_payload->>'exclusions',''),terms=coalesce(p_payload->>'terms',''),
 valid_until=coalesce((p_payload->>'valid_until')::date,((now() at time zone (select timezone from public.organizations where id=p_org))::date+30)),discount_type=dtype,discount_value=dvalue,tax_config=taxes,
 locale=coalesce(p_payload->>'locale','en-CA'),line_discount_cents=line_discounts,subtotal_cents=sub,discount_cents=gd,net_cents=net,tax_cents=tax,total_cents=tv,deposit_requested_cents=coalesce((p_payload->>'deposit_requested_cents')::bigint,0),
 discount_approved_by=null,discount_requested_by=case when gd>0 then auth.uid() else null end,row_version=row_version+1 where id=v_id;
 for l in select * from jsonb_array_elements(p_payload->'lines') loop
  pos:=pos+1;gross:=round((l->>'quantity')::numeric*(l->>'unit_price_cents')::numeric)::bigint;
  line_net:=gross-private.discount(gross,coalesce(l->>'discount_type','none'),coalesce((l->>'discount_value')::bigint,0));
  insert into public.quote_lines(organization_id,quote_version_id,description,quantity,unit,unit_price_cents,discount_type,discount_value,net_cents,position)
  values(p_org,v_id,l->>'description',(l->>'quantity')::numeric,l->>'unit',(l->>'unit_price_cents')::bigint,coalesce(l->>'discount_type','none'),coalesce((l->>'discount_value')::bigint,0),line_net,pos);
 end loop;
 for t in select * from jsonb_array_elements(taxes) loop
  insert into public.tax_snapshots(organization_id,quote_version_id,name,rate_bps,amount_cents) values(p_org,v_id,t->>'name',(t->>'rate_bps')::integer,round(net::numeric*(t->>'rate_bps')::integer/10000)::bigint);
 end loop;
 update public.quotes set current_version_id=v_id,row_version=row_version+1 where id=p_quote;
 return v_id;
end $$;

-- PostgreSQL grants EXECUTE to PUBLIC by default: explicitly close that default.
revoke all on all functions in schema private from public,anon,authenticated;
revoke all on all tables in schema private from public,anon,authenticated;
revoke all on function public.qf_command(jsonb),public.qf_rate_limit(text,text,integer,integer),public.qf_bootstrap_demo(),public.qf_reset_demo(),public.qf_public_business(text),public.qf_request_quote(text,jsonb),public.qf_dashboard(uuid),public.qf_cleanup_demo(),public.qf_complete_identity_cleanup(uuid),public.qf_configure_environment(boolean) from public,anon,authenticated;
grant execute on function private.tenant_live(uuid),private.staff_role(uuid),private.is_customer(uuid,uuid),private.is_opportunity_customer(uuid,uuid),private.can_opportunity(uuid,uuid),private.can_customer(uuid,uuid),private.can_quote(uuid,uuid),private.can_version(uuid,uuid),private.can_attachment(uuid,uuid),private.command(jsonb),private.bootstrap_demo(),private.reset_demo(uuid) to authenticated;
grant execute on function public.qf_command(jsonb),public.qf_bootstrap_demo(),public.qf_reset_demo(),public.qf_dashboard(uuid) to authenticated;
grant usage on schema private to service_role;
grant execute on function private.rate_limit(text,text,integer,integer),private.public_business(text),private.request_quote(text,jsonb),private.cleanup_demo(),private.complete_identity_cleanup(uuid),private.configure_environment(boolean) to service_role;
grant execute on function public.qf_rate_limit(text,text,integer,integer),public.qf_public_business(text),public.qf_request_quote(text,jsonb),public.qf_cleanup_demo(),public.qf_complete_identity_cleanup(uuid),public.qf_configure_environment(boolean) to service_role;
grant select on public.memberships,public.customer_memberships,public.demo_workspaces to service_role;
alter default privileges in schema private revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from public;








