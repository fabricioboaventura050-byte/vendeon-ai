-- VENDEON ADMIN operational tables. Prepared for review; do not apply until a verified backup and explicit authorization.
create table if not exists public.admin_plans (
  id text primary key check (length(id) between 1 and 80),
  name text not null check (length(btrim(name)) between 1 and 80),
  monthly_price numeric(12,2) not null check (monthly_price >= 0),
  active boolean not null default true,
  description text not null default '',
  updated_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Keep the established financial checkout codes/prices as the initial shared plan contract.
-- ON CONFLICT preserves any values already managed by the owner on later migration runs.
insert into public.admin_plans(id,name,monthly_price,active,description)
values
  ('Inicial','Inicial',59.90,true,'Plano disponível no checkout Sandbox.'),
  ('Profissional','Profissional',129.90,true,'Plano disponível no checkout Sandbox.'),
  ('Empresarial','Empresarial',249.90,true,'Plano disponível no checkout Sandbox.')
on conflict(id) do nothing;

create table if not exists public.admin_expenses (
  id uuid primary key default gen_random_uuid(),
  description text not null check (length(btrim(description)) between 1 and 180),
  category text not null check (length(btrim(category)) between 1 and 60),
  amount numeric(12,2) not null check (amount >= 0),
  expense_date date not null default current_date,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists admin_expenses_date_idx on public.admin_expenses(expense_date desc);
create table if not exists public.admin_ai_usage (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  model text not null,
  request_count bigint not null default 0 check (request_count >= 0),
  cost numeric(14,6) not null default 0 check (cost >= 0),
  period_start timestamptz not null,
  period_end timestamptz,
  recorded_at timestamptz not null default now()
);
create index if not exists admin_ai_usage_period_idx on public.admin_ai_usage(period_start desc);
create table if not exists public.admin_whatsapp_status (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  status text not null check (status in ('connected','disconnected','attention','unknown')) default 'unknown',
  last_checked_at timestamptz,
  issue text,
  updated_at timestamptz not null default now()
);
create table if not exists public.admin_affiliates (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 1 and 120),
  email text not null unique check (email = lower(btrim(email))),
  commission_percent numeric(5,2) not null check (commission_percent between 0 and 100),
  status text not null default 'active' check (status in ('active','paused','closed')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.admin_affiliate_organizations (
  organization_id uuid primary key references public.organizations(id) on delete restrict,
  affiliate_id uuid not null references public.admin_affiliates(id) on delete restrict,
  assigned_by uuid not null references auth.users(id),
  assigned_at timestamptz not null default now()
);
create index if not exists admin_affiliate_org_affiliate_idx
  on public.admin_affiliate_organizations(affiliate_id,assigned_at desc);

create table if not exists public.admin_commissions (
  id uuid primary key default gen_random_uuid(),
  affiliate_id uuid not null references public.admin_affiliates(id) on delete restrict,
  organization_id uuid references public.organizations(id) on delete set null,
  payment_id uuid references public.billing_payments(id) on delete restrict,
  payment_amount numeric(12,2) check (payment_amount >= 0),
  commission_percent numeric(5,2) check (commission_percent between 0 and 100),
  amount numeric(12,2) not null check (amount >= 0),
  status text not null default 'pending' check (status in ('pending','approved','paid','void')),
  period_start date not null,
  created_at timestamptz not null default now()
);
alter table public.admin_commissions add column if not exists payment_id uuid references public.billing_payments(id) on delete restrict;
alter table public.admin_commissions add column if not exists payment_amount numeric(12,2);
alter table public.admin_commissions add column if not exists commission_percent numeric(5,2);
alter table public.admin_commissions drop constraint if exists admin_commissions_status_check;
-- Keep legacy paid rows readable as history; no administrative RPC creates or transfers a payout.
alter table public.admin_commissions add constraint admin_commissions_status_check check (status in ('pending','approved','paid','void'));
create unique index if not exists admin_commissions_payment_id_uq on public.admin_commissions(payment_id) where payment_id is not null;
create index if not exists admin_commissions_affiliate_idx on public.admin_commissions(affiliate_id,created_at desc);
create table if not exists public.admin_support_tickets (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid references public.organizations(id) on delete set null,
  email text not null,
  subject text not null check (length(btrim(subject)) between 1 and 180),
  message text not null,
  status text not null default 'open' check (status in ('open','in_progress','resolved','closed')),
  admin_reply text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);
create index if not exists admin_support_status_idx on public.admin_support_tickets(status,created_at desc);
create table if not exists public.admin_notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 120),
  message text not null check (length(btrim(message)) between 1 and 1000),
  audience text not null default 'all',
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
-- External notification drafts are audited and retained without any delivery worker or send endpoint.
create table if not exists public.admin_notification_outbox (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  channel text not null check (channel in ('email','whatsapp')),
  title text not null check (length(btrim(title)) between 1 and 120),
  message text not null check (length(btrim(message)) between 1 and 1000),
  delivery_status text not null default 'prepared_disabled' check (delivery_status = 'prepared_disabled'),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
create index if not exists admin_notification_outbox_created_idx on public.admin_notification_outbox(created_at desc);

create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(btrim(email))),
  role text not null default 'platform_admin' check (role in ('platform_admin','support','finance','analyst')),
  status text not null default 'pending_allowlist' check (status in ('pending_allowlist','active','revoked')),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);
comment on table public.admin_users is 'Display and request tracking only. Server authorization is exclusively controlled by VENDEON_ADMIN_USER_IDS.';
create table if not exists public.admin_platform_settings (
  key text primary key check (key ~ '^[a-z0-9_.-]{1,80}$'),
  value jsonb,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  action text not null check (length(action) between 1 and 80),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index if not exists admin_audit_created_idx on public.admin_audit_logs(created_at desc);
-- Company suspension is a reversible access control; organization and business records remain intact.
create table if not exists public.admin_company_controls (
  organization_id uuid primary key references public.organizations(id) on delete restrict,
  status text not null default 'active' check (status in ('active','suspended')),
  reason text not null default '',
  changed_by uuid not null references auth.users(id),
  changed_at timestamptz not null default now()
);
create index if not exists admin_company_controls_status_idx on public.admin_company_controls(status,changed_at desc);
create table if not exists public.admin_notification_reads (
  notification_id uuid not null references public.admin_notifications(id) on delete cascade,
  admin_user_id uuid not null references auth.users(id) on delete cascade,
  read_at timestamptz not null default now(),
  primary key (notification_id,admin_user_id)
);
alter table public.admin_company_controls enable row level security;
alter table public.admin_notification_reads enable row level security;
revoke all on public.admin_company_controls,public.admin_notification_reads,public.admin_affiliate_organizations,public.admin_notification_outbox from public,anon,authenticated;
grant all on public.admin_company_controls,public.admin_notification_reads,public.admin_affiliate_organizations,public.admin_notification_outbox to service_role;

-- An RPC makes the status change and its audit entry atomic. It never deletes organization data.
create or replace function public.admin_set_company_status(
  p_organization_id uuid,p_status text,p_reason text,p_actor_id uuid
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_organization_id is null or p_actor_id is null or p_status is null or p_status not in ('active','suspended')
     or length(pg_catalog.btrim(coalesce(p_reason,''))) not between 3 and 500 then
    raise exception 'Invalid company status request';
  end if;
  if not exists(select 1 from public.organizations o where o.id=p_organization_id) then
    raise exception 'Organization not found';
  end if;
  insert into public.admin_company_controls(organization_id,status,reason,changed_by,changed_at)
  values(p_organization_id,p_status,pg_catalog.btrim(p_reason),p_actor_id,pg_catalog.now())
  on conflict(organization_id) do update set status=excluded.status,reason=excluded.reason,
    changed_by=excluded.changed_by,changed_at=excluded.changed_at;
  insert into public.admin_audit_logs(actor_id,action,details)
  values(p_actor_id,case when p_status='suspended' then 'company.suspended' else 'company.reactivated' end,
    pg_catalog.jsonb_build_object('organization_id',p_organization_id,'status',p_status,'reason',pg_catalog.btrim(p_reason)));
end $$;
revoke all on function public.admin_set_company_status(uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.admin_set_company_status(uuid,text,text,uuid) to service_role;

-- Reuse the shared tenant-membership policy helper so direct customer queries also
-- stop working for suspended organizations after this migration is installed.
create or replace function vendeon_private.user_has_org_role(p_organization_id uuid,p_roles text[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id=p_organization_id and m.user_id=(select auth.uid()) and m.role=any(p_roles)
  ) and not exists (
    select 1 from public.admin_company_controls c
    where c.organization_id=p_organization_id and c.status='suspended'
  );
$$;
revoke all on function vendeon_private.user_has_org_role(uuid,text[]) from public,anon;
grant execute on function vendeon_private.user_has_org_role(uuid,text[]) to authenticated;

-- Work 4 originally checks raw memberships in these read policies; replace those
-- predicates so paused tenants also lose direct authenticated table access.
do $$
declare v record;
begin
  for v in select * from (values
    ('whatsapp_accounts','whatsapp_accounts_member_read'),
    ('whatsapp_conversations','whatsapp_conversations_member_access'),
    ('whatsapp_messages','whatsapp_messages_member_read'),
    ('whatsapp_consents','whatsapp_consents_member_access'),
    ('whatsapp_templates','whatsapp_templates_member_read'),
    ('whatsapp_business_hours','whatsapp_hours_member_access'),
    ('whatsapp_usage_events','whatsapp_usage_member_read')
  ) as policies(table_name,policy_name)
  loop
    if pg_catalog.to_regclass('public.'||v.table_name) is not null then
      execute pg_catalog.format('drop policy if exists %I on public.%I',v.policy_name,v.table_name);
      execute pg_catalog.format(
        'create policy %I on public.%I for select to authenticated using (vendeon_private.user_has_org_role(organization_id,array[''owner'',''admin'',''agent'',''analyst'']))',
        v.policy_name,v.table_name
      );
    end if;
  end loop;
end $$;
-- Browser/customer sessions cannot access platform-wide admin schemas. API handlers use service_role only after
-- verifying the Supabase session and matching the immutable VENDEON_ADMIN_USER_IDS server-side allowlist.
do $$
declare t text;
begin
  foreach t in array array['admin_plans','admin_expenses','admin_ai_usage','admin_whatsapp_status',
    'admin_affiliates','admin_commissions','admin_support_tickets','admin_notifications','admin_users',
    'admin_platform_settings','admin_audit_logs','admin_company_controls','admin_notification_reads','admin_affiliate_organizations','admin_notification_outbox'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant all on public.%I to service_role',t);
  end loop;
end $$;


-- All non-company admin mutations are executed and audited in one database transaction.
-- An audit insert failure raises an error and PostgreSQL rolls back the business mutation.
create or replace function public.admin_write_audited_action(
  p_actor_id uuid,
  p_action text,
  p_payload jsonb
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id text;
  v_payload jsonb := coalesce(p_payload, '{}'::jsonb);
begin
  if p_actor_id is null or p_action is null or pg_catalog.jsonb_typeof(v_payload) <> 'object' then
    raise exception 'Invalid administrative action';
  end if;

  case p_action
    when 'expense.create' then
      insert into public.admin_expenses(description,category,amount,expense_date,created_by)
      values (v_payload->>'description',v_payload->>'category',(v_payload->>'amount')::numeric,
        coalesce((v_payload->>'expense_date')::date,current_date),p_actor_id)
      returning id::text into v_id;
    when 'plan.save' then
      if coalesce(v_payload->>'id','') not in ('Inicial','Profissional','Empresarial') then
        raise exception 'Unsupported checkout plan code';
      end if;
      insert into public.admin_plans(id,name,monthly_price,active,description,updated_by)
      values (v_payload->>'id',v_payload->>'name',(v_payload->>'monthly_price')::numeric,
        coalesce((v_payload->>'active')::boolean,true),coalesce(v_payload->>'description',''),p_actor_id)
      on conflict(id) do update set name=excluded.name,monthly_price=excluded.monthly_price,
        active=excluded.active,description=excluded.description,updated_by=p_actor_id,updated_at=pg_catalog.now()
      returning id into v_id;
    when 'ticket.update' then
      update public.admin_support_tickets
      set status=v_payload->>'status',admin_reply=coalesce(v_payload->>'admin_reply',''),
        updated_by=p_actor_id,updated_at=pg_catalog.now()
      where id=(v_payload->>'id')::uuid
      returning id::text into v_id;
    when 'ticket.create' then
      insert into public.admin_support_tickets(email,subject,message,organization_id,status)
      values(v_payload->>'email',v_payload->>'subject',v_payload->>'message',
        nullif(v_payload->>'organization_id','')::uuid,'open')
      returning id::text into v_id;
    when 'notification.create' then
      insert into public.admin_notifications(title,message,audience,created_by)
      values(v_payload->>'title',v_payload->>'message',coalesce(v_payload->>'audience','admin'),p_actor_id)
      returning id::text into v_id;
    when 'notification.read' then
      insert into public.admin_notification_reads(notification_id,admin_user_id,read_at)
      values((v_payload->>'notification_id')::uuid,p_actor_id,pg_catalog.now())
      on conflict(notification_id,admin_user_id) do update set read_at=excluded.read_at
      returning notification_id::text into v_id;
    when 'affiliate.assign-company' then
      if not exists(select 1 from public.admin_affiliates a
        where a.id=(v_payload->>'affiliate_id')::uuid and a.status='active') then
        raise exception 'Active affiliate not found';
      end if;
      insert into public.admin_affiliate_organizations(organization_id,affiliate_id,assigned_by,assigned_at)
      values((v_payload->>'organization_id')::uuid,(v_payload->>'affiliate_id')::uuid,p_actor_id,pg_catalog.now())
      on conflict(organization_id) do update set affiliate_id=excluded.affiliate_id,assigned_by=p_actor_id,assigned_at=pg_catalog.now()
      returning organization_id::text into v_id;
    when 'notification.prepare-external' then
      if coalesce(v_payload->>'channel','') not in ('email','whatsapp') then
        raise exception 'Unsupported external notification channel';
      end if;
      insert into public.admin_notification_outbox(organization_id,channel,title,message,delivery_status,created_by)
      values((v_payload->>'organization_id')::uuid,v_payload->>'channel',v_payload->>'title',v_payload->>'message','prepared_disabled',p_actor_id)
      returning id::text into v_id;
    when 'affiliate.create' then
      insert into public.admin_affiliates(name,email,commission_percent,status,created_by)
      values(v_payload->>'name',v_payload->>'email',(v_payload->>'commission_percent')::numeric,'active',p_actor_id)
      returning id::text into v_id;
    when 'settings.save' then
      insert into public.admin_platform_settings(key,value,updated_by,updated_at)
      values(v_payload->>'key',v_payload->'value',p_actor_id,pg_catalog.now())
      on conflict(key) do update set value=excluded.value,updated_by=p_actor_id,updated_at=pg_catalog.now()
      returning key into v_id;
    when 'admin.request' then
      if coalesce(v_payload->>'role','') not in ('support','finance','analyst') then
        raise exception 'Unsupported administrative request role';
      end if;
      if exists(select 1 from public.admin_users where email=lower(btrim(v_payload->>'email'))) then
        raise exception 'Administrator request already exists';
      end if;
      insert into public.admin_users(email,role,status,created_by)
      values(lower(btrim(v_payload->>'email')),v_payload->>'role','pending_allowlist',p_actor_id)
      returning id::text into v_id;
    else
      raise exception 'Unsupported audited administrative action';
  end case;

  if v_id is null then
    raise exception 'Administrative target was not found';
  end if;

  insert into public.admin_audit_logs(actor_id,action,details)
  values(p_actor_id,p_action,pg_catalog.jsonb_build_object('record_id',v_id));

  return pg_catalog.jsonb_build_object('record_id',v_id);
end
$$;
revoke all on function public.admin_write_audited_action(uuid,text,jsonb) from public,anon,authenticated;
grant execute on function public.admin_write_audited_action(uuid,text,jsonb) to service_role;

-- Calculate from confirmed financial rows. payment_id uniqueness and payment-row locking make retries idempotent.
create or replace function public.admin_calculate_commission(p_payment_id uuid,p_actor_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_payment public.billing_payments%rowtype;
  v_affiliate public.admin_affiliates%rowtype;
  v_existing public.admin_commissions%rowtype;
  v_id uuid;
  v_amount numeric(12,2);
begin
  if p_payment_id is null or p_actor_id is null then raise exception 'Invalid commission request'; end if;
  select * into v_payment from public.billing_payments where id=p_payment_id for update;
  if not found then raise exception 'Financial payment not found'; end if;
  if pg_catalog.lower(v_payment.status) not in ('paid','received','confirmed') then
    raise exception 'Only confirmed payments may generate commissions';
  end if;
  select a.* into v_affiliate
    from public.admin_affiliate_organizations ao
    join public.admin_affiliates a on a.id=ao.affiliate_id
   where ao.organization_id=v_payment.organization_id and a.status='active'
   for update of ao,a;
  if not found then raise exception 'No active affiliate is linked to the paying company'; end if;
  select * into v_existing from public.admin_commissions where payment_id=p_payment_id for update;
  if found then
    return pg_catalog.jsonb_build_object('commission_id',v_existing.id,'duplicate',true,'status',v_existing.status,'amount',v_existing.amount);
  end if;
  v_amount := pg_catalog.round(v_payment.amount * v_affiliate.commission_percent / 100,2);
  insert into public.admin_commissions(affiliate_id,organization_id,payment_id,payment_amount,commission_percent,amount,status,period_start)
  values(v_affiliate.id,v_payment.organization_id,p_payment_id,v_payment.amount,v_affiliate.commission_percent,
    v_amount,'pending',coalesce(v_payment.paid_at,v_payment.created_at)::date)
  returning id into v_id;
  insert into public.admin_audit_logs(actor_id,action,details)
  values(p_actor_id,'commission.calculated',pg_catalog.jsonb_build_object(
    'commission_id',v_id,'payment_id',p_payment_id,'payment_amount',v_payment.amount,
    'commission_percent',v_affiliate.commission_percent,'amount',v_amount,'status','pending'));
  return pg_catalog.jsonb_build_object('commission_id',v_id,'duplicate',false,'status','pending','amount',v_amount);
end $$;
revoke all on function public.admin_calculate_commission(uuid,uuid) from public,anon,authenticated;
grant execute on function public.admin_calculate_commission(uuid,uuid) to service_role;

create or replace function public.admin_approve_commission(p_commission_id uuid,p_actor_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_commission public.admin_commissions%rowtype;
begin
  if p_commission_id is null or p_actor_id is null then raise exception 'Invalid commission approval'; end if;
  select * into v_commission from public.admin_commissions where id=p_commission_id for update;
  if not found then raise exception 'Commission not found'; end if;
  if v_commission.status='approved' then
    return pg_catalog.jsonb_build_object('commission_id',v_commission.id,'duplicate',true,'status','approved');
  end if;
  if v_commission.status <> 'pending' then raise exception 'Only pending commissions can be approved'; end if;
  update public.admin_commissions set status='approved' where id=p_commission_id;
  insert into public.admin_audit_logs(actor_id,action,details)
  values(p_actor_id,'commission.approved',pg_catalog.jsonb_build_object(
    'commission_id',p_commission_id,'payment_id',v_commission.payment_id,'amount',v_commission.amount));
  return pg_catalog.jsonb_build_object('commission_id',p_commission_id,'duplicate',false,'status','approved');
end $$;
revoke all on function public.admin_approve_commission(uuid,uuid) from public,anon,authenticated;
grant execute on function public.admin_approve_commission(uuid,uuid) to service_role;

