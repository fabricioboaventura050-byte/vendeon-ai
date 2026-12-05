Warning: truncated output (original token count: 15215)
Total output lines: 1295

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



-- Commercial test schema and hardening; keep in sync with migrations below.


-- BEGIN migrations/20261204_test_commercial_features.sql
-- VENDEON AI test-only operations.
-- Provides scoped team invitations, durable agent settings, simulated plans,
-- and per-user notifications. No email, payment, WhatsApp send, or AI call occurs.

create extension if not exists pgcrypto;

alter table public.organization_members
  add column if not exists created_at timestamptz not null default now();

create table if not exists public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null check (email = lower(btrim(email)) and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  role text not null check (role in ('admin','agent','analyst')),
  token_hash bytea not null unique,
  invited_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  accepted_by uuid references auth.users(id) on delete set null,
  revoked_at timestamptz,
  check (expires_at > created_at),
  check ((accepted_at is null) = (accepted_by is null))
);

create index if not exists organization_invitations_org_created_idx
  on public.organization_invitations (organization_id, created_at desc);
create index if not exists organization_invitations_pending_email_idx
  on public.organization_invitations (organization_id, email, expires_at)
  where accepted_at is null and revoked_at is null;

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  event_key text not null,
  kind text not null check (kind in ('message','lead','stage')),
  title text not null check (length(btrim(title)) between 1 and 120),
  body text not null check (length(btrim(body)) between 1 and 500),
  related_id uuid,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  unique (event_key, user_id)
);

create index if not exists notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
create index if not exists notifications_unread_user_idx
  on public.notifications (user_id, created_at desc)
  where read_at is null;

create table if not exists public.agent_settings (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  name text not null default 'Assistente VENDEON' check (length(btrim(name)) between 1 and 60),
  greeting text not null default 'Olá! Como posso ajudar você hoje?' check (length(btrim(greeting)) between 1 and 350),
  tone text not null default 'profissional' check (tone in ('profissional','amigavel','objetivo')),
  escalation text not null default 'Quando o cliente solicitar atendimento humano ou quando preço, estoque e prazo não estiverem confirmados.' check (length(btrim(escalation)) between 1 and 600),
  active boolean not null default false check (active = false),
  updated_at timestamptz not null default now()
);

create table if not exists public.simulated_subscriptions (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  plan text not null default 'Inicial' check (plan in ('Inicial','Profissional','Empresarial')),
  status text not null default 'simulated' check (status in ('simulated','cancelled_simulation')),
  monthly_price numeric(12,2) not null default 59.90 check (monthly_price >= 0),
  period_months integer not null default 1 check (period_months in (1,3,12)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.organization_invitations enable row level security;
alter table public.notifications enable row level security;
alter table public.agent_settings enable row level security;
alter table public.simulated_subscriptions enable row level security;

create or replace function public.user_has_org_role(p_organization_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members m
    where m.organization_id = p_organization_id
      and m.user_id = (select auth.uid())
      and m.role = any(p_roles)
  );
$$;
revoke all on function public.user_has_org_role(uuid, text[]) from public, anon;
grant execute on function public.user_has_org_role(uuid, text[]) to authenticated;

drop policy if exists organization_members_manager_read on public.organization_members;
create policy organization_members_manager_read on public.organization_members
for select to authenticated
using (public.user_has_org_role(organization_id, array['owner','admin']));

create policy invitations_manager_read on public.organization_invitations
for select to authenticated
using (public.user_has_org_role(organization_id, array['owner','admin']));

create policy notifications_owner_read on public.notifications
for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_owner_update on public.notifications
for update to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and public.user_has_org_role(organization_id, array['owner','admin','agent','analyst'])
);

create policy agent_settings_member_read on public.agent_settings
for select to authenticated
using (public.user_has_org_role(organization_id, array['owner','admin','agent','analyst']));
create policy agent_settings_manager_insert on public.agent_settings
for insert to authenticated
with check (public.user_has_org_role(organization_id, array['owner','admin']));
create policy agent_settings_manager_update on public.agent_settings
for update to authenticated
using (public.user_has_org_role(organization_id, array['owner','admin']))
with check (public.user_has_org_role(organization_id, array['owner','admin']));

create policy simulated_subscriptions_member_read on public.simulated_subscriptions
for select to authenticated
using (public.user_has_org_role(organization_id, array['owner','admin','agent','analyst']));
create policy simulated_subscriptions_manager_insert on public.simulated_subscriptions
for insert to authenticated
with check (public.user_has_org_role(organization_id, array['owner','admin']));
create policy simulated_subscriptions_manager_update on public.simulated_subscriptions
for update to authenticated
using (public.user_has_org_role(organization_id, array['owner','admin']))
with check (public.user_has_org_role(organization_id, array['owner','admin']));

-- Employees can maintain CRM records; analysts can read only.
drop policy if exists customers_member_insert on public.customers;
create policy customers_editor_insert on public.customers
for insert to authenticated with check (
  public.user_has_org_role(organization_id, array['owner','admin','agent'])
);
drop policy if exists customers_member_update on public.customers;
create policy customers_editor_update on public.customers
for update to authenticated
using (public.user_has_org_role(organization_id, array['owner','admin','agent']))
with check (public.user_has_org_role(organization_id, array['owner','admin','agent']));

revoke all on public.organization_invitations, public.notifications,
  public.agent_settings, public.simulated_subscriptions from anon;
grant select on public.organization_invitations to authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant select on public.agent_settings, public.simulated_subscriptions to authenticated;
grant insert, update on public.agent_settings, public.simulated_subscriptions to authenticated;

create or replace function public._claim_organization_invitation(
  p_token text,
  p_user_id uuid,
  p_user_email text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_invitation public.organization_invitations%rowtype;
begin
  if p_token is null or length(p_token) < 40 or length(p_token) > 128
     or p_user_id is null or p_user_email is null then
    raise exception 'Convite inválido.';
  end if;

  select * into v_invitation
  from public.organization_invitations i
  where i.token_hash = extensions.digest(pg_catalog.convert_to(p_token, 'UTF8'), 'sha256')
  for update;

  if not found then raise exception 'Convite inválido ou expirado.'; end if;
  if pg_catalog.lower(pg_catalog.btrim(p_user_email)) <> v_invitation.email then
    raise exception 'Use o mesmo e-mail que recebeu o convite.';
  end if;
  if v_invitation.accepted_at is not null then
    if v_invitation.accepted_by = p_user_id then return v_invitation.organization_id; end if;
    raise exception 'Este convite já foi utilizado.';
  end if;
  if v_invitation.revoked_at is not null or v_invitation.expires_at <= pg_catalog.now() then
    raise exception 'Convite revogado ou expirado.';
  end if;

  insert into public.organization_members (organization_id, user_id, role)
  values (v_invitation.organization_id, p_user_id, v_invitation.role)
  on conflict (organization_id, user_id) do nothing;

  update public.organization_invitations
  set accepted_at = pg_catalog.now(), accepted_by = p_user_id
  where id = v_invitation.id;
  return v_invitation.organization_id;
end;
$$;

create or replace function public.accept_organization_invitation(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_user_email text;
begin
  if v_user_id is null then raise exception 'Entre na conta convidada.'; end if;
  select u.email into v_user_email from auth.users u where u.id = v_user_id;
  return public._claim_organization_invitation(p_token, v_user_id, v_user_email);
end;
$$;
revoke all on function public._claim_organization_invitation(text, uuid, text) from public, anon, authenticated;
revoke all on function public.accept_organization_invitation(text) from public, anon;
grant execute on function public.accept_organization_invitation(text) to authenticated;

create or replace function public.bootstrap_vendeon_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_organization_id uuid;
  v_organization_name text;
  v_invitation_token text;
begin
  v_invitation_token := new.raw_user_meta_data ->> 'organization_invitation_token';
  if v_invitation_token is not null and v_invitation_token <> '' then
    perform public._claim_organization_invitation(v_invitation_token, new.id, new.email);
    return new;
  end if;

  v_organization_name := coalesce(
    nullif(pg_catalog.btrim(new.raw_user_meta_data ->> 'company_name'), ''),
    'Minha empresa'
  );
  insert into public.organizations (name)
  values (v_organization_name)
  returning id into v_organization_id;
  insert into public.organization_members (organization_id, user_id, role)
  values (v_organization_id, new.id, 'owner');
  return new;
end;
$$;
revoke all on function public.bootstrap_vendeon_user() from public, anon, authenticated;

create or replace function public.list_organization_members(p_organization_id uuid)
returns table(user_id uuid, email text, role text, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.user_has_org_role(p_organization_id, array['owner','admin']) then
    raise exception 'Somente administradores podem consultar a equipe.';
  end if;
  return query
  select m.user_id, u.email::text, m.role, m.created_at
  from public.organization_members m
  join auth.users u on u.id = m.user_id
  where m.organization_id = p_organization_id
  order by m.created_at, u.email;
end;
$$;

create or replace function public.create_organization_invitation(
  p_organization_id uuid,
  p_email text,
  p_role text,
  p_token_hash text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := pg_catalog.lower(pg_catalog.btrim(p_email));
  v_invitation_id uuid;
begin
  if not public.user_has_org_role(p_organization_id, array['owner','admin']) then
    raise exception 'Somente proprietário ou administrador pode convidar funcionários.';
  end if;
  if v_email is null or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'E-mail inválido.';
  end if;
  if p_role not in ('admin','agent','analyst') then raise exception 'Função inválida.'; end if;
  if p_role = 'admin' and not public.user_has_org_role(p_organization_id, array['owner']) then
    raise exception 'Somente o proprietário pode convidar administradores.';
  end if;
  if p_token_hash is null or length(p_token_hash) <> 64 or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Token inválido.';
  end if;
  if exists (
    select 1 from public.organization_members m
    join auth.users u on u.id = m.user_id
    where m.organization_id = p_organization_id and pg_catalog.lower(u.email) = v_email
  ) then raise exception 'Este e-mail já pertence à equipe.'; end if;
  if exists (
    select 1 from public.organization_invitations i
    where i.organization_id = p_organization_id and i.email = v_email
      and i.accepted_at is null and i.revoked_at is null and i.expires_at > pg_catalog.now()
  ) then raise exception 'Já existe um convite ativo para este e-mail.'; end if;

  insert into public.organization_invitations
    (organization_id, email, role, token_hash, invited_by, expires_at)
  values
    (p_organization_id, v_email, p_role, pg_catalog.decode(p_token_hash, 'hex'),
     (select auth.uid()), pg_catalog.now() + interval '7 days')
  returning id into v_invitation_id;
  return v_invitation_id;
end;
$$;

create or replace function public.revoke_organization_invitation(p_invitation_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org_id uuid;
  v_role text;
begin
  select i.organization_id, i.role into v_org_id, v_role
  from public.organization_invitations i where i.id = p_invitation_id;
  if v_org_id is null or not public.user_has_org_role(v_org_id, array['owner','admin']) then
    raise exception 'Convite não encontrado ou sem permissão.';
  end if;
  if v_role = 'admin' and not public.user_has_org_role(v_org_id, array['owner']) then
    raise exception 'Somente o proprietário pode revogar convite de administrador.';
  end if;
  update public.organization_invitations
  set revoked_at = pg_catalog.now()
  where id = p_invitation_id and accepted_at is null and revoked_at is null;
  return found;
end;
$$;

create or replace function public.update_organization_member_role(
  p_organization_id uuid,
  p_user_id uuid,
  p_role text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target_role text;
begin
  if p_role not in ('admin','agent','analyst') then raise exception 'Função inválida.'; end if;
  if not public.user_has_org_role(p_organization_id, array['owner','admin']) then
    raise exception 'Somente proprietário ou administrador pode alterar funções.';
  end if;
  select m.role into v_target_role from public.organization_members m
  where m.organization_id = p_organization_id and m.user_id = p_user_id;
  if not found or v_target_role = 'owner' or p_user_id = (select auth.uid()) then
    raise exception 'Este membro não pode ser alterado.';
  end if;
  if (p_role = 'admin' or v_target_role = 'admin')
     and not public.user_has_org_role(p_organization_id, array['owner']) then
    raise exception 'Somente o proprietário pode administrar funções de administrador.';
  end if;
  update public.organization_members m set role = p_role
  where m.organization_id = p_organization_id and m.user_id = p_user_id;
  return found;
end;
$$;

create or replace function public.remove_organization_member(
  p_organization_id uuid,
  p_user_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_target_role text;
begin
  if not public.user_has_org_role(p_organization_id, array['owner','admin']) then
    raise exception 'Somente proprietário ou administrador pode remover funcionários.';
  end if;
  select m.role into v_target_role from public.organization_members m
  where m.organization_id = p_organization_id and m.user_id = p_user_id;
  if not found or v_target_role = 'owner' or p_user_id = (select auth.uid()) then
    raise exception 'Este membro não pode ser removido.';
  end if;
  if v_target_role = 'admin' and not public.user_has_org_role(p_organization_id, array['owner']) then
    raise exception 'Somente o proprietário pode remover administradores.';
  end if;
  delete from public.organization_members m
  where m.organization_id = p_organization_id and m.user_id = p_user_id;
  return found;
end;
$$;

revoke all on function public.list_organization_members(uuid) from public, anon;
revoke all on function public.create_organization_invitation(uuid,text,text,text) from public, anon;
revoke all on function public.revoke_organization_invitation(uuid) from public, anon;
revoke all on function public.update_organization_member_role(uuid,uuid,text) from public, anon;
revoke all on function public.remove_organization_member(uuid,uuid) from public, anon;
grant execute on function public.list_organization_members(uuid) to authenticated;
grant execute on function public.create_organization_invitation(uuid,text,text,text) to authenticated;
grant execute on function public.revoke_organization_invitation(uuid) to authenticated;
grant execute on function public.update_organization_member_role(uuid,uuid,text) to authenticated;
grant execute on function public.remove_organization_member(uuid,uuid) to authenticated;

create or replace function public.notify_organization_members(
  p_organization_id uuid,
  p_event_key text,
  p_kind text,
  p_title text,
  p_body text,
  p_related_id uuid
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications
    (organization_id, user_id, event_key, kind, title, body, related_id)
  select p_organization_id, m.user_id, p_event_key, p_kind, p_title, p_body, p_related_id
  from public.organization_members m
  where m.organization_id = p_organization_id
  on conflict (event_key, user_id) do nothing;
$$;

create or replace function public.notify_vendeon_whatsapp_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.direction = 'incoming' then
    perform public.notify_org…1215 tokens truncated…elect to authenticated
using (
  user_id = (select auth.uid())
  or vendeon_private.user_has_org_role(organization_id,array['owner','admin'])
);

drop policy if exists invitations_manager_read on public.organization_invitations;
create policy invitations_manager_read on public.organization_invitations
for select to authenticated
using (vendeon_private.user_has_org_role(organization_id,array['owner','admin']));

drop policy if exists notifications_owner_update on public.notifications;
create policy notifications_owner_update on public.notifications
for update to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and vendeon_private.user_has_org_role(organization_id,array['owner','admin','agent','analyst'])
);

drop policy if exists agent_settings_member_read on public.agent_settings;
drop policy if exists agent_settings_manager_insert on public.agent_settings;
drop policy if exists agent_settings_manager_update on public.agent_settings;
create policy agent_settings_member_read on public.agent_settings
for select to authenticated
using (vendeon_private.user_has_org_role(organization_id,array['owner','admin','agent','analyst']));
create policy agent_settings_manager_insert on public.agent_settings
for insert to authenticated
with check (vendeon_private.user_has_org_role(organization_id,array['owner','admin']));
create policy agent_settings_manager_update on public.agent_settings
for update to authenticated
using (vendeon_private.user_has_org_role(organization_id,array['owner','admin']))
with check (vendeon_private.user_has_org_role(organization_id,array['owner','admin']));

drop policy if exists simulated_subscriptions_member_read on public.simulated_subscriptions;
drop policy if exists simulated_subscriptions_manager_insert on public.simulated_subscriptions;
drop policy if exists simulated_subscriptions_manager_update on public.simulated_subscriptions;
create policy simulated_subscriptions_member_read on public.simulated_subscriptions
for select to authenticated
using (vendeon_private.user_has_org_role(organization_id,array['owner','admin','agent','analyst']));
create policy simulated_subscriptions_manager_insert on public.simulated_subscriptions
for insert to authenticated
with check (vendeon_private.user_has_org_role(organization_id,array['owner','admin']));
create policy simulated_subscriptions_manager_update on public.simulated_subscriptions
for update to authenticated
using (vendeon_private.user_has_org_role(organization_id,array['owner','admin']))
with check (vendeon_private.user_has_org_role(organization_id,array['owner','admin']));

-- Remove all-member write/delete rules from the initial CRM migration.
drop policy if exists customers_editor_insert on public.customers;
drop policy if exists customers_editor_update on public.customers;
drop policy if exists member_insert on public.customers;
drop policy if exists member_update on public.customers;
drop policy if exists member_delete on public.customers;
create policy customers_editor_insert on public.customers
for insert to authenticated
with check (vendeon_private.user_has_org_role(organization_id,array['owner','admin','agent']));
create policy customers_editor_update on public.customers
for update to authenticated
using (vendeon_private.user_has_org_role(organization_id,array['owner','admin','agent']))
with check (vendeon_private.user_has_org_role(organization_id,array['owner','admin','agent']));
create policy customers_admin_delete on public.customers
for delete to authenticated
using (vendeon_private.user_has_org_role(organization_id,array['owner','admin']));

create index if not exists notifications_org_created_idx
  on public.notifications(organization_id,created_at desc);
create index if not exists invitations_invited_by_idx
  on public.organization_invitations(invited_by);
create index if not exists invitations_accepted_by_idx
  on public.organization_invitations(accepted_by);

create or replace function vendeon_private.claim_organization_invitation(p_token text,p_user_id uuid,p_user_email text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_invitation public.organization_invitations%rowtype;
begin
  if p_token is null or length(p_token)<40 or length(p_token)>128
     or p_user_id is null or p_user_email is null then
    raise exception 'Convite inválido.';
  end if;
  if (select auth.uid()) is not null and (select auth.uid()) <> p_user_id then
    raise exception 'O convite só pode ser aceito pela conta autenticada.';
  end if;
  select * into v_invitation
  from public.organization_invitations i
  where i.token_hash=extensions.digest(pg_catalog.convert_to(p_token,'UTF8'),'sha256')
  for update;
  if not found then raise exception 'Convite inválido ou expirado.'; end if;
  if pg_catalog.lower(pg_catalog.btrim(p_user_email))<>v_invitation.email then
    raise exception 'Use o mesmo e-mail que recebeu o convite.';
  end if;
  if v_invitation.accepted_at is not null then
    if v_invitation.accepted_by=p_user_id then return v_invitation.organization_id; end if;
    raise exception 'Este convite já foi utilizado.';
  end if;
  if v_invitation.revoked_at is not null or v_invitation.expires_at<=pg_catalog.now() then
    raise exception 'Convite revogado ou expirado.';
  end if;
  insert into public.organization_members(organization_id,user_id,role)
  values(v_invitation.organization_id,p_user_id,v_invitation.role)
  on conflict(organization_id,user_id) do nothing;
  update public.organization_invitations set accepted_at=pg_catalog.now(),accepted_by=p_user_id
  where id=v_invitation.id;
  return v_invitation.organization_id;
end;
$$;

create or replace function vendeon_private.create_organization_invitation(
  p_organization_id uuid,p_email text,p_role text,p_token_hash text
)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_email text:=pg_catalog.lower(pg_catalog.btrim(p_email)); v_id uuid;
begin
  if (select auth.uid()) is null
     or not vendeon_private.user_has_org_role(p_organization_id,array['owner','admin']) then
    raise exception 'Somente proprietário ou administrador pode convidar funcionários.';
  end if;
  if v_email is null or v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     or p_role not in ('admin','agent','analyst')
     or p_token_hash is null or length(p_token_hash)<>64 or p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'Dados do convite inválidos.';
  end if;
  if p_role='admin' and not vendeon_private.user_has_org_role(p_organization_id,array['owner']) then
    raise exception 'Somente o proprietário pode convidar administradores.';
  end if;
  if exists (
    select 1 from public.organization_members m join auth.users u on u.id=m.user_id
    where m.organization_id=p_organization_id and pg_catalog.lower(u.email)=v_email
  ) then raise exception 'Este e-mail já pertence à equipe.'; end if;
  if exists (
    select 1 from public.organization_invitations i
    where i.organization_id=p_organization_id and i.email=v_email
      and i.accepted_at is null and i.revoked_at is null and i.expires_at>pg_catalog.now()
  ) then raise exception 'Já existe um convite ativo para este e-mail.'; end if;
  insert into public.organization_invitations(organization_id,email,role,token_hash,invited_by,expires_at)
  values(p_organization_id,v_email,p_role,pg_catalog.decode(p_token_hash,'hex'),
         (select auth.uid()),pg_catalog.now()+interval '7 days')
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function vendeon_private.revoke_organization_invitation(p_invitation_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_org uuid; v_role text;
begin
  select i.organization_id,i.role into v_org,v_role
  from public.organization_invitations i where i.id=p_invitation_id;
  if v_org is null or not vendeon_private.user_has_org_role(v_org,array['owner','admin']) then
    raise exception 'Convite não encontrado ou sem permissão.';
  end if;
  if v_role='admin' and not vendeon_private.user_has_org_role(v_org,array['owner']) then
    raise exception 'Somente o proprietário pode revogar convite de administrador.';
  end if;
  update public.organization_invitations set revoked_at=pg_catalog.now()
  where id=p_invitation_id and accepted_at is null and revoked_at is null;
  return found;
end;
$$;

create or replace function vendeon_private.update_organization_member_role(
  p_organization_id uuid,p_user_id uuid,p_role text
)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_target_role text;
begin
  if (select auth.uid()) is null
     or not vendeon_private.user_has_org_role(p_organization_id,array['owner','admin'])
     or p_role not in ('admin','agent','analyst') then
    raise exception 'Sem permissão ou função inválida.';
  end if;
  select m.role into v_target_role from public.organization_members m
  where m.organization_id=p_organization_id and m.user_id=p_user_id;
  if not found or v_target_role='owner' or p_user_id=(select auth.uid()) then
    raise exception 'Este membro não pode ser alterado.';
  end if;
  if (p_role='admin' or v_target_role='admin')
     and not vendeon_private.user_has_org_role(p_organization_id,array['owner']) then
    raise exception 'Somente o proprietário pode administrar funções de administrador.';
  end if;
  update public.organization_members m set role=p_role
  where m.organization_id=p_organization_id and m.user_id=p_user_id;
  return found;
end;
$$;

create or replace function vendeon_private.remove_organization_member(p_organization_id uuid,p_user_id uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_target_role text;
begin
  if (select auth.uid()) is null
     or not vendeon_private.user_has_org_role(p_organization_id,array['owner','admin']) then
    raise exception 'Somente proprietário ou administrador pode remover funcionários.';
  end if;
  select m.role into v_target_role from public.organization_members m
  where m.organization_id=p_organization_id and m.user_id=p_user_id;
  if not found or v_target_role='owner' or p_user_id=(select auth.uid()) then
    raise exception 'Este membro não pode ser removido.';
  end if;
  if v_target_role='admin' and not vendeon_private.user_has_org_role(p_organization_id,array['owner']) then
    raise exception 'Somente o proprietário pode remover administradores.';
  end if;
  delete from public.organization_members m
  where m.organization_id=p_organization_id and m.user_id=p_user_id;
  return found;
end;
$$;

create or replace function vendeon_private.list_organization_members(p_organization_id uuid)
returns table(user_id uuid,email text,role text,created_at timestamptz)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not vendeon_private.user_has_org_role(p_organization_id,array['owner','admin']) then
    raise exception 'Somente administradores podem consultar a equipe.';
  end if;
  return query select m.user_id,u.email::text,m.role,m.created_at
  from public.organization_members m join auth.users u on u.id=m.user_id
  where m.organization_id=p_organization_id order by m.created_at,u.email;
end;
$$;

create or replace function vendeon_private.accept_organization_invitation(p_token text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_user_id uuid:=(select auth.uid()); v_email text;
begin
  if v_user_id is null then raise exception 'Entre na conta convidada.'; end if;
  select u.email into v_email from auth.users u where u.id=v_user_id;
  return vendeon_private.claim_organization_invitation(p_token,v_user_id,v_email);
end;
$$;

create or replace function public.accept_organization_invitation(p_token text)
returns uuid language sql security invoker set search_path = ''
as $$ select vendeon_private.accept_organization_invitation($1); $$;
create or replace function public.create_organization_invitation(
  p_organization_id uuid,p_email text,p_role text,p_token_hash text
)
returns uuid language sql security invoker set search_path = ''
as $$ select vendeon_private.create_organization_invitation($1,$2,$3,$4); $$;
create or replace function public.revoke_organization_invitation(p_invitation_id uuid)
returns boolean language sql security invoker set search_path = ''
as $$ select vendeon_private.revoke_organization_invitation($1); $$;
create or replace function public.update_organization_member_role(
  p_organization_id uuid,p_user_id uuid,p_role text
)
returns boolean language sql security invoker set search_path = ''
as $$ select vendeon_private.update_organization_member_role($1,$2,$3); $$;
create or replace function public.remove_organization_member(p_organization_id uuid,p_user_id uuid)
returns boolean language sql security invoker set search_path = ''
as $$ select vendeon_private.remove_organization_member($1,$2); $$;
create or replace function public.list_organization_members(p_organization_id uuid)
returns table(user_id uuid,email text,role text,created_at timestamptz)
language sql stable security invoker set search_path = ''
as $$ select * from vendeon_private.list_organization_members($1); $$;

grant usage on schema vendeon_private to authenticated;
grant execute on function vendeon_private.user_has_org_role(uuid,text[]) to authenticated;
grant execute on function vendeon_private.claim_organization_invitation(text,uuid,text) to authenticated;
grant execute on function vendeon_private.create_organization_invitation(uuid,text,text,text) to authenticated;
grant execute on function vendeon_private.revoke_organization_invitation(uuid) to authenticated;
grant execute on function vendeon_private.update_organization_member_role(uuid,uuid,text) to authenticated;
grant execute on function vendeon_private.remove_organization_member(uuid,uuid) to authenticated;
grant execute on function vendeon_private.list_organization_members(uuid) to authenticated;
grant execute on function vendeon_private.accept_organization_invitation(text) to authenticated;

create or replace function public.bootstrap_vendeon_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_org_id uuid; v_name text; v_token text;
begin
  v_token:=new.raw_user_meta_data->>'organization_invitation_token';
  if v_token is not null and v_token<>'' then
    perform vendeon_private.claim_organization_invitation(v_token,new.id,new.email);
    return new;
  end if;
  v_name:=coalesce(nullif(pg_catalog.btrim(new.raw_user_meta_data->>'company_name'),''),'Minha empresa');
  insert into public.organizations(name) values(v_name) returning id into v_org_id;
  insert into public.organization_members(organization_id,user_id,role) values(v_org_id,new.id,'owner');
  insert into public.agent_settings(organization_id) values(v_org_id);
  insert into public.simulated_subscriptions(organization_id) values(v_org_id);
  return new;
end;
$$;
revoke all on function public.bootstrap_vendeon_user() from public,anon,authenticated;

revoke all on function public._claim_organization_invitation(text,uuid,text) from public,anon,authenticated;
drop function public._claim_organization_invitation(text,uuid,text);
revoke all on function public.user_has_org_role(uuid,text[]) from public,anon,authenticated;
drop function public.user_has_org_role(uuid,text[]);
revoke all on function public.notify_organization_members(uuid,text,text,text,text,uuid) from public,anon,authenticated;

comment on schema vendeon_private is 'Non-exposed, privileged helpers for VENDEON AI.';

-- END migrations/20261205_test_security_hardening.sql


-- BEGIN migrations/20261205_test_fresh_schema_policy_cleanup.sql
-- Keep a fresh schema installation on the same single-policy path as upgrades.
drop policy if exists organization_members_own_read on public.organization_members;

-- END migrations/20261205_test_fresh_schema_policy_cleanup.sql


-- BEGIN migrations/20261205_test_invitation_digest_fix.sql
-- Use the pgcrypto extension schema used by the Supabase test project.
create or replace function vendeon_private.claim_organization_invitation(p_token text,p_user_id uuid,p_user_email text)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_invitation public.organization_invitations%rowtype;
begin
  if p_token is null or length(p_token)<40 or length(p_token)>128
     or p_user_id is null or p_user_email is null then
    raise exception 'Convite inválido.';
  end if;
  if (select auth.uid()) is not null and (select auth.uid()) <> p_user_id then
    raise exception 'O convite só pode ser aceito pela conta autenticada.';
  end if;
  select * into v_invitation
  from public.organization_invitations i
  where i.token_hash=extensions.digest(pg_catalog.convert_to(p_token,'UTF8'),'sha256')
  for update;
  if not found then raise exception 'Convite inválido ou expirado.'; end if;
  if pg_catalog.lower(pg_catalog.btrim(p_user_email))<>v_invitation.email then
    raise exception 'Use o mesmo e-mail que recebeu o convite.';
  end if;
  if v_invitation.accepted_at is not null then
    if v_invitation.accepted_by=p_user_id then return v_invitation.organization_id; end if;
    raise exception 'Este convite já foi utilizado.';
  end if;
  if v_invitation.revoked_at is not null or v_invitation.expires_at<=pg_catalog.now() then
    raise exception 'Convite revogado ou expirado.';
  end if;
  insert into public.organization_members(organization_id,user_id,role)
  values(v_invitation.organization_id,p_user_id,v_invitation.role)
  on conflict(organization_id,user_id) do nothing;
  update public.organization_invitations set accepted_at=pg_catalog.now(),accepted_by=p_user_id
  where id=v_invitation.id;
  return v_invitation.organization_id;
end;
$$;

-- END migrations/20261205_test_invitation_digest_fix.sql


-- BEGIN migrations/20261205_test_asaas_billing.sql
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

-- END migrations/20261205_test_asaas_billing.sql
