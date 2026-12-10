-- Distributed fixed-window limiter. Apply only after review, to a disposable
-- database first; this file is not applied to the shared Supabase project.
create schema if not exists vendeon_private;
revoke all on schema vendeon_private from public, anon, authenticated;

create table if not exists vendeon_private.api_rate_limit_windows (
  scope text not null check (scope in ('messages_read', 'billing_manager')),
  key_hash text not null check (key_hash ~ '^[0-9a-f]{64}$'),
  window_start timestamptz not null,
  hit_count integer not null check (hit_count > 0),
  primary key (scope, key_hash, window_start)
);
revoke all on table vendeon_private.api_rate_limit_windows from public, anon, authenticated, service_role;
create index if not exists api_rate_limit_window_start_idx on vendeon_private.api_rate_limit_windows(window_start);

create or replace function public.consume_vendeon_api_rate_limit(
  p_key_hash text,
  p_scope text,
  p_limit integer,
  p_window_seconds integer
)
returns table (allowed boolean, remaining integer, retry_after_seconds integer)
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_window timestamptz;
  v_hits integer;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_key_hash is null or p_key_hash !~ '^[0-9a-f]{64}$'
    or p_scope is null or p_scope not in ('messages_read', 'billing_manager')
    or p_limit is null or p_window_seconds is null
    or p_limit < 1 or p_limit > 10000
    or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'invalid rate-limit contract' using errcode = '22023';
  end if;

  v_window := pg_catalog.date_bin(pg_catalog.make_interval(secs => p_window_seconds), v_now, 'epoch'::timestamptz);
  if pg_catalog.pg_try_advisory_xact_lock(601237771) then
    delete from vendeon_private.api_rate_limit_windows w
     where w.window_start < v_now - interval '1 day';
  end if;

  insert into vendeon_private.api_rate_limit_windows as current_window(scope, key_hash, window_start, hit_count)
  values (p_scope, p_key_hash, v_window, 1)
  on conflict (scope, key_hash, window_start)
  do update set hit_count = current_window.hit_count + 1
  returning hit_count into v_hits;

  return query select
    v_hits <= p_limit,
    greatest(p_limit - v_hits, 0),
    case when v_hits <= p_limit then 0 else greatest(1, ceil(extract(epoch from (v_window + pg_catalog.make_interval(secs => p_window_seconds) - v_now)))::integer) end;
end;
$$;

revoke all on function public.consume_vendeon_api_rate_limit(text, text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_vendeon_api_rate_limit(text, text, integer, integer) to service_role;
