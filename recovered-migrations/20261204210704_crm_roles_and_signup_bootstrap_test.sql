-- Test-only foundation for functional CRM and account ownership.
alter table public.organization_members
  add column if not exists role text not null default 'owner';

alter table public.organization_members
  drop constraint if exists organization_members_role_check;
alter table public.organization_members
  add constraint organization_members_role_check
  check (role in ('owner', 'admin', 'agent', 'analyst'));

alter table public.organizations
  add column if not exists whatsapp_phone_number_id text;

create unique index if not exists organizations_whatsapp_phone_number_id_uidx
  on public.organizations (whatsapp_phone_number_id)
  where whatsapp_phone_number_id is not null;

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  email text,
  phone text,
  interest text,
  stage text not null default 'Novo'
    check (stage in ('Novo', 'Em contato', 'Negociação', 'Ganho', 'Perdido')),
  value numeric(12,2) not null default 0 check (value >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists leads_organization_created_idx
  on public.leads (organization_id, created_at desc);

alter table public.leads enable row level security;

drop policy if exists leads_member_read on public.leads;
create policy leads_member_read on public.leads
for select to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = leads.organization_id and m.user_id = (select auth.uid())
));

drop policy if exists leads_member_insert on public.leads;
create policy leads_member_insert on public.leads
for insert to authenticated
with check (exists (
  select 1 from public.organization_members m
  where m.organization_id = leads.organization_id
    and m.user_id = (select auth.uid())
    and m.role in ('owner', 'admin', 'agent')
));

drop policy if exists leads_member_update on public.leads;
create policy leads_member_update on public.leads
for update to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = leads.organization_id
    and m.user_id = (select auth.uid())
    and m.role in ('owner', 'admin', 'agent')
))
with check (exists (
  select 1 from public.organization_members m
  where m.organization_id = leads.organization_id
    and m.user_id = (select auth.uid())
    and m.role in ('owner', 'admin', 'agent')
));

drop policy if exists leads_admin_delete on public.leads;
create policy leads_admin_delete on public.leads
for delete to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = leads.organization_id
    and m.user_id = (select auth.uid())
    and m.role in ('owner', 'admin')
));

-- Make team roles meaningful for the existing product table.
drop policy if exists member_insert on public.products;
create policy member_insert on public.products
for insert to authenticated
with check (exists (
  select 1 from public.organization_members m
  where m.organization_id = products.organization_id
    and m.user_id = (select auth.uid())
    and m.role in ('owner', 'admin')
));

drop policy if exists member_update on public.products;
create policy member_update on public.products
for update to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = products.organization_id
    and m.user_id = (select auth.uid())
    and m.role in ('owner', 'admin')
))
with check (exists (
  select 1 from public.organization_members m
  where m.organization_id = products.organization_id
    and m.user_id = (select auth.uid())
    and m.role in ('owner', 'admin')
));

drop policy if exists member_delete on public.products;
create policy member_delete on public.products
for delete to authenticated
using (exists (
  select 1 from public.organization_members m
  where m.organization_id = products.organization_id
    and m.user_id = (select auth.uid())
    and m.role in ('owner', 'admin')
));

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
  organization_name := coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'company_name'), ''),
    'Minha empresa'
  );

  insert into public.organizations (name)
  values (organization_name)
  returning id into new_organization_id;

  insert into public.organization_members (organization_id, user_id, role)
  values (new_organization_id, new.id, 'owner');

  return new;
end;
$$;

drop trigger if exists vendeon_auth_user_bootstrap on auth.users;
create trigger vendeon_auth_user_bootstrap
after insert on auth.users
for each row execute function public.bootstrap_vendeon_user();

grant select on public.leads to authenticated;
grant insert, update, delete on public.leads to authenticated;
