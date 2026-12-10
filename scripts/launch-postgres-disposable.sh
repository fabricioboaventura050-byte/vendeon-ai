#!/usr/bin/env bash
set -euo pipefail
: "${PGHOST:=127.0.0.1}" "${PGPORT:=5432}" "${PGUSER:=postgres}" "${PGPASSWORD:=postgres}"
: "${POSTGRES_CLIENT_IMAGE:=postgres:17}"
export PGHOST PGPORT PGUSER PGPASSWORD
integration_root="${1:?integration checkout required}"
migration_list="${2:?migration list required}"
repo_root="${3:-.}"
db="vendeon_launch_test"
restore_db="vendeon_launch_restore"
cleanup() {
  dropdb --if-exists "$restore_db" >/dev/null 2>&1 || true
  dropdb --if-exists "$db" >/dev/null 2>&1 || true
  rm -f "${RUNNER_TEMP:-/tmp}/vendeon-launch-synthetic.dump"
}
trap cleanup EXIT
dropdb --if-exists "$db" >/dev/null
createdb "$db"
psql -v ON_ERROR_STOP=1 -d "$db" <<'SQL'
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create schema extensions;
create table auth.users(
  id uuid primary key,
  email text unique,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);
create extension if not exists pgcrypto with schema extensions;
create or replace function auth.uid() returns uuid language sql stable as
$$ select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid $$;
create or replace function auth.role() returns text language sql stable as
$$ select nullif(current_setting('request.jwt.claim.role', true),'') $$;
grant usage on schema auth to authenticated, anon, service_role;
grant execute on function auth.uid(), auth.role() to authenticated, anon, service_role;
SQL
schema_warning=0
schema_file="$integration_root/schema.sql"
if head -n 1 "$schema_file" | grep -q '^Warning: truncated output'; then
  echo "::warning::Work 2 schema.sql begins with a tool truncation warning; the disposable test strips only the three wrapper lines to continue independent migration checks."
  sed '1,3d' "$schema_file" > "${RUNNER_TEMP:-/tmp}/vendeon-launch-schema.sql"
  schema_file="${RUNNER_TEMP:-/tmp}/vendeon-launch-schema.sql"
  schema_warning=1
fi
psql -v ON_ERROR_STOP=1 -d "$db" -f "$schema_file"
while IFS= read -r migration; do
  printf 'APPLY %s\n' "$migration"
  psql -v ON_ERROR_STOP=1 -d "$db" -f "$migration"
done < "$migration_list"
psql -v ON_ERROR_STOP=1 -d "$db" -f "$repo_root/tests/launch/disposable-access-control.sql"
printf '\nREPLAYING ALL MIGRATIONS FOR IDEMPOTENCY\n'
while IFS= read -r migration; do
  printf 'REPLAY %s\n' "$migration"
  psql -v ON_ERROR_STOP=1 -d "$db" -f "$migration"
done < "$migration_list"
# Synthetic-only backup/restore: no shared project dump or credentials are used.
dump_file="${RUNNER_TEMP:-/tmp}/vendeon-launch-synthetic.dump"
docker run --rm --network host \
  -e PGHOST -e PGPORT -e PGUSER -e PGPASSWORD \
  -v "${RUNNER_TEMP:-/tmp}:${RUNNER_TEMP:-/tmp}" \
  "$POSTGRES_CLIENT_IMAGE" \
  pg_dump --format=custom --no-owner --no-acl --file="$dump_file" "$db"
docker run --rm --network host \
  -v "${RUNNER_TEMP:-/tmp}:${RUNNER_TEMP:-/tmp}" \
  "$POSTGRES_CLIENT_IMAGE" pg_restore --list "$dump_file" >/dev/null
createdb "$restore_db"
docker run --rm --network host \
  -e PGHOST -e PGPORT -e PGUSER -e PGPASSWORD \
  -v "${RUNNER_TEMP:-/tmp}:${RUNNER_TEMP:-/tmp}" \
  "$POSTGRES_CLIENT_IMAGE" \
  pg_restore --exit-on-error --no-owner --no-acl --dbname="$restore_db" "$dump_file"
source_counts="$(psql -At -d "$db" -c "select (select count(*) from public.organizations)||':'||(select count(*) from public.customers)||':'||(select count(*) from public.billing_contracts)||':'||(select count(*) from public.intelligence_agents)")"
restored_counts="$(psql -At -d "$restore_db" -c "select (select count(*) from public.organizations)||':'||(select count(*) from public.customers)||':'||(select count(*) from public.billing_contracts)||':'||(select count(*) from public.intelligence_agents)")"
[[ "$source_counts" == "$restored_counts" ]] || { echo "RESTORE_MISMATCH source=$source_counts restored=$restored_counts" >&2; exit 30; }
printf 'PASS: disposable PostgreSQL migration replay and synthetic backup restore (%s)\n' "$restored_counts"
if [[ "$schema_warning" == 1 ]]; then
  echo "BLOCKER: integration schema.sql contains a non-SQL tool warning; Work 2 must repair the source file before fresh-schema homologation." >&2
  exit 22
fi
