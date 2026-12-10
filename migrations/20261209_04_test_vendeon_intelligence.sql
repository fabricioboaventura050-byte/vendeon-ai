-- Prepare only: do not apply until the test database has a verified restorable backup.
-- Tenant data is separated by organization_id and every policy derives access from auth.uid().
begin;
alter table public.products add column if not exists stock_quantity integer;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'products_stock_quantity_nonnegative' and conrelid = 'public.products'::regclass) then
    alter table public.products add constraint products_stock_quantity_nonnegative check (stock_quantity is null or stock_quantity >= 0);
  end if;
end $$;
create table if not exists public.intelligence_agents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  slug text not null,
  name text not null check (length(btrim(name)) between 1 and 60),
  agent_type text not null default 'custom' check (agent_type in ('official','custom')),
  specialty text not null default '',
  objective text not null default '',
  personality text not null default '',
  instructions text not null default '' check (length(instructions) <= 6000),
  voice_tone text not null default 'profissional',
  greeting text not null default 'Olá! Como posso ajudar você hoje?',
  handoff_message text not null default 'Vou encaminhar você para uma pessoa da equipe.',
  handoff_rules text not null default 'Encaminhe dúvidas sem confirmação na base de conhecimento.',
  business_hours jsonb not null default '{"timezone":"America/Sao_Paulo","days":[1,2,3,4,5],"start":"09:00","end":"18:00"}'::jsonb,
  behavior_rules jsonb not null default '[]'::jsonb,
  execution_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, slug),
  unique (organization_id, id)
);
create index if not exists intelligence_agents_org_updated_idx on public.intelligence_agents(organization_id, updated_at desc);

create table if not exists public.intelligence_knowledge_entries (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  entry_type text not null check (entry_type in ('company','faq','policy','document','service')),
  title text not null check (length(btrim(title)) between 1 and 200),
  content text not null check (length(btrim(content)) between 1 and 50000),
  source_name text,
  consent_basis text not null default 'authorized_business_information',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id)
);
create index if not exists intelligence_knowledge_org_type_idx on public.intelligence_knowledge_entries(organization_id, entry_type, updated_at desc);

create table if not exists public.intelligence_usage_limits (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  plan_code text not null default 'Inicial' check (plan_code in ('Inicial','Profissional','Empresarial','custom')),
  monthly_token_limit bigint not null default 10000 check (monthly_token_limit between 1 and 100000000),
  alert_threshold_percent integer not null default 80 check (alert_threshold_percent between 1 and 100),
  updated_at timestamptz not null default now()
);

create table if not exists public.intelligence_usage_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  agent_id uuid,
  actor_id uuid references auth.users(id) on delete set null,
  mode text not null default 'simulation' check (mode in ('simulation','provider')),
  provider text not null default 'mock',
  model text not null default 'mock-v1',
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  estimated_cost_usd numeric(12,8) not null default 0 check (estimated_cost_usd >= 0),
  blocked boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists intelligence_usage_org_created_idx on public.intelligence_usage_events(organization_id, created_at desc);

-- Provider reservations are internal ledger rows. They are never directly exposed to clients.
create table if not exists public.intelligence_provider_reservations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  idempotency_key uuid not null,
  agent_id uuid not null,
  actor_id uuid not null references auth.users(id) on delete restrict,
  provider text not null default 'openai' check (provider = 'openai'),
  model text not null check (length(model) between 2 and 100),
  reserved_input_tokens integer not null check (reserved_input_tokens between 1 and 100000),
  reserved_output_tokens integer not null check (reserved_output_tokens between 1 and 2048),
  actual_input_tokens integer check (actual_input_tokens between 0 and 10000000),
  actual_output_tokens integer check (actual_output_tokens between 0 and 10000000),
  status text not null default 'reserved' check (status in ('reserved','completed','provider_error','timeout','invalid_response','unverified_response','reconciled')),
  reconciliation_required boolean not null default false,
  created_at timestamptz not null default now(),
  finalized_at timestamptz,
  unique (organization_id, idempotency_key),
  unique (organization_id, id),
  foreign key (organization_id, agent_id) references public.intelligence_agents(organization_id, id) on delete cascade
);
create index if not exists intelligence_provider_reservations_open_idx
  on public.intelligence_provider_reservations(organization_id, created_at)
  where status = 'reserved';
create index if not exists intelligence_provider_reservations_reconcile_idx
  on public.intelligence_provider_reservations(organization_id, created_at)
  where reconciliation_required = true;
alter table public.intelligence_usage_events add column if not exists provider_reservation_id uuid;
do $$ begin
  if not exists (select 1 from pg_constraint where conname='intelligence_usage_provider_reservation_fk' and conrelid='public.intelligence_usage_events'::regclass) then
    alter table public.intelligence_usage_events add constraint intelligence_usage_provider_reservation_fk
      foreign key (organization_id, provider_reservation_id)
      references public.intelligence_provider_reservations(organization_id, id);
  end if;
  if not exists (select 1 from pg_constraint where conname='intelligence_usage_provider_reservation_unique' and conrelid='public.intelligence_usage_events'::regclass) then
    alter table public.intelligence_usage_events add constraint intelligence_usage_provider_reservation_unique unique (provider_reservation_id);
  end if;
end $$;

create table if not exists public.intelligence_audit_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (length(btrim(action)) between 1 and 100),
  resource_type text not null,
  resource_id uuid,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists intelligence_audit_org_created_idx on public.intelligence_audit_events(organization_id, created_at desc);

alter table public.intelligence_agents enable row level security;
alter table public.intelligence_knowledge_entries enable row level security;
alter table public.intelligence_usage_limits enable row level security;
alter table public.intelligence_usage_events enable row level security;
alter table public.intelligence_provider_reservations enable row level security;
alter table public.intelligence_audit_events enable row level security;

drop policy if exists intelligence_agents_member_read on public.intelligence_agents;
create policy intelligence_agents_member_read on public.intelligence_agents for select to authenticated
using (vendeon_private.user_has_org_role(organization_id, array['owner','admin','agent','analyst']));
drop policy if exists intelligence_agents_manager_insert on public.intelligence_agents;
create policy intelligence_agents_manager_insert on public.intelligence_agents for insert to authenticated
with check (vendeon_private.user_has_org_role(organization_id, array['owner','admin']) and execution_enabled = false);
drop policy if exists intelligence_agents_manager_update on public.intelligence_agents;
create policy intelligence_agents_manager_update on public.intelligence_agents for update to authenticated
using (vendeon_private.user_has_org_role(organization_id, array['owner','admin']))
with check (vendeon_private.user_has_org_role(organization_id, array['owner','admin']) and execution_enabled = false);
drop policy if exists intelligence_agents_manager_delete on public.intelligence_agents;
create policy intelligence_agents_manager_delete on public.intelligence_agents for delete to authenticated
using (vendeon_private.user_has_org_role(organization_id, array['owner','admin']));

drop policy if exists intelligence_knowledge_member_read on public.intelligence_knowledge_entries;
create policy intelligence_knowledge_member_read on public.intelligence_knowledge_entries for select to authenticated
using (vendeon_private.user_has_org_role(organization_id, array['owner','admin','agent','analyst']));
drop policy if exists intelligence_knowledge_manager_insert on public.intelligence_knowledge_entries;
create policy intelligence_knowledge_manager_insert on public.intelligence_knowledge_entries for insert to authenticated
with check (vendeon_private.user_has_org_role(organization_id, array['owner','admin']) and (created_by is null or created_by = (select auth.uid())));
drop policy if exists intelligence_knowledge_manager_update on public.intelligence_knowledge_entries;
create policy intelligence_knowledge_manager_update on public.intelligence_knowledge_entries for update to authenticated
using (vendeon_private.user_has_org_role(organization_id, array['owner','admin']))
with check (vendeon_private.user_has_org_role(organization_id, array['owner','admin']));
drop policy if exists intelligence_knowledge_manager_delete on public.intelligence_knowledge_entries;
create policy intelligence_knowledge_manager_delete on public.intelligence_knowledge_entries for delete to authenticated
using (vendeon_private.user_has_org_role(organization_id, array['owner','admin']));

drop policy if exists intelligence_limits_member_read on public.intelligence_usage_limits;
create policy intelligence_limits_member_read on public.intelligence_usage_limits for select to authenticated
using (vendeon_private.user_has_org_role(organization_id, array['owner','admin','agent','analyst']));
drop policy if exists intelligence_limits_manager_insert on public.intelligence_usage_limits;
create policy intelligence_limits_manager_insert on public.intelligence_usage_limits for insert to authenticated
with check (vendeon_private.user_has_org_role(organization_id, array['owner','admin']));
drop policy if exists intelligence_limits_manager_update on public.intelligence_usage_limits;
create policy intelligence_limits_manager_update on public.intelligence_usage_limits for update to authenticated
using (vendeon_private.user_has_org_role(organization_id, array['owner','admin']))
with check (vendeon_private.user_has_org_role(organization_id, array['owner','admin']));

drop policy if exists intelligence_usage_member_read on public.intelligence_usage_events;
create policy intelligence_usage_member_read on public.intelligence_usage_events for select to authenticated
using (vendeon_private.user_has_org_role(organization_id, array['owner','admin','agent','analyst']));
drop policy if exists intelligence_usage_member_insert on public.intelligence_usage_events;
drop policy if exists intelligence_audit_member_read on public.intelligence_audit_events;
create policy intelligence_audit_member_read on public.intelligence_audit_events for select to authenticated
using (vendeon_private.user_has_org_role(organization_id, array['owner','admin','analyst']));
drop policy if exists intelligence_audit_member_insert on public.intelligence_audit_events;

grant select, insert, update, delete on public.intelligence_agents, public.intelligence_knowledge_entries, public.intelligence_usage_limits to authenticated;
grant select on public.intelligence_usage_events to authenticated;
grant select on public.intelligence_audit_events to authenticated;
revoke insert, update, delete on public.intelligence_audit_events from authenticated;

create or replace function public.record_intelligence_audit_event(
  p_organization_id uuid, p_actor_id uuid, p_action text, p_resource_type text, p_resource_id uuid default null, p_metadata jsonb default '{}'::jsonb
) returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid; v_manager_action boolean;
begin
  if p_actor_id is distinct from (select auth.uid()) or (select auth.uid()) is null then raise exception 'Unauthorized'; end if;
  if p_action is null or p_resource_type is null then raise exception 'Invalid audit event'; end if;
  v_manager_action := p_action = any(array['agent.created','agent.updated','agent.deleted','knowledge.created','knowledge.document_imported','knowledge.deleted','usage.limit_updated','usage.provider_reconciled']);
  if p_action not in ('agent.created','agent.updated','agent.deleted','agent.simulated','knowledge.created','knowledge.document_imported','knowledge.deleted','usage.limit_updated','usage.provider_reconciled') then raise exception 'Invalid audit action'; end if;
  if (p_action like 'agent.%' and p_resource_type is distinct from 'agent')
     or (p_action like 'knowledge.%' and p_resource_type is distinct from 'knowledge')
     or (p_action = 'usage.limit_updated' and p_resource_type is distinct from 'usage_limit')
     or (p_action = 'usage.provider_reconciled' and p_resource_type is distinct from 'usage_reservation') then raise exception 'Invalid audit resource'; end if;
  if p_metadata is null or pg_catalog.length(p_metadata::text) > 8000 then raise exception 'Invalid audit metadata'; end if;
  if v_manager_action then
    if not vendeon_private.user_has_org_role(p_organization_id,array['owner','admin']) then raise exception 'Forbidden'; end if;
  elsif not vendeon_private.user_has_org_role(p_organization_id,array['owner','admin','agent','analyst']) then raise exception 'Forbidden';
  end if;
  insert into public.intelligence_audit_events(organization_id,actor_id,action,resource_type,resource_id,metadata)
  values(p_organization_id,p_actor_id,p_action,p_resource_type,p_resource_id,coalesce(p_metadata,'{}'::jsonb)) returning id into v_id;
  return v_id;
end $$;
revoke all on function public.record_intelligence_audit_event(uuid,uuid,text,text,uuid,jsonb) from public,anon;
grant execute on function public.record_intelligence_audit_event(uuid,uuid,text,text,uuid,jsonb) to authenticated;

create or replace function public.record_intelligence_simulation(
  p_organization_id uuid, p_agent_id uuid, p_actor_id uuid, p_input_tokens integer, p_output_tokens integer
) returns table(allowed boolean, used_tokens bigint, limit_tokens bigint)
language plpgsql security definer set search_path = ''
as $$
declare v_used bigint; v_limit bigint; v_plan text := 'Inicial'; v_plan_limit bigint := 10000;
begin
  if p_actor_id is distinct from (select auth.uid()) or (select auth.uid()) is null then raise exception 'Unauthorized'; end if;
  if not vendeon_private.user_has_org_role(p_organization_id,array['owner','admin','agent','analyst']) then raise exception 'Forbidden'; end if;
  if p_input_tokens is null or p_output_tokens is null or p_input_tokens < 1 or p_input_tokens > 100000 or p_output_tokens < 1 or p_output_tokens > 100000 then raise exception 'Invalid token estimate'; end if;
  if not exists (select 1 from public.intelligence_agents a where a.organization_id=p_organization_id and a.id=p_agent_id) then raise exception 'Invalid agent'; end if;
  perform 1 from public.organizations o where o.id=p_organization_id for update;
  select s.plan into v_plan from public.simulated_subscriptions s where s.organization_id=p_organization_id and s.status='simulated';
  v_plan := coalesce(v_plan,'Inicial');
  v_plan_limit := case v_plan when 'Profissional' then 50000 when 'Empresarial' then 200000 else 10000 end;
  insert into public.intelligence_usage_limits(organization_id,plan_code,monthly_token_limit)
  values(p_organization_id,v_plan,v_plan_limit)
  on conflict (organization_id) do update set plan_code=excluded.plan_code,monthly_token_limit=excluded.monthly_token_limit,updated_at=now()
  where public.intelligence_usage_limits.plan_code <> 'custom';
  select l.monthly_token_limit into v_limit from public.intelligence_usage_limits l where l.organization_id=p_organization_id;
  select coalesce(sum(e.input_tokens+e.output_tokens),0) into v_used
  from public.intelligence_usage_events e where e.organization_id=p_organization_id and e.created_at >= date_trunc('month',now());
  if v_used + p_input_tokens + p_output_tokens > v_limit then
    insert into public.intelligence_usage_events(organization_id,agent_id,actor_id,mode,provider,model,blocked)
    values(p_organization_id,p_agent_id,p_actor_id,'simulation','mock','mock-v1',true);
    return query select false,v_used,v_limit; return;
  end if;
  insert into public.intelligence_usage_events(organization_id,agent_id,actor_id,mode,provider,model,input_tokens,output_tokens,estimated_cost_usd)
  values(p_organization_id,p_agent_id,p_actor_id,'simulation','mock','mock-v1',p_input_tokens,p_output_tokens,
    ((p_input_tokens::numeric*0.15)+(p_output_tokens::numeric*0.6))/1000000);
  return query select true,v_used+p_input_tokens+p_output_tokens,v_limit;
end $$;
revoke all on function public.record_intelligence_simulation(uuid,uuid,uuid,integer,integer) from public,anon;
grant execute on function public.record_intelligence_simulation(uuid,uuid,uuid,integer,integer) to authenticated;

-- Serialize provider reservations on the organization row to prevent concurrent quota overbooking.
create or replace function public.reserve_intelligence_provider_usage(
  p_organization_id uuid, p_agent_id uuid, p_actor_id uuid, p_idempotency_key uuid,
  p_model text, p_input_tokens integer, p_output_tokens integer
) returns table(allowed boolean, reservation_id uuid, used_tokens bigint, limit_tokens bigint, replayed boolean, reason text)
language plpgsql security definer set search_path = '' as $$
declare
  v_locked uuid;
  v_limit bigint;
  v_used bigint;
  v_plan text := 'Inicial';
  v_plan_limit bigint := 10000;
  v_existing_id uuid;
  v_existing_status text;
  v_id uuid;
begin
  if p_actor_id is distinct from (select auth.uid()) or (select auth.uid()) is null then raise exception 'Unauthorized'; end if;
  if not vendeon_private.user_has_org_role(p_organization_id,array['owner','admin','agent']) then raise exception 'Forbidden'; end if;
  if p_idempotency_key is null or p_model is null or length(p_model) not between 2 and 100
     or p_input_tokens is null or p_input_tokens not between 1 and 100000
     or p_output_tokens is null or p_output_tokens not between 1 and 2048 then raise exception 'Invalid provider reservation'; end if;
  if not exists (select 1 from public.intelligence_agents a where a.organization_id=p_organization_id and a.id=p_agent_id and a.execution_enabled=true) then raise exception 'Agent execution is disabled or invalid'; end if;
  select o.id into v_locked from public.organizations o where o.id=p_organization_id for update;
  if v_locked is null then raise exception 'Organization not found'; end if;

  select s.plan into v_plan from public.simulated_subscriptions s where s.organization_id=p_organization_id and s.status='simulated';
  v_plan := coalesce(v_plan,'Inicial');
  v_plan_limit := case v_plan when 'Profissional' then 50000 when 'Empresarial' then 200000 else 10000 end;
  insert into public.intelligence_usage_limits(organization_id,plan_code,monthly_token_limit)
  values(p_organization_id,v_plan,v_plan_limit)
  on conflict (organization_id) do update set plan_code=excluded.plan_code,monthly_token_limit=excluded.monthly_token_limit,updated_at=now()
  where public.intelligence_usage_limits.plan_code <> 'custom';
  select l.monthly_token_limit into v_limit from public.intelligence_usage_limits l where l.organization_id=p_organization_id;

  select r.id,r.status into v_existing_id,v_existing_status
  from public.intelligence_provider_reservations r
  where r.organization_id=p_organization_id and r.idempotency_key=p_idempotency_key;
  if v_existing_id is not null then
    select coalesce(sum(e.input_tokens+e.output_tokens),0) into v_used from public.intelligence_usage_events e
    where e.organization_id=p_organization_id and e.created_at >= date_trunc('month',now());
    return query select false,v_existing_id,v_used,v_limit,true,'idempotency_replay'; return;
  end if;

  select coalesce(sum(e.input_tokens+e.output_tokens),0) into v_used from public.intelligence_usage_events e
  where e.organization_id=p_organization_id and e.created_at >= date_trunc('month',now());
  v_used := v_used + coalesce((select sum(r.reserved_input_tokens+r.reserved_output_tokens)
    from public.intelligence_provider_reservations r where r.organization_id=p_organization_id and r.status='reserved'),0);
  if v_used + p_input_tokens + p_output_tokens > v_limit then
    return query select false,null::uuid,v_used,v_limit,false,'quota_exceeded'; return;
  end if;
  insert into public.intelligence_provider_reservations(organization_id,idempotency_key,agent_id,actor_id,model,reserved_input_tokens,reserved_output_tokens)
    values(p_organization_id,p_idempotency_key,p_agent_id,p_actor_id,p_model,p_input_tokens,p_output_tokens) returning id into v_id;
  return query select true,v_id,v_used+p_input_tokens+p_output_tokens,v_limit,false,'reserved';
end $$;
revoke all on function public.reserve_intelligence_provider_usage(uuid,uuid,uuid,uuid,text,integer,integer) from public,anon;
grant execute on function public.reserve_intelligence_provider_usage(uuid,uuid,uuid,uuid,text,integer,integer) to authenticated;

-- Finalization is idempotent. Unknown provider usage is conservatively booked at the reservation bound.
create or replace function public.finalize_intelligence_provider_usage(
  p_organization_id uuid, p_reservation_id uuid, p_actor_id uuid, p_status text,
  p_input_tokens integer default null, p_output_tokens integer default null
) returns table(status text, input_tokens integer, output_tokens integer, reconciliation_required boolean, replayed boolean)
language plpgsql security definer set search_path = '' as $$
declare
  v_res public.intelligence_provider_reservations%rowtype;
  v_input integer;
  v_output integer;
  v_reconcile boolean;
  v_cost numeric(12,8);
begin
  if p_actor_id is distinct from (select auth.uid()) or (select auth.uid()) is null then raise exception 'Unauthorized'; end if;
  if not vendeon_private.user_has_org_role(p_organization_id,array['owner','admin','agent']) then raise exception 'Forbidden'; end if;
  if p_status is null or p_status not in ('completed','provider_error','timeout','invalid_response','unverified_response') then raise exception 'Invalid provider finalization status'; end if;
  select r.* into v_res from public.intelligence_provider_reservations r
    where r.organization_id=p_organization_id and r.id=p_reservation_id for update;
  if not found then raise exception 'Provider reservation not found'; end if;
  if v_res.actor_id <> p_actor_id then raise exception 'Reservation actor mismatch'; end if;
  if v_res.status <> 'reserved' then
    return query select v_res.status,v_res.actual_input_tokens,v_res.actual_output_tokens,v_res.reconciliation_required,true; return;
  end if;
  if (p_input_tokens is null) <> (p_output_tokens is null) then raise exception 'Provider usage must be complete or omitted'; end if;
  if p_status='completed' and (p_input_tokens is null or p_output_tokens is null) then raise exception 'Completed response requires provider usage'; end if;
  if p_input_tokens is not null and (p_input_tokens not between 0 and 10000000 or p_output_tokens not between 0 and 10000000) then raise exception 'Invalid actual token usage'; end if;
  if p_status='completed' and p_output_tokens < 1 then raise exception 'Completed response requires output tokens'; end if;
  if p_status='completed' and p_output_tokens > v_res.reserved_output_tokens then raise exception 'Provider output exceeded reserved maximum'; end if;
  v_reconcile := p_input_tokens is null;
  v_input := coalesce(p_input_tokens,v_res.reserved_input_tokens);
  v_output := coalesce(p_output_tokens,v_res.reserved_output_tokens);
  v_cost := ((v_input::numeric*0.15)+(v_output::numeric*0.6))/1000000;
  insert into public.intelligence_usage_events(organization_id,agent_id,actor_id,mode,provider,model,input_tokens,output_tokens,estimated_cost_usd,provider_reservation_id)
  values(p_organization_id,v_res.agent_id,p_actor_id,'provider',v_res.provider,v_res.model,v_input,v_output,v_cost,p_reservation_id);
  update public.intelligence_provider_reservations r set status=p_status,actual_input_tokens=v_input,actual_output_tokens=v_output,
    reconciliation_required=v_reconcile,finalized_at=now() where r.organization_id=p_organization_id and r.id=p_reservation_id;
  return query select p_status,v_input,v_output,v_reconcile,false;
end $$;
revoke all on function public.finalize_intelligence_provider_usage(uuid,uuid,uuid,text,integer,integer) from public,anon;
grant execute on function public.finalize_intelligence_provider_usage(uuid,uuid,uuid,text,integer,integer) to authenticated;

-- Managers can reconcile a failed/uncertain provider call after authoritative billing usage arrives.
create or replace function public.reconcile_intelligence_provider_usage(
  p_organization_id uuid, p_reservation_id uuid, p_actor_id uuid, p_input_tokens integer, p_output_tokens integer
) returns table(status text, input_tokens integer, output_tokens integer, replayed boolean)
language plpgsql security definer set search_path = '' as $$
declare
  v_res public.intelligence_provider_reservations%rowtype;
  v_cost numeric(12,8);
begin
  if p_actor_id is distinct from (select auth.uid()) or (select auth.uid()) is null then raise exception 'Unauthorized'; end if;
  if not vendeon_private.user_has_org_role(p_organization_id,array['owner','admin']) then raise exception 'Forbidden'; end if;
  if p_input_tokens is null or p_output_tokens is null or p_input_tokens not between 0 and 10000000 or p_output_tokens not between 0 and 10000000 then raise exception 'Invalid reconciled usage'; end if;
  select r.* into v_res from public.intelligence_provider_reservations r
    where r.organization_id=p_organization_id and r.id=p_reservation_id for update;
  if not found then raise exception 'Provider reservation not found'; end if;
  if v_res.status='reconciled' then
    if v_res.actual_input_tokens<>p_input_tokens or v_res.actual_output_tokens<>p_output_tokens then raise exception 'Reconciliation already finalized'; end if;
    return query select v_res.status,v_res.actual_input_tokens,v_res.actual_output_tokens,true; return;
  end if;
  if v_res.status='reserved' and v_res.created_at > now()-interval '15 minutes' then raise exception 'Open reservation is not eligible for reconciliation yet'; end if;
  if v_res.status <> 'reserved' and not v_res.reconciliation_required then raise exception 'Reservation does not require reconciliation'; end if;
  v_cost := ((p_input_tokens::numeric*0.15)+(p_output_tokens::numeric*0.6))/1000000;
  if v_res.status='reserved' then
    insert into public.intelligence_usage_events(organization_id,agent_id,actor_id,mode,provider,model,input_tokens,output_tokens,estimated_cost_usd,provider_reservation_id)
      values(p_organization_id,v_res.agent_id,p_actor_id,'provider',v_res.provider,v_res.model,p_input_tokens,p_output_tokens,v_cost,p_reservation_id);
  else
    update public.intelligence_usage_events e set input_tokens=p_input_tokens,output_tokens=p_output_tokens,estimated_cost_usd=v_cost
      where e.organization_id=p_organization_id and e.provider_reservation_id=p_reservation_id;
    if not found then raise exception 'Provider usage ledger event not found'; end if;
  end if;
  update public.intelligence_provider_reservations r set status='reconciled',actual_input_tokens=p_input_tokens,actual_output_tokens=p_output_tokens,
    reconciliation_required=false,finalized_at=now() where r.organization_id=p_organization_id and r.id=p_reservation_id;
  perform public.record_intelligence_audit_event(p_organization_id,p_actor_id,'usage.provider_reconciled','usage_reservation',p_reservation_id,
    pg_catalog.jsonb_build_object('inputTokens',p_input_tokens,'outputTokens',p_output_tokens));
  return query select 'reconciled'::text,p_input_tokens,p_output_tokens,false;
end $$;
revoke all on function public.reconcile_intelligence_provider_usage(uuid,uuid,uuid,integer,integer) from public,anon;
grant execute on function public.reconcile_intelligence_provider_usage(uuid,uuid,uuid,integer,integer) to authenticated;
commit;
