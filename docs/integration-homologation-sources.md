# Sources and scope — temporary integration homologation

Created from integration baseline `62d58e029d7926f37e181cb3ae6e6773c64d9429`.

| Work | Branch | Source SHA | Inclusion |
| --- | --- | --- | --- |
| Work 1 operational | feature/plataforma-operacional-testes | 329432638da9ace7eab2570ce7ade19d474ec8a5 | Included tests, security contract and compatibility docs |
| Work 1 Asaas | feature/asaas-financeiro-sandbox | f451104e3a8b191d31490e803f85049fde69e261 | Included sandbox billing code, tests and prepared migration |
| Work 2 commercial | feature/site-comercial-vendeon-ai | cd9771eaae9bcb0f8d9391cb108b50eaf12fe936 | Included /comercial routes, tests and Preview install config |
| Work 3 Admin | feature/vendeon-admin | 25447a944224cab298b294768ddbcade1f46aee5 | Excluded: ordinary mutations can proceed when audit persistence fails; company status RPC is atomic but does not fix all actions |
| Work 4 WhatsApp | feature/whatsapp-integracao-final | 2e964a19a6d6e1a006a58b59e888e6e2185f657c | Excluded: adapter selects the first membership instead of an explicit tenant; branch is divergent |
| Work 5 Intelligence | feature/vendeon-intelligence | 359b95ebdb1e418fefaa4b51d8e2b78d4e79a474 | Included configuration and mock simulation only; provider execution remains disabled |
| Work 6 VENDEON LAUNCH | not yet available | — | Ready for independent review; this branch is isolated and migrations are not applied |

## Conflict decisions

- Kept the integration baseline `app/page.tsx` unchanged. The commercial site lives under `/comercial`; intelligence remains under `/agentes`. This preserves operational routes while avoiding the competing root-page rewrites.
- Consolidated a single package manifest and lockfile. ESLint remains on 10.x to match Next 16; npm peer warnings are not suppressed and must be evaluated from CI output.
- Renamed newly prepared migrations to a stable order: `20261209_01_asaas_financial_read_restriction.sql`, then `20261209_02_test_vendeon_intelligence.sql`. Neither was executed.
- WhatsApp sending and Admin mutations were not included. No production settings or database were changed.
- AI runtime/provider execution remains disabled; intelligence endpoints are mock simulation and configuration only.

## Validation gates

Unified workflow runs clean install, npm audit, ESLint, TypeScript, contract/unit tests, commercial static tests, Playwright and production build. Any npm peer/deprecation warnings remain visible. Vercel deployment is Preview-only; no promotion or merge is authorized.

## Work 6 handoff

Work 6 should independently check tenant RLS, finance webhook/idempotency, AI-off invariants, admin audit fail-closed behavior, WhatsApp tenant selection/signature/deduplication, migration ordering and backup/recovery before any release candidate.
