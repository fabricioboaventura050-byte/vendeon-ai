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
