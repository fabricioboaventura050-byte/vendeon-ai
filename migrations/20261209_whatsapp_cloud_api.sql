-- VENDEON AI: WhatsApp Cloud API multiempresa.
-- PREPARAÇÃO SOMENTE: revisar e validar backup restaurável antes de qualquer aplicação.
-- Esta migração não foi executada. Requer confirmação explícita e ambiente isolado.
begin;

create table if not exists public.whatsapp_accounts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  business_account_id text not null,
  phone_number_id text not null unique,
  display_phone_number text,
  verified_name text,
  api_version text not null,
  connection_status text not null default 'connected'
    check (connection_status in ('connected','pending_setup','reconnecting','disconnected','error')),
  last_health_check_at timestamptz,
  last_error_code text,
  last_error_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, phone_number_id)
);
create index if not exists whatsapp_accounts_org_idx on public.whatsapp_accounts(organization_id);

-- Tokens ficam isolados em tabela sem políticas para authenticated; somente service_role acessa.
create table if not exists public.whatsapp_secrets (
  account_id uuid primary key references public.whatsapp_accounts(id) on delete cascade,
  encrypted_access_token text not null,
  token_expires_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.whatsapp_secrets enable row level security;\nrevoke all on public.whatsapp_secrets from anon, authenticated;

create table if not exists public.whatsapp_signup_states (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  state_hash text not null unique,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.whatsapp_signup_states enable row level security;\nrevoke all on public.whatsapp_signup_states from anon, authenticated;

create table if not exists public.whatsapp_conversations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  account_id uuid not null references public.whatsapp_accounts(id) on delete cascade,
  contact_phone text not null,
  contact_name text,
  state text not null default 'open' check (state in ('open','pending','resolved')),
  assigned_to uuid references auth.users(id) on delete set null,
  handling_mode text not null default 'human' check (handling_mode in ('human','ai')),
  ai_agent text check (ai_agent in ('VICK AI','ALFA AI','NEXUS AI')),
  last_inbound_at timestamptz,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (account_id, contact_phone)
);
create index if not exists whatsapp_conversations_org_updated_idx
  on public.whatsapp_conversations(organization_id, updated_at desc);
create index if not exists whatsapp_conversations_assignee_idx
  on public.whatsapp_conversations(organization_id, assigned_to);

alter table public.whatsapp_messages
  add column if not exists conversation_id uuid references public.whatsapp_conversations(id) on delete cascade,
  add column if not exists account_id uuid references public.whatsapp_accounts(id) on delete cascade,
  add column if not exists message_type text not null default 'text'
    check (message_type in ('text','image','audio','video','document','sticker','location','template','unknown')),
  add column if not exists media_id text,
  add column if not exists media_mime_type text,
  add column if not exists media_filename text,
  add column if not exists status text not null default 'received'
    check (status in ('accepted','sent','delivered','read','failed','received')),
  add column if not exists status_updated_at timestamptz not null default now(),
  add column if not exists error_code text,
  add column if not exists error_detail text,
  add column if not exists metadata jsonb not null default '{}'::jsonb,
  add column if not exists idempotency_key text;
create unique index if not exists whatsapp_messages_org_idempotency_uidx
  on public.whatsapp_messages(organization_id, idempotency_key) where idempotency_key is not null;
create index if not exists whatsapp_messages_conversation_created_idx
  on public.whatsapp_messages(conversation_id, created_at);

create table if not exists public.whatsapp_consents (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  contact_phone text not null,
  granted boolean not null default false,
  source text,
  granted_at timestamptz,
  revoked_at timestamptz,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (organization_id, contact_phone)
);
create table if not exists public.whatsapp_templates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  account_id uuid not null references public.whatsapp_accounts(id) on delete cascade,
  meta_template_id text,
  name text not null,
  language text not null,
  category text,
  status text not null,
  components jsonb not null default '[]'::jsonb,
  synced_at timestamptz not null default now(),
  unique (account_id, name, language)
);
create table if not exists public.whatsapp_business_hours (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  timezone text not null default 'America/Sao_Paulo',
  schedule jsonb not null default '{}'::jsonb,
  after_hours_message text,
  updated_at timestamptz not null default now()
);
create table if not exists public.whatsapp_usage_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  account_id uuid references public.whatsapp_accounts(id) on delete set null,
  message_id text,
  category text,
  country_code text,
  quantity integer not null default 1 check (quantity > 0),
  cost_minor integer check (cost_minor is null or cost_minor >= 0),
  currency text,
  occurred_at timestamptz not null default now(),
  unique (organization_id, message_id)
);
create index if not exists whatsapp_usage_org_date_idx
  on public.whatsapp_usage_events(organization_id, occurred_at desc);

-- Todas as tabelas visíveis ao cliente exigem associação à organização.
alter table public.whatsapp_accounts enable row level security;
alter table public.whatsapp_conversations enable row level security;
alter table public.whatsapp_messages enable row level security;
alter table public.whatsapp_consents enable row level security;
alter table public.whatsapp_templates enable row level security;
alter table public.whatsapp_business_hours enable row level security;
alter table public.whatsapp_usage_events enable row level security;

drop policy if exists whatsapp_accounts_member_read on public.whatsapp_accounts;
create policy whatsapp_accounts_member_read on public.whatsapp_accounts
for select to authenticated using (exists (
  select 1 from public.organization_members m
  where m.organization_id = whatsapp_accounts.organization_id and m.user_id = (select auth.uid())
));
drop policy if exists whatsapp_conversations_member_access on public.whatsapp_conversations;
create policy whatsapp_conversations_member_access on public.whatsapp_conversations
for select to authenticated using (exists (
  select 1 from public.organization_members m
  where m.organization_id = whatsapp_conversations.organization_id and m.user_id = (select auth.uid())
));
drop policy if exists whatsapp_messages_member_read on public.whatsapp_messages;
create policy whatsapp_messages_member_read on public.whatsapp_messages
for select to authenticated using (exists (
  select 1 from public.organization_members m
  where m.organization_id = whatsapp_messages.organization_id and m.user_id = (select auth.uid())
));
drop policy if exists whatsapp_consents_member_access on public.whatsapp_consents;
create policy whatsapp_consents_member_access on public.whatsapp_consents
for select to authenticated using (exists (
  select 1 from public.organization_members m
  where m.organization_id = whatsapp_consents.organization_id and m.user_id = (select auth.uid())
));
drop policy if exists whatsapp_templates_member_read on public.whatsapp_templates;
create policy whatsapp_templates_member_read on public.whatsapp_templates
for select to authenticated using (exists (
  select 1 from public.organization_members m
  where m.organization_id = whatsapp_templates.organization_id and m.user_id = (select auth.uid())
));
drop policy if exists whatsapp_hours_member_access on public.whatsapp_business_hours;
create policy whatsapp_hours_member_access on public.whatsapp_business_hours
for select to authenticated using (exists (
  select 1 from public.organization_members m
  where m.organization_id = whatsapp_business_hours.organization_id and m.user_id = (select auth.uid())
));
drop policy if exists whatsapp_usage_member_read on public.whatsapp_usage_events;
create policy whatsapp_usage_member_read on public.whatsapp_usage_events
for select to authenticated using (exists (
  select 1 from public.organization_members m
  where m.organization_id = whatsapp_usage_events.organization_id and m.user_id = (select auth.uid())
));

commit;
