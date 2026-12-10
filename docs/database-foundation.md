# Database foundation — roteiro de instalação reproduzível

Esta branch foi criada a partir do commit integrado mais recente observado do Work 2: `6439298287259c0ebbdb4678b0812d63741fa5f7`. Ela não altera a branch de integração.

## Commits consultados

| Escopo | Branch/commit consultado |
|---|---|
| Work 1 — financeiro Sandbox e contratos Asaas | `feature/asaas-financeiro-sandbox` — `f451104e3a8b191d31490e803f85049fde69e261` |
| Work 2 — integração atual usada como base | `feature/vendeon-integracao-homologacao` — `6439298287259c0ebbdb4678b0812d63741fa5f7` |
| Work 3 — VENDEON ADMIN e planos | `feature/vendeon-admin` — `d854d9ea2000fd9c91dd5001c915b0bf0a58ec54` |
| Work 4 — WhatsApp | `feature/whatsapp-integracao-final` — `a435487cdafb01691a598c4c8a060c6a47b493fd` |
| Work 5 — VENDEON INTELLIGENCE | `feature/vendeon-intelligence` — `6247210c598bc5410618320d82f2fb0d7031ac43` |
| Work 6 — VENDEON LAUNCH (auditoria) | `feature/vendeon-launch` — `6c9aa54a46ad2c7689a977639222f07fbe420db1` |

No HEAD integrado consultado, os arquivos financeiros, administrativos, WhatsApp e Intelligence correspondem aos conteúdos das migrations definitivas dos Works; a migration de WhatsApp usa o nome padronizado `20261209_02_...`, Admin `_03_`, Intelligence `_04_`. A migração de hardening integrada contém o `DROP POLICY customers_admin_delete` adicional que torna a recriação de policy segura; o coletor do Work 2 reconhece e verifica essa diferença específica.

Atualização consultada antes deste handoff: o ticket #6 do Work 6 solicita auditoria do commit integrado `af279960c103f830a7aed0ab7680301844e42182`. O Work 2 registra que o `schema.sql` veio do snapshot canônico do WhatsApp e que o harness de PostgreSQL 17, replay e backup/restauração sintéticos passou nesse SHA. A auditoria independente completa do Work 6 ainda está solicitada no ticket. Esta branch de fundação, por sua vez, deriva de `6439298287259c0ebbdb4678b0812d63741fa5f7` e prepara a cadeia alternativa que começa nas seis migrações históricas recuperadas; não altera nem substitui o caminho atual do Work 2.

## Ordem versionada do replay

| Ordem | Arquivo | Fonte |
|---:|---|---|
| 1 | `20261204012609_test_whatsapp_messages_locked.sql` | SQL original de `schema_migrations.statements` |
| 2 | `20261204205128_test_multi_tenant_foundation.sql` | SQL original de `schema_migrations.statements` |
| 3 | `20261204210704_crm_roles_and_signup_bootstrap_test.sql` | SQL original de `schema_migrations.statements` |
| 4 | `20261204210740_revoke_bootstrap_rpc_execute_test.sql` | SQL original de `schema_migrations.statements` |
| 5 | `20261204211032_organization_whatsapp_settings_policy_test.sql` | SQL original de `schema_migrations.statements` |
| 6 | `20261204212845_products_created_at_for_crm_test.sql` | SQL original de `schema_migrations.statements` |
| 7 | `20261204_test_commercial_features.sql` | Work 1 operacional |
| 8 | `20261205_test_asaas_billing.sql` | Work 1 financeiro |
| 9 | `20261205_test_fresh_schema_policy_cleanup.sql` | Work 1 / schema |
| 10 | `20261205_test_invitation_digest_fix.sql` | Work 1 / convite |
| 11 | `20261205_test_security_hardening.sql` | Work 1 / segurança |
| 12 | `20261209_01_asaas_financial_read_restriction.sql` | Work 1 financeiro |
| 13 | `20261209_02_whatsapp_cloud_api.sql` | Work 4 |
| 14 | `20261209_03_test_vendeon_admin.sql` | Work 3 |
| 15 | `20261209_04_test_vendeon_intelligence.sql` | Work 5 |
| 16 | `20261210_01_asaas_created_by_index.sql` | Correção preparada do advisory |

Os seis primeiros SQLs vieram da coluna `statements` do Supabase de testes em ordem de versão; a comparação dos arquivos foi byte a byte. Os arquivos recuperados permanecem iguais à fonte. Os valores de `rollback` estavam nulos. A migração do índice é uma preparação nova, explícita e idempotente; não foi aplicada ao banco.

## Bootstrap e erro de claim

O relatório antigo do Work 6 encontrou o texto de aviso de truncamento e falha de sintaxe em `claim_organization_invitation`. A versão integrada solicitada para reauditoria, `af279960c103f830a7aed0ab7680301844e42182`, remove o aviso e usa o snapshot canônico do WhatsApp, com a função `public._claim_organization_invitation(text,uuid,text)` e a interface `public.accept_organization_invitation(text)`. O Work 2 informa que a instalação/replay e o backup sintético passaram em PostgreSQL 17 nesse SHA; o Work 6 ainda deve confirmar independentemente. O harness desta branch não foi executado aqui: não há `psql`/Docker neste executor.

O snapshot `schema.sql` é testado isoladamente. A cadeia de migrations é instalada em outro banco limpo com apenas papéis/schemas/funções mínimos de compatibilidade Supabase; o harness não aplica o snapshot antes das migrations, evitando duplicação de tabelas/policies.

## Conflitos identificados e resolução na sequência

- A migration `20261204012609` cria `public.whatsapp_messages`; a seguinte associa cada registro a uma organização. A migration final do Work 4 introduz o modelo de contas/conversas e aplica suas próprias políticas. A ordem fundacional precede a do Work 4.
- As seis migrations recuperadas criam a base de `organizations`, `organization_members`, `customers` e `products`. Os módulos posteriores estendem essas tabelas, por exemplo o Intelligence acrescenta estoque a `products`; o harness começa de base vazia e executa a ordem inteira uma vez.
- `bootstrap_vendeon_user` é definido no bootstrap CRM e redefinido pelas migrations comerciais/de hardening. A definição mais recente implementa o fluxo de convite, e o acesso de execução é revogado a papéis comuns. O helper de convite é substituído pelo digest SHA-256; `accept_organization_invitation` é a interface autenticada.
- Policies de convites, notificações, configurações de agentes, assinaturas simuladas e clientes são removidas e recriadas pelo hardening. O coletor do Work 2 reconhece guardas `DROP POLICY IF EXISTS` verificadas por allowlist: cinco grupos na migration comercial e as policies `customers_admin_delete` e `organization_members_visible_read` na migration de hardening.
- A policy original de leitura financeira permitia membros da empresa; a migration `20261209_01` a substitui por owner/admin. A validação executável verifica que agente/analista não leem contratos e que tabelas internas de pagamento continuam sem grants de SELECT.
- `schema.sql` representa outro caminho de bootstrap. Aplicá-lo antes da cadeia migratória duplica objetos e distorce o teste; o harness valida o snapshot num banco e as migrations noutro.

## Conflitos e política de replay

- A migration comercial de 04/12 cria policies que a migration de hardening de 05/12 remove/substitui. A ordem inicial é obrigatória. O Work 2 preparou guardas de bootstrap/replay validadas por hash; esta branch mantém os SQLs fontes recuperados sem editar o histórico.
- As funções de convite/bootstrap são substituídas gradualmente com `CREATE OR REPLACE`; a versão hardening é a final.
- A migration Asaas inicial cria policies para membros; a migration `20261209_01` as restringe a owner/admin e precisa continuar por último em relação àquela migration.
- As seis migrations fundacionais são SQL históricos exatos e não são todas seguras para reaplicar diretamente. A migration comercial também contém `CREATE POLICY` sem `DROP POLICY` prévio. O replay harness não altera esses arquivos históricos: aplica cada versão uma vez e só repete as migrations com replay seguro listado no script. Em operação, a tabela de histórico do Supabase impede reexecução da mesma versão.
- A migration `20261210_01` adiciona índice à FK `billing_contracts.created_by`; não remove índices existentes.
- Migração de cobrança usa planos com IDs `Inicial`, `Profissional`, `Empresarial`; VENDEON ADMIN semeia os preços base R$ 59,90 / R$ 129,90 / R$ 249,90. O teste de contrato confirma os valores. O checkout atualizado do Admin deve continuar sendo canônico, pois lê o valor vigente de `admin_plans` no servidor.
- Tabelas financeiras internas continuam sem grants de leitura para `authenticated`; contratos/pagamentos ficam em RLS owner/admin. O teste usa dois tenants, agente, proprietário e usuário multiempresa.
- IA e cobrança continuam desativadas, e o harness usa somente dados sintéticos.

## Executar em PostgreSQL descartável local

Use uma instância PostgreSQL local descartável. O script recusa host diferente de localhost e exige confirmação explícita `VENDEON_DISPOSABLE=YES`; cria nomes de banco exclusivos do processo e os remove ao terminar:

```bash
VENDEON_DISPOSABLE=YES PGHOST=127.0.0.1 PGPORT=5432 PGUSER=postgres bash scripts/database-foundation-disposable.sh
```

Não passe URL Supabase, chave de serviço ou credencial remota. Esse teste faz um backup sintético local e restaura em outro banco descartável. Nenhum workflow do GitHub foi disparado nesta etapa.
