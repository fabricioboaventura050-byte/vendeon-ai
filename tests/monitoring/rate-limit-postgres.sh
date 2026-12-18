#!/usr/bin/env bash
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
export PGHOST="${PGHOST:-127.0.0.1}" PGPORT="${PGPORT:-5432}" PGUSER="${PGUSER:-postgres}" PGPASSWORD="${PGPASSWORD:-postgres}" PGDATABASE="${PGDATABASE:-postgres}"

psql -v ON_ERROR_STOP=1 <<'SQL'
do $$ begin
  if not exists(select 1 from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists(select 1 from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
create schema if not exists auth;
create or replace function auth.role() returns text language sql stable as
$$ select nullif(current_setting('request.jwt.claim.role', true),'') $$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.role() to anon, authenticated, service_role;
SQL

psql -v ON_ERROR_STOP=1 -f "$repo_root/migrations/20261210_test_monitoring_rate_limits.sql"
psql -v ON_ERROR_STOP=1 -f "$repo_root/migrations/20261210_test_monitoring_rate_limits.sql"
psql -v ON_ERROR_STOP=1 -f "$repo_root/migrations/20261218_test_intelligence_rate_limit_scope.sql"
psql -v ON_ERROR_STOP=1 -f "$repo_root/migrations/20261218_test_intelligence_rate_limit_scope.sql"

key_hash="aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
export RATE_QUERY="SET request.jwt.claim.role='service_role'; SET ROLE service_role; SELECT allowed FROM public.consume_vendeon_api_rate_limit('${key_hash}','messages_read',5,60);"
results="$(seq 1 20 | xargs -P 20 -n 1 bash -c 'psql -qAt -v ON_ERROR_STOP=1 -c "$RATE_QUERY"')"
allowed="$(printf '%s\n' "$results" | awk '$0 == "t" { n++ } END { print n+0 }')"
blocked="$(printf '%s\n' "$results" | awk '$0 == "f" { n++ } END { print n+0 }')"
[[ "$allowed" == 5 && "$blocked" == 15 ]] || { printf 'CONCURRENCY_FAILURE allowed=%s blocked=%s\n' "$allowed" "$blocked" >&2; exit 1; }

export RATE_QUERY="SET request.jwt.claim.role='service_role'; SET ROLE service_role; SELECT allowed FROM public.consume_vendeon_api_rate_limit('${key_hash}','intelligence_simulation',5,60);"
ai_results="$(seq 1 20 | xargs -P 20 -n 1 bash -c 'psql -qAt -v ON_ERROR_STOP=1 -c "$RATE_QUERY"')"
ai_allowed="$(printf '%s\\n' "$ai_results" | awk '$0 == "t" { n++ } END { print n+0 }')"
ai_blocked="$(printf '%s\\n' "$ai_results" | awk '$0 == "f" { n++ } END { print n+0 }')"
[[ "$ai_allowed" == 5 && "$ai_blocked" == 15 ]] || { printf 'AI_CONCURRENCY_FAILURE allowed=%s blocked=%s\\n' "$ai_allowed" "$ai_blocked" >&2; exit 1; }

if psql -qAt -v ON_ERROR_STOP=1 -c "SET request.jwt.claim.role='authenticated'; SET ROLE authenticated; SELECT * FROM public.consume_vendeon_api_rate_limit('${key_hash}','intelligence_simulation',5,60);" >/dev/null 2>&1; then
  echo "authenticated role unexpectedly invoked the private rate-limit RPC" >&2
  exit 2
fi

psql -qAt -v ON_ERROR_STOP=1 -c "SET request.jwt.claim.role='service_role'; SET ROLE service_role; SELECT * FROM public.consume_vendeon_api_rate_limit('bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb','billing_manager',2,60);" >/dev/null
printf 'PASS: migration replay, atomic concurrent quota (allowed=%s blocked=%s), and role denial\n' "$allowed" "$blocked"
