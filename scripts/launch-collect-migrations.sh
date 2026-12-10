#!/usr/bin/env bash
set -euo pipefail
integration_root="${1:?integration checkout required}"
output_dir="${2:?persistent output directory required}"
shift 2
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/files" "$output_dir"
canonical_name() {
  case "$(basename "$1")" in
    20261209_asaas_financial_read_restriction.sql|20261209_01_asaas_financial_read_restriction.sql) echo 20261209_01_asaas_financial_read_restriction.sql ;;
    20261209_whatsapp_cloud_api.sql|20261209_02_whatsapp_cloud_api.sql) echo 20261209_02_whatsapp_cloud_api.sql ;;
    20261209_test_vendeon_admin.sql|20261209_03_test_vendeon_admin.sql) echo 20261209_03_test_vendeon_admin.sql ;;
    20261209_test_vendeon_intelligence.sql|20261209_02_test_vendeon_intelligence.sql|20261209_04_test_vendeon_intelligence.sql) echo 20261209_04_test_vendeon_intelligence.sql ;;
    *) basename "$1" ;;
  esac
}
for root in "$integration_root" "$@"; do
  [[ -d "$root/migrations" ]] || continue
  while IFS= read -r -d '' file; do
    name="$(canonical_name "$file")"
    digest="$(sha256sum "$file" | cut -d ' ' -f1)"
    if [[ -f "$tmp/files/$name" ]]; then
      prior="$(sha256sum "$tmp/files/$name" | cut -d ' ' -f1)"
      if [[ "$prior" != "$digest" ]]; then
        # The integrated commercial migration adds DROP guards only for policies
        # recreated by schema.sql before migration replay. Strip this explicit
        # allowlist to require byte-identical module source otherwise.
        if [[ "$name" == "20261204_test_commercial_features.sql" ]] &&
          [[ "$(sed -E \
            -e '/^drop policy if exists invitations_manager_read on public\.organization_invitations;$/d' \
            -e '/^drop policy if exists notifications_owner_(read|update) on public\.notifications;$/d' \
            -e '/^drop policy if exists agent_settings_(member_read|manager_insert|manager_update) on public\.agent_settings;$/d' \
            -e '/^drop policy if exists simulated_subscriptions_(member_read|manager_insert|manager_update) on public\.simulated_subscriptions;$/d' \
            -e '/^drop policy if exists customers_editor_(insert|update) on public\.customers;$/d' \
            "$tmp/files/$name" | sha256sum | cut -d ' ' -f1)" == "$digest" ]]; then
          printf 'MIGRATION_COMPATIBILITY_PATCH: %s (bootstrap replay policy guards)\n' "$name" >&2
        elif
        # The integrated security migration adds one idempotency guard absent in its source.
        # Verify that removing exactly this line restores byte-identical source content.
          [[ "$name" == "20261205_test_security_hardening.sql" ]] &&
          [[ "$(sed '/^drop policy if exists customers_admin_delete on public.customers;$/d' "$tmp/files/$name" | sha256sum | cut -d ' ' -f1)" == "$digest" ]]; then
          printf 'MIGRATION_COMPATIBILITY_PATCH: %s (idempotent policy replace)\n' "$name" >&2
        else
          printf 'MIGRATION_CONFLICT: %s differs between integration and source snapshots (%s)\n' "$name" "$file" >&2
          exit 20
        fi
      fi
    else
      cp "$file" "$tmp/files/$name"
    fi
  done < <(find "$root/migrations" -maxdepth 1 -type f -name '*.sql' -print0 | sort -z)
done
required=(
  20261204_test_commercial_features.sql
  20261205_test_asaas_billing.sql
  20261205_test_fresh_schema_policy_cleanup.sql
  20261205_test_invitation_digest_fix.sql
  20261205_test_security_hardening.sql
  20261209_01_asaas_financial_read_restriction.sql
  20261209_02_whatsapp_cloud_api.sql
  20261209_03_test_vendeon_admin.sql
  20261209_04_test_vendeon_intelligence.sql
)
for name in "${required[@]}"; do
  if [[ ! -f "$tmp/files/$name" ]]; then
    printf 'MISSING_REQUIRED_MIGRATION: %s\n' "$name" >&2
    exit 21
  fi
done
find "$output_dir" -maxdepth 1 -type f -name '*.sql' -delete
cp "$tmp/files/"*.sql "$output_dir/"
find "$output_dir" -maxdepth 1 -type f -name '*.sql' -print | sort
