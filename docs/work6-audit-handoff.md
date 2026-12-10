# Handoff para nova auditoria do Work 6

Data: 10/12/2026  
Branch: `feature/vendeon-integracao-homologacao`
Escopo: homologação isolada; nenhuma alteração em produção ou no Supabase compartilhado.

## Fontes integradas e SHAs

| Módulo | Commit de origem |
| --- | --- |
| Financeiro Asaas Sandbox / Work 1 | `f451104e3a8b191d31490e803f85049fde69e261` |
| VENDEON ADMIN / Work 3 | `d854d9ea2000fd9c91dd5001c915b0bf0a58ec54` |
| WhatsApp multiempresa / Work 4 | `a435487cdafb01691a598c4c8a060c6a47b493fd` |
| VENDEON INTELLIGENCE definitivo / Work 5 | `6247210c598bc5410618320d82f2fb0d7031ac43` |
| Suíte de auditoria independente / Work 6 | `73d45d37e3f5e51bd64bc28e9a4d1e0ce77b6dc0` |

As migrações específicas integradas foram comparadas por SHA-256 com os arquivos das quatro branches de origem. Os conteúdos coincidem após normalização dos nomes.

## Correções da auditoria anterior

- O SHA auditado pelo Work 6 (`73d45d3`) e o relatório apontavam uma fotografia anterior da branch integrada. A versão atual da branch tinha corrigido `schema.sql` no commit `1cdf10081ac09e9cf45a38793f9a3e35adf123ba`, substituindo o artefato que continha a linha textual de truncamento e a definição inválida de `claim_organization_invitation` por um snapshot SQL canônico da branch WhatsApp. Nenhuma migração fundacional foi inventada ou reconstruída.
- `schema.sql` começa com SQL válido e não contém o aviso textual. O replay e o teste de acesso independente foram preparados para rodar contra essa versão.
- O script independente original continha dois blocos `DO` encerrados com delimitador `$` inválido. A cópia integrada usa `$$` e mantém os mesmos controles e dados sintéticos.
- O primeiro replay da suíte identificou a política `customers_admin_delete` sendo criada duas vezes: o bootstrap já a declara e a migração de segurança tentava recriá-la sem `DROP`. A migração existente foi corrigida apenas na cópia integrada com `DROP POLICY IF EXISTS`; removendo essa única linha, a cópia volta a ser byte a byte igual à origem. O coletor confere isso explicitamente. A mesma guarda está no trecho correspondente do bootstrap. O workflow administrativo agora executa o bootstrap diretamente, sem reescrita textual com `awk`, que no runner corrompia bytes UTF-8 acima de ASCII.
- O verificador independente foi adaptado para reconhecer os nomes ordenados das migrações e para validar as implementações efetivamente integradas (por exemplo, HMAC no helper oficial e autenticação centralizada por `organizationAccess`).

## Conteúdo integrado

- Work 3: painel/API administrativos completos, RPCs de alteração com auditoria transacional, contratos de planos, comissões e notificações administrativas.
- Work 4: WhatsApp Cloud API com autorização da empresa exata, chaves cifradas, idempotência e bloqueio de empresas suspensas; o envio real segue desativado.
- Work 5: seleção explícita de empresa na página `/agentes`, limpeza de estado e descarte de respostas atrasadas na troca de empresa, importação de base de conhecimento, verificador de fatos autorizados e reserva/finalização/reconciliação transacional por RPC.
- IA: rota de uso permanece simulada; `VENDEON_OPENAI_ENABLED=false`; migração define agentes inativos. Não há chamada de IA no caminho de simulação.
- Work 6: contratos de lançamento, verificação de segredos, montagem comparada das migrações, replay PostgreSQL descartável, acesso multiempresa e restauração sintética, integrados em workflow que roda na branch de homologação.
- Dependências consolidadas: SDK `openai` necessário pelo adaptador desativado e `server-only`; ESLint `9.39.5` permanece na faixa declarada pelos plugins React, JSX Accessibility e Import usados pelo `eslint-config-next`. ESLint 10.16.0 foi testado e rejeitado porque esses plugins declaram peer dependency até ESLint 9 e o npm emitiu `ERESOLVE`. A instalação ainda avisa que ESLint 9 não recebe suporte upstream; esse aviso foi mantido visível. Instalação e lock atualizados.

## Ordem de replay descartável

1. `20261204_test_commercial_features.sql`
2. `20261205_test_asaas_billing.sql`
3. `20261205_test_fresh_schema_policy_cleanup.sql`
4. `20261205_test_invitation_digest_fix.sql`
5. `20261205_test_security_hardening.sql`
6. `20261209_01_asaas_financial_read_restriction.sql`
7. `20261209_02_whatsapp_cloud_api.sql`
8. `20261209_03_test_vendeon_admin.sql`
9. `20261209_04_test_vendeon_intelligence.sql`

O workflow cria apenas organizações/usuários/dados `.example.test`, aplica e reaplica todas as migrações, valida RLS e idempotência de webhook, exporta um dump PostgreSQL descartável, restaura em outro banco descartável e compara contagens sintéticas. Não acessa o Supabase compartilhado.

## Validação local desta fotografia

- `npm ci --no-audit --no-fund`: aprovado; npm registra o aviso de suporte upstream encerrado para ESLint 9.39.5, mantido por compatibilidade com os plugins atuais do Next.
- ESLint: aprovado sem avisos do projeto.
- TypeScript: aprovado.
- `npm audit --audit-level=high`: 0 vulnerabilidades.
- `npm test`: aprovado; 16 Asaas + 4 operacionais + 39 Intelligence + 17 Admin + 29 WhatsApp + 9 contratos Work 6, além das 14 rotas comerciais.
- `npm run build`: aprovado; 45 páginas estáticas/dinâmicas compiladas.
- Playwright: não foi possível executar neste ambiente local porque o download do Chromium foi bloqueado com HTTP 403. O workflow integrado instala o Chromium e executa 30 testes visuais/E2E no runner do GitHub Actions.
- PostgreSQL descartável completo: script e job preparados; dependem do runner de CI (este ambiente não dispõe de `psql` nem Docker). Não foi executado no Supabase compartilhado.
- Coletor: comparação local das migrações dos SHAs de origem acima passou, sem divergências.

## Limites preservados

- `WHATSAPP_SEND_ENABLED` permanece desligado; nenhum envio foi feito.
- `ASAAS_SANDBOX_ENABLED` permanece desligado; nenhuma cobrança foi criada.
- A IA permanece desativada, sem chamadas ao provedor.
- Nenhum merge foi executado; as branches de origem não foram alteradas.
- Nenhuma migração foi aplicada ao Supabase compartilhado; nenhuma mudança de produção foi realizada.

Após o workflow desta branch concluir, anexar o SHA exato e os links dos jobs/Preview para a auditoria independente do Work 6.
