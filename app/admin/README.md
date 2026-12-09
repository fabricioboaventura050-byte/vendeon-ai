# VENDEON ADMIN

The `/admin` module reads platform data through server routes. Every route verifies the Supabase access token with Auth and checks the authenticated user ID against the server-only `VENDEON_ADMIN_USER_IDS` allowlist before creating or using a service-role database client. It never trusts editable user metadata or organization role claims.

## Preview-only setup

Set `VENDEON_ADMIN_USER_IDS` to the platform owner's Supabase Auth user UUID, and make `SUPABASE_SERVICE_ROLE_KEY` available to the `feature/vendeon-admin` Preview environment. Keep both out of browser bundles and chat. Existing Supabase URL and publishable key are used only to validate the session. Do not copy a secret from another branch in code.

Administrative tables and reversible company controls are in the repository-root `migrations/20261209_test_vendeon_admin.sql`, matching the module migration layout used by the integration branches. The Work 2 commercial branch has no database migration to order against this change; its files and branch are untouched. The migration has not been applied to the shared test database. The status change and audit record are atomic. Apply it only after a restorable backup is verified and the owner approves that exact database operation.

## Data boundaries

- Financial figures count provider payments marked confirmed/received; test simulations are explicitly identified and never counted as revenue.
- VENDEON INTELLIGENCE telemetry reads `intelligence_usage_events`; AI cost is the Work 5 estimate in USD, not a provider invoice. The AI route remains closed.
- WhatsApp health and recorded usage read Work 4 tables without selecting secrets or calling Meta. Meta-reported cost may be unavailable.
- Notification records are internal to the administrative console. External delivery is disabled. Support entries and commission amounts are administrative records; no payout is executed.
- Suspended companies are blocked from tenant access through the shared membership helper and from the billing API. The legacy WhatsApp webhook also checks suspension; the newer Work 4 service-role routes must adopt this same check when the branches are integrated.
- Admin requests are stored as pending only. Adding an email to the request list cannot grant access; the server allowlist remains the authority.
- Asaas remains Sandbox-only behind its existing disabled-by-default flag. This module does not initiate charges, real messages, or AI runs.
- `.github/workflows/vendeon-admin-validation.yml` runs app checks and applies the financial, security, Work 4, Work 5, and admin migrations to a temporary PostgreSQL service. It never connects to the shared Supabase project.


All administrative writes other than the company-control RPC go through `admin_write_audited_action`. The write and its audit row run in a single PostgreSQL transaction; an audit insert error rolls back the business change. Do not split a critical mutation and its audit into separate Supabase requests. The standalone `writeAudit` helper rejects both PostgREST errors and thrown transport errors.
