-- Demo-only actors use independent Supabase anonymous identities and NORMAL RLS.
-- The BFF authenticates the original visitor before invoking this service-only
-- provisioning boundary. No role or tenant is taken from browser JWT metadata.
create table private.demo_actors (
 workspace_id uuid not null references public.demo_workspaces(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 actor_role text not null check(actor_role in ('owner_review','customer','coordinator','estimator')),
 created_at timestamptz not null default now(),
 primary key(workspace_id,actor_role),unique(user_id),unique(workspace_id,user_id)
);
alter table private.demo_actors enable row level security;
revoke all on private.demo_actors from public,anon,authenticated,service_role;
create table private.demo_actor_leases(
 workspace_id uuid not null references public.demo_workspaces(id) on delete cascade,
 actor_role text not null check(actor_role in ('owner_review','customer','coordinator','estimator')),
 lease_id uuid not null,expires_at timestamptz not null,
 primary key(workspace_id,actor_role)
);
alter table private.demo_actor_leases enable row level security;
revoke all on private.demo_actor_leases from public,anon,authenticated,service_role;

create function private.reserve_demo_actor(p_owner_user_id uuid,p_actor_role text) returns jsonb language plpgsql security definer set search_path='' as $$
declare workspace uuid;bound uuid;lease uuid;begin
 if not (select demo_enabled from private.runtime_settings where id) then raise exception 'DEMO_NOT_CONFIGURED';end if;
 if p_actor_role not in ('owner_review','customer','coordinator','estimator') then raise exception 'INVALID_DEMO_ACTOR';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_owner_user_id::text,0));
 select id into workspace from public.demo_workspaces where owner_user_id=p_owner_user_id and expires_at>now() for update;
 if workspace is null or not exists(select 1 from public.organizations o join public.memberships m on m.organization_id=o.id where o.demo_workspace_id=workspace and o.is_demo and m.user_id=p_owner_user_id and m.role='owner' and m.active) then raise exception using errcode='42501',message='DEMO_EXPIRED';end if;
 if not private.rate_limit('demo-actor-switch',p_owner_user_id::text,60,3600) then raise exception 'RATE_LIMITED';end if;
 select user_id into bound from private.demo_actors where workspace_id=workspace and actor_role=p_actor_role;
 if bound is not null then return jsonb_build_object('user_id',bound,'lease_id',null,'busy',false);end if;
 if exists(select 1 from private.demo_actor_leases where workspace_id=workspace and actor_role=p_actor_role and expires_at>now()) then return jsonb_build_object('user_id',null,'lease_id',null,'busy',true);end if;
 lease:=gen_random_uuid();
 insert into private.demo_actor_leases(workspace_id,actor_role,lease_id,expires_at) values(workspace,p_actor_role,lease,now()+interval '60 seconds')
 on conflict(workspace_id,actor_role) do update set lease_id=excluded.lease_id,expires_at=excluded.expires_at;
 return jsonb_build_object('user_id',null,'lease_id',lease,'busy',false);
end $$;
create function public.qf_reserve_demo_actor(p_owner_user_id uuid,p_actor_role text) returns jsonb language sql security invoker set search_path='' as $$select private.reserve_demo_actor(p_owner_user_id,p_actor_role)$$;

create or replace function private.tenant_live(p_org uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.organizations o left join public.demo_workspaces d on d.id=o.demo_workspace_id
 where o.id=p_org and (not o.is_demo or (d.expires_at>now() and
 (d.owner_user_id=auth.uid() or exists(select 1 from private.demo_actors a where a.workspace_id=d.id and a.user_id=auth.uid())))))
$$;

create function private.provision_demo_actor(p_owner_user_id uuid,p_actor_user_id uuid,p_actor_role text,p_lease_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare workspace uuid;org uuid;customer uuid;old_actor uuid;membership uuid;begin
 if not (select demo_enabled from private.runtime_settings where id) then raise exception 'DEMO_NOT_CONFIGURED';end if;
 if p_actor_role not in ('owner_review','customer','coordinator','estimator') or p_owner_user_id=p_actor_user_id then raise exception 'INVALID_DEMO_ACTOR';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_owner_user_id::text,0));
 select id into workspace from public.demo_workspaces where owner_user_id=p_owner_user_id and expires_at>now() for update;
 if workspace is null then raise exception using errcode='42501',message='DEMO_EXPIRED';end if;
 select o.id into org from public.organizations o join public.memberships m on m.organization_id=o.id
 where o.demo_workspace_id=workspace and o.is_demo and m.user_id=p_owner_user_id and m.role='owner' and m.active order by o.created_at limit 1;
 if org is null then raise exception using errcode='42501',message='FORBIDDEN';end if;
 -- Queue checks and role binding share this identity lock with the janitor.
 perform pg_advisory_xact_lock(hashtextextended(p_actor_user_id::text,0));
 if not exists(select 1 from auth.users u where u.id=p_actor_user_id and coalesce((to_jsonb(u)->>'is_anonymous')::boolean,false)) then raise exception 'ANONYMOUS_DEMO_ACTOR_REQUIRED';end if;
 if exists(select 1 from private.demo_identity_cleanup where user_id=p_actor_user_id) then raise exception using errcode='42501',message='DEMO_ACTOR_EXPIRED';end if;
 if exists(select 1 from public.demo_workspaces where owner_user_id=p_actor_user_id) or
 exists(select 1 from private.demo_actors where user_id=p_actor_user_id and workspace_id<>workspace) or
 exists(select 1 from public.memberships m join public.organizations o on o.id=m.organization_id where m.user_id=p_actor_user_id and (not o.is_demo or o.demo_workspace_id is distinct from workspace)) or
 exists(select 1 from public.customer_memberships m join public.organizations o on o.id=m.organization_id where m.user_id=p_actor_user_id and (not o.is_demo or o.demo_workspace_id is distinct from workspace)) then raise exception using errcode='42501',message='DEMO_ACTOR_ALREADY_BOUND';end if;
 if exists(select 1 from private.demo_actors where user_id=p_actor_user_id and actor_role<>p_actor_role) then raise exception using errcode='42501',message='DEMO_ACTOR_ROLE_IMMUTABLE';end if;
 select user_id into old_actor from private.demo_actors where workspace_id=workspace and actor_role=p_actor_role;
 if old_actor is not null and old_actor<>p_actor_user_id then
  raise exception 'CONFLICT_DEMO_ACTOR_ALREADY_BOUND';
 end if;
 if old_actor=p_actor_user_id then
  select customer_id into customer from public.customer_memberships where organization_id=org and user_id=p_actor_user_id order by created_at limit 1;
  return jsonb_build_object('organization_id',org,'workspace_id',workspace,'actor_user_id',p_actor_user_id,'actor_role',p_actor_role,'customer_id',customer,'expires_at',(select expires_at from public.demo_workspaces where id=workspace),'idempotent',true);
 end if;
 if old_actor is null and not exists(select 1 from private.demo_actor_leases where workspace_id=workspace and actor_role=p_actor_role and lease_id=p_lease_id and expires_at>now()) then raise exception 'CONFLICT_DEMO_ACTOR_LEASE_EXPIRED';end if;
 insert into private.demo_actors(workspace_id,user_id,actor_role) values(workspace,p_actor_user_id,p_actor_role) on conflict(workspace_id,actor_role) do nothing;
 if p_actor_role='customer' then
  select id into customer from public.customers where organization_id=org order by number,id limit 1;
  if customer is null then raise exception 'DEMO_CUSTOMER_MISSING';end if;
  insert into public.customer_memberships(organization_id,customer_id,user_id) values(org,customer,p_actor_user_id)
   on conflict(organization_id,customer_id,user_id) do update set active=true;
 else
  insert into public.memberships(organization_id,user_id,role,display_name)
  values(org,p_actor_user_id,case when p_actor_role='owner_review' then 'owner' else p_actor_role end,
   case p_actor_role when 'owner_review' then 'Morgan Demo Reviewer' when 'coordinator' then 'Riley Demo Coordinator' else 'Sam Demo Estimator' end)
  on conflict(organization_id,user_id) do update set active=true returning id into membership;
  if p_actor_role='estimator' then
   update public.opportunities set assignee_id=membership,row_version=row_version+1
   where id=(select id from public.opportunities where organization_id=org order by number limit 1);
  end if;
 end if;
 delete from private.demo_actor_leases where workspace_id=workspace and actor_role=p_actor_role;
 return jsonb_build_object('organization_id',org,'workspace_id',workspace,'actor_user_id',p_actor_user_id,'actor_role',p_actor_role,'customer_id',customer,
  'expires_at',(select expires_at from public.demo_workspaces where id=workspace));
end $$;
create function public.qf_provision_demo_actor(p_owner_user_id uuid,p_actor_user_id uuid,p_actor_role text,p_lease_id uuid) returns jsonb language sql security invoker set search_path='' as $$
 select private.provision_demo_actor(p_owner_user_id,p_actor_user_id,p_actor_role,p_lease_id)
$$;

create function private.bootstrap_visitor_demo() returns jsonb language plpgsql security definer set search_path='' as $$begin
 if auth.uid() is null then raise exception using errcode='42501',message='AUTH_REQUIRED';end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 if exists(select 1 from private.demo_identity_cleanup where user_id=auth.uid()) or exists(select 1 from public.demo_workspaces where owner_user_id=auth.uid() and expires_at<=now()) then raise exception using errcode='42501',message='DEMO_IDENTITY_EXPIRED';end if;
 if exists(select 1 from private.demo_actors where user_id=auth.uid()) then raise exception using errcode='42501',message='DEMO_ACTOR_CANNOT_CREATE_WORKSPACE';end if;
 return private.bootstrap_demo();
end $$;
create or replace function public.qf_bootstrap_demo() returns jsonb language sql security invoker set search_path='' as $$select private.bootstrap_visitor_demo()$$;
revoke execute on function private.bootstrap_demo() from authenticated;

create or replace function private.reset_demo(p_expected_org uuid default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare workspace uuid;mapped record;begin
 if auth.uid() is null then raise exception using errcode='42501',message='AUTH_REQUIRED';end if;
 if not (select demo_enabled from private.runtime_settings where id) then raise exception 'DEMO_NOT_CONFIGURED';end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text,0));
 if not private.rate_limit('demo-reset',auth.uid()::text,5,3600) then raise exception 'RATE_LIMITED';end if;
 select id into workspace from public.demo_workspaces where owner_user_id=auth.uid() and expires_at>now() for update;
 if workspace is null then raise exception using errcode='42501',message='DEMO_EXPIRED';end if;
 if p_expected_org is not null and not exists(select 1 from public.organizations where id=p_expected_org and demo_workspace_id=workspace) then return private.bootstrap_demo();end if;
 for mapped in select user_id from private.demo_actors where workspace_id=workspace order by user_id loop
  perform pg_advisory_xact_lock(hashtextextended(mapped.user_id::text,0));
 end loop;
 insert into private.demo_identity_cleanup(user_id) select user_id from private.demo_actors where workspace_id=workspace on conflict(user_id) do nothing;
 delete from public.demo_workspaces where id=workspace;
 -- Original visitor stays signed in; only old actor identities are queued.
 return private.bootstrap_demo();
end $$;

create or replace function private.cleanup_demo() returns jsonb language plpgsql security definer set search_path='' as $$
declare n integer:=0;removed integer;expired record;mapped record;begin
 if not (select demo_enabled from private.runtime_settings where id) then return jsonb_build_object('deleted',0,'workspaces_deleted',0,'pending_user_ids','[]'::jsonb);end if;
 for expired in select id,owner_user_id from public.demo_workspaces where expires_at<=now() order by expires_at,id limit 100 loop
  perform pg_advisory_xact_lock(hashtextextended(expired.owner_user_id::text,0));
  if not exists(select 1 from public.demo_workspaces where id=expired.id and expires_at<=now()) then continue;end if;
  for mapped in select user_id from private.demo_actors where workspace_id=expired.id order by user_id loop
   perform pg_advisory_xact_lock(hashtextextended(mapped.user_id::text,0));
  end loop;
  insert into private.demo_identity_cleanup(user_id)
   select expired.owner_user_id union select a.user_id from private.demo_actors a where a.workspace_id=expired.id
   on conflict(user_id) do nothing;
  delete from public.demo_workspaces where id=expired.id and expires_at<=now();get diagnostics removed=row_count;n:=n+removed;
 end loop;
 delete from private.rate_limits where bucket<now()-interval '2 days';
 return jsonb_build_object('deleted',n,'workspaces_deleted',n,'pending_user_ids',(select coalesce(jsonb_agg(user_id),'[]'::jsonb) from (select user_id from private.demo_identity_cleanup order by queued_at limit 100) p));
end $$;
create index demo_identity_cleanup_queued_at on private.demo_identity_cleanup(queued_at);
create index rate_limits_bucket on private.rate_limits(bucket);

-- Actors see only their own live workspace metadata for the BFF TTL check.
create function private.is_demo_workspace_actor(p_workspace uuid) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from private.demo_actors where workspace_id=p_workspace and user_id=auth.uid())
$$;
drop policy own_workspace on public.demo_workspaces;
create policy own_workspace on public.demo_workspaces for select to authenticated using(expires_at>now() and
 (owner_user_id=(select auth.uid()) or private.is_demo_workspace_actor(id)));

revoke all on function private.reserve_demo_actor(uuid,text),public.qf_reserve_demo_actor(uuid,text),private.provision_demo_actor(uuid,uuid,text,uuid),private.bootstrap_visitor_demo(),private.is_demo_workspace_actor(uuid),public.qf_provision_demo_actor(uuid,uuid,text,uuid) from public,anon,authenticated;
grant execute on function private.reserve_demo_actor(uuid,text),public.qf_reserve_demo_actor(uuid,text),private.provision_demo_actor(uuid,uuid,text,uuid),public.qf_provision_demo_actor(uuid,uuid,text,uuid) to service_role;
grant execute on function private.bootstrap_visitor_demo(),private.is_demo_workspace_actor(uuid) to authenticated;
