-- Move privileged helpers out of the exposed API schema and close overly broad CRM policies.
create schema if not exists vendeon_private;
revoke all on schema vendeon_private from public, anon;
grant usage on schema vendeon_private to authenticated;

create or replace function vendeon_private.user_has_org_role(p_organization_id uuid, p_roles text[])
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = p_organization_id
      and m.user_id = (select auth.uid())
      and m.role = any(p_roles)
  );
$$;
revoke all on function vendeon_private.user_has_org_role(uuid,text[]) from public, anon;
grant execute on function vendeon_private.user_has_org_role(uuid,text[]) to authenticated;

drop policy if exists organization_members_manager_read on public.organization_members;
drop policy if exists own_membership on public.organization_members;
drop policy if exists organization_members_visible_read on public.organization_members;
create policy organization_members_visible_read on public.organization_members
for select to authenticated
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
drop policy if exists customers_admin_delete on public.customers;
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
