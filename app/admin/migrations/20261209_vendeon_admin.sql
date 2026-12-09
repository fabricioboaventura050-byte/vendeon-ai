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
create table if not exists public.admin_commissions (
  id uuid primary key default gen_random_uuid(),
  affiliate_id uuid not null references public.admin_affiliates(id) on delete restrict,
  organization_id uuid references public.organizations(id) on delete set null,
  amount numeric(12,2) not null check (amount >= 0),
  status text not null default 'pending' check (status in ('pending','approved','paid','void')),
  period_start date not null,
  created_at timestamptz not null default now()
);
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
-- Browser/customer sessions cannot access platform-wide admin schemas. API handlers use service_role only after
-- verifying the Supabase session and matching the immutable VENDEON_ADMIN_USER_IDS server-side allowlist.
do $$
declare t text;
begin
  foreach t in array array['admin_plans','admin_expenses','admin_ai_usage','admin_whatsapp_status',
    'admin_affiliates','admin_commissions','admin_support_tickets','admin_notifications','admin_users',
    'admin_platform_settings','admin_audit_logs'] loop
    execute format('alter table public.%I enable row level security',t);
    execute format('revoke all on public.%I from public, anon, authenticated',t);
    execute format('grant all on public.%I to service_role',t);
  end loop;
end $$;
