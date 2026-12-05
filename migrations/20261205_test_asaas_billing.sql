-- Asaas sandbox billing. Never stores card data or full webhook payloads.
create table if not exists public.billing_contracts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  request_id uuid not null,
  plan text not null check (plan in ('Inicial','Profissional','Empresarial')),
  amount numeric(12,2) not null check (amount > 0),
  billing_type text not null check (billing_type in ('PIX','BOLETO','CREDIT_CARD')),
  status text not null default 'processing' check (status in ('processing','checkout_pending','pending_payment','active','past_due','suspended','cancel_requested','canceled','expired','unknown','failed')),
  asaas_customer_id text,
  asaas_subscription_id text unique,
  asaas_checkout_id text unique,
  created_by uuid not null references auth.users(id),
  period_end date,
  grace_until timestamptz,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, request_id)
);

create unique index if not exists billing_one_open_contract_per_org
  on public.billing_contracts(organization_id)
  where status in ('processing','checkout_pending','pending_payment','active','past_due','suspended','cancel_requested','unknown');
create index if not exists billing_contracts_org_created_idx
  on public.billing_contracts(organization_id, created_at desc);

create table if not exists public.asaas_billing_customers (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  asaas_customer_id text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.billing_payments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  contract_id uuid not null references public.billing_contracts(id) on delete cascade,
  asaas_payment_id text not null unique,
  status text not null,
  amount numeric(12,2) not null check (amount >= 0),
  due_date date,
  paid_at timestamptz,
  invoice_url text,
  bank_slip_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id)
);
create index if not exists billing_payments_org_created_idx
  on public.billing_payments(organization_id, created_at desc);
create index if not exists billing_payments_contract_idx
  on public.billing_payments(contract_id, created_at desc);

create table if not exists public.asaas_webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider_event_id text not null unique,
  event_type text not null,
  organization_id uuid references public.organizations(id) on delete set null,
  resource_id text,
  processed_at timestamptz not null default now()
);
create index if not exists asaas_webhook_events_org_processed_idx
  on public.asaas_webhook_events(organization_id, processed_at desc);

alter table public.billing_contracts enable row level security;
alter table public.asaas_billing_customers enable row level security;
alter table public.billing_payments enable row level security;
alter table public.asaas_webhook_events enable row level security;

drop policy if exists billing_contracts_read on public.billing_contracts;
create policy billing_contracts_read on public.billing_contracts
  for select to authenticated using (vendeon_private.user_has_org_role(organization_id,array['owner','admin','agent','analyst']));
drop policy if exists billing_payments_read on public.billing_payments;
create policy billing_payments_read on public.billing_payments
  for select to authenticated using (vendeon_private.user_has_org_role(organization_id,array['owner','admin','agent','analyst']));

revoke all on public.billing_contracts, public.asaas_billing_customers, public.billing_payments, public.asaas_webhook_events from anon, authenticated;
grant select on public.billing_contracts, public.billing_payments to authenticated;
grant all on public.billing_contracts, public.asaas_billing_customers, public.billing_payments, public.asaas_webhook_events to service_role;

create or replace function public.process_asaas_webhook(p_event jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_event_id text := p_event->>'id';
  v_event_type text := p_event->>'event';
  v_payment jsonb := coalesce(p_event->'payment','{}'::jsonb);
  v_subscription jsonb := coalesce(p_event->'subscription','{}'::jsonb);
  v_checkout jsonb := coalesce(p_event->'checkout','{}'::jsonb);
  v_payment_id text := nullif(v_payment->>'id','');
  v_subscription_id text := coalesce(nullif(v_payment->>'subscription',''),nullif(v_subscription->>'id',''));
  v_checkout_id text := coalesce(nullif(v_checkout->>'id',''),nullif(p_event->>'checkoutId',''));
  v_external_ref text := coalesce(nullif(v_payment->>'externalReference',''),nullif(v_subscription->>'externalReference',''),nullif(v_checkout->>'externalReference',''));
  v_contract public.billing_contracts%rowtype;
  v_duplicate boolean := false;
  v_status text;
begin
  if coalesce(auth.role(),'') <> 'service_role' then raise exception 'forbidden'; end if;
  if v_event_id is null or length(v_event_id) > 200 or v_event_type is null or length(v_event_type) > 100 then
    raise exception 'invalid_event';
  end if;
  insert into public.asaas_webhook_events(provider_event_id,event_type,resource_id)
    values(v_event_id,v_event_type,coalesce(v_payment_id,v_subscription_id,v_checkout_id))
    on conflict(provider_event_id) do nothing;
  if not found then return jsonb_build_object('duplicate',true,'processed',false); end if;

  select * into v_contract from public.billing_contracts c
   where (v_external_ref is not null and c.id::text=v_external_ref)
      or (v_subscription_id is not null and c.asaas_subscription_id=v_subscription_id)
      or (v_checkout_id is not null and c.asaas_checkout_id=v_checkout_id)
   order by c.created_at desc limit 1 for update;
  if not found then return jsonb_build_object('duplicate',false,'processed',true,'matched',false); end if;

  update public.asaas_webhook_events set organization_id=v_contract.organization_id
   where provider_event_id=v_event_id;

  if v_subscription_id is not null then
    update public.billing_contracts set asaas_subscription_id=v_subscription_id, updated_at=now()
     where id=v_contract.id and asaas_subscription_id is null;
  end if;

  if v_payment_id is not null then
    v_status := coalesce(nullif(v_payment->>'status',''),v_event_type);
    insert into public.billing_payments(organization_id,contract_id,asaas_payment_id,status,amount,due_date,paid_at,invoice_url,bank_slip_url)
    values(v_contract.organization_id,v_contract.id,v_payment_id,v_status,
      coalesce(nullif(v_payment->>'value','')::numeric,v_contract.amount),
      nullif(v_payment->>'dueDate','')::date,
      case when v_event_type='PAYMENT_RECEIVED' then coalesce(nullif(v_payment->>'paymentDate','')::timestamptz,now()) else null end,
      nullif(v_payment->>'invoiceUrl',''),nullif(v_payment->>'bankSlipUrl',''))
    on conflict(asaas_payment_id) do update set status=excluded.status, amount=excluded.amount,
      due_date=coalesce(excluded.due_date,public.billing_payments.due_date),
      paid_at=coalesce(excluded.paid_at,public.billing_payments.paid_at),
      invoice_url=coalesce(excluded.invoice_url,public.billing_payments.invoice_url),
      bank_slip_url=coalesce(excluded.bank_slip_url,public.billing_payments.bank_slip_url),updated_at=now();
  end if;

  if v_event_type in ('SUBSCRIPTION_CREATED','SUBSCRIPTION_UPDATED') then
    update public.billing_contracts set status=case when status in ('processing','unknown') then 'pending_payment' else status end, updated_at=now() where id=v_contract.id;
  elsif v_event_type in ('SUBSCRIPTION_INACTIVATED','SUBSCRIPTION_DELETED') then
    update public.billing_contracts set status='canceled', canceled_at=now(), updated_at=now() where id=v_contract.id;
  elsif v_event_type='CHECKOUT_CREATED' then
    update public.billing_contracts set status='checkout_pending', updated_at=now() where id=v_contract.id and status in ('processing','unknown');
  elsif v_event_type='CHECKOUT_PAID' then
    update public.billing_contracts set status='pending_payment', updated_at=now() where id=v_contract.id and status in ('processing','unknown','checkout_pending');
  elsif v_event_type='CHECKOUT_CANCELED' then
    update public.billing_contracts set status='canceled', canceled_at=now(), updated_at=now() where id=v_contract.id;
  elsif v_event_type='CHECKOUT_EXPIRED' then
    update public.billing_contracts set status='expired', updated_at=now() where id=v_contract.id;
  elsif v_event_type='PAYMENT_RECEIVED' then
    update public.billing_contracts set status='active', period_end=coalesce(nullif(v_payment->>'dueDate','')::date,period_end), grace_until=null, updated_at=now() where id=v_contract.id;
  elsif v_event_type='PAYMENT_OVERDUE' then
    update public.billing_contracts set status='past_due', grace_until=now()+interval '7 days', updated_at=now() where id=v_contract.id and status<>'canceled';
  elsif v_event_type in ('PAYMENT_REFUNDED','PAYMENT_PARTIALLY_REFUNDED','PAYMENT_CHARGEBACK_REQUESTED','PAYMENT_CHARGEBACK_DISPUTE') then
    update public.billing_contracts set status='suspended', updated_at=now() where id=v_contract.id;
  elsif v_event_type in ('PAYMENT_CONFIRMED','PAYMENT_CREATED') then
    update public.billing_contracts set status='pending_payment', updated_at=now() where id=v_contract.id and status in ('processing','unknown','checkout_pending');
  end if;
  return jsonb_build_object('duplicate',false,'processed',true,'matched',true);
end;
$$;
revoke all on function public.process_asaas_webhook(jsonb) from public, anon, authenticated;
grant execute on function public.process_asaas_webhook(jsonb) to service_role;
