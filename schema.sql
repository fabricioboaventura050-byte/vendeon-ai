-- VENDEON AI — schema para projeto Supabase novo e vazio.
-- Não execute sobre banco existente: use migrações compatíveis e backup validado.
create extension if not exists pgcrypto;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  whatsapp_phone_number_id text unique,
  created_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner','admin','agent','analyst')),
  primary key (organization_id, user_id)
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  email text,
  phone text,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  description text,
  price numeric(12,2) not null default 0 check (price >= 0),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  email text,
  phone text,
  interest text,
  stage text not null default 'Novo' check (stage in ('Novo','Em contato','Negociação','Ganho','Perdido')),
  value numeric(12,2) not null default 0 check (value >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.whatsapp_messages (
  id uuid primary key default gen_random_uuid(),
  message_id text not null unique,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  phone_number text not null,
  contact_name text,
  message_text text,
  direction text not null default 'incoming' check (direction in ('incoming','outgoing')),
  created_at timestamptz not null default now()
);

create index if not exists organization_members_user_idx on public.organization_members(user_id);
create index if not exists customers_org_created_idx on public.customers(organization_id, created_at desc);
create index if not exists products_org_created_idx on public.products(organization_id, created_at desc);
create index if not exists leads_org_created_idx on public.leads(organization_id, created_at desc);
create index if not exists whatsapp_messages_org_created_idx on public.whatsapp_messages(organization_id, created_at desc);

create or replace function public.bootstrap_vendeon_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_organization_id uuid;
  organization_name text;
begin
  organization_name := coalesce(nullif(btrim(new.raw_user_meta_data ->> 'company_name'), ''), 'Minha empresa');
  insert into public.organizations(name) values (organization_name) returning id into new_organization_id;
  insert into public.organization_members(organization_id, user_id, role)
    values (new_organization_id, new.id, 'owner');
  return new;
end;
$$;

revoke all on function public.bootstrap_vendeon_user() from public, anon, authenticated;
drop trigger if exists vendeon_auth_user_bootstrap on auth.users;
create trigger vendeon_auth_user_bootstrap after insert on auth.users
for each row execute function public.bootstrap_vendeon_user();

alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.customers enable row level security;
alter table public.products enable row level security;
alter table public.leads enable row level security;
alter table public.whatsapp_messages enable row level security;

create policy organization_member_read on public.organizations
for select to authenticated using (exists (
  select 1 from public.organization_members m
  where m.organization_id = organizations.id and m.user_id = (select auth.uid())
));
create policy organization_admin_update on public.organizations
for update to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = organizations.id and m.user_id = (select auth.uid()) and m.role in ('owner','admin')
))
with check (exists (
  select 1 from public.organization_members m
  where m.organization_id = organizations.id and m.user_id = (select auth.uid()) and m.role in ('owner','admin')
));

create policy organization_members_own_read on public.organization_members
for select to authenticated using (user_id = (select auth.uid()));

create policy customers_member_read on public.customers
for select to authenticated using (exists (
  select 1 from public.organization_members m
  where m.organization_id = customers.organization_id and m.user_id = (select auth.uid())
));
create policy customers_member_insert on public.customers
for insert to authenticated with check (exists (
  select 1 from public.organization_members m
  where m.organization_id = customers.organization_id and m.user_id = (select auth.uid())
));
create policy customers_member_update on public.customers
for update to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = customers.organization_id and m.user_id = (select auth.uid())
))
with check (exists (
  select 1 from public.organization_members m
  where m.organization_id = customers.organization_id and m.user_id = (select auth.uid())
));
create policy customers_admin_delete on public.customers
for delete to authenticated using (exists (
  select 1 from public.organization_members m
  where m.organization_id = customers.organization_id and m.user_id = (select auth.uid()) and m.role in ('owner','admin')
));

create policy products_member_read on public.products
for select to authenticated using (exists (
  select 1 from public.organization_members m
  where m.organization_id = products.organization_id and m.user_id = (select auth.uid())
));
create policy products_admin_insert on public.products
for insert to authenticated with check (exists (
  select 1 from public.organization_members m
  where m.organization_id = products.organization_id and m.user_id = (select auth.uid()) and m.role in ('owner','admin')
));
create policy products_admin_update on public.products
for update to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = products.organization_id and m.user_id = (select auth.uid()) and m.role in ('owner','admin')
))
with check (exists (
  select 1 from public.organization_members m
  where m.organization_id = products.organization_id and m.user_id = (select auth.uid()) and m.role in ('owner','admin')
));
create policy products_admin_delete on public.products
for delete to authenticated using (exists (
  select 1 from public.organization_members m
  where m.organization_id = products.organization_id and m.user_id = (select auth.uid()) and m.role in ('owner','admin')
));

create policy leads_member_read on public.leads
for select to authenticated using (exists (
  select 1 from public.organization_members m
  where m.organization_id = leads.organization_id and m.user_id = (select auth.uid())
));
create policy leads_editor_insert on public.leads
for insert to authenticated with check (exists (
  select 1 from public.organization_members m
  where m.organization_id = leads.organization_id and m.user_id = (select auth.uid()) and m.role in ('owner','admin','agent')
));
create policy leads_editor_update on public.leads
for update to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = leads.organization_id and m.user_id = (select auth.uid()) and m.role in ('owner','admin','agent')
))
with check (exists (
  select 1 from public.organization_members m
  where m.organization_id = leads.organization_id and m.user_id = (select auth.uid()) and m.role in ('owner','admin','agent')
));
create policy leads_admin_delete on public.leads
for delete to authenticated using (exists (
  select 1 from public.organization_members m
  where m.organization_id = leads.organization_id and m.user_id = (select auth.uid()) and m.role in ('owner','admin')
));

create policy whatsapp_member_read on public.whatsapp_messages
for select to authenticated using (exists (
  select 1 from public.organization_members m
  where m.organization_id = whatsapp_messages.organization_id and m.user_id = (select auth.uid())
));

grant usage on schema public to authenticated;
grant select on public.organizations, public.organization_members, public.customers, public.products, public.leads, public.whatsapp_messages to authenticated;
grant insert, update, delete on public.customers, public.products, public.leads to authenticated;

