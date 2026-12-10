# Handoff para auditoria independente — VENDEON AI

Data: 10/12/2026  
Branch temporária: `feature/vendeon-integracao-homologacao`  
Base preservada: `74238eb949e5793245823cb35822a82c5d4f96cc`

## Fontes revisadas

| Módulo | Head revisado |
| --- | --- |
| VENDEON ADMIN | `d854d9ea2000fd9c91dd5001c915b0bf0a58ec54` |
| WhatsApp multiempresa | `a435487cdafb01691a598c4c8a060c6a47b493fd` |
| Financeiro Asaas Sandbox | `f451104e3a8b191d31490e803f85049fde69e261` |
| Operacional | `329432638da9ace7eab2570ce7ade19d474ec8a5` |
| VENDEON LAUNCH | `73d45d37e3f5e51bd64bc28e9a4d1e0ce77b6dc0` |
| VENDEON INTELLIGENCE | `fb1e9cc42e44b9c785aeaa5a45083b6349cd1b47` (revisado; não importado) |

## Incluído nesta integração

- Painel e APIs do VENDEON ADMIN, funções RPC com auditoria na mesma transação, catálogo de planos e compatibilidade do checkout Sandbox.
- Seleção explícita de empresa, escopo por organização nas telas e rotas WhatsApp, Embedded Signup preparado, idempotência e proteção contra acesso de empresa suspensa.
- Testes de isolamento multiempresa, política Meta e contratos administrativos.
- Scripts e workflows unificados, além dos jobs PostgreSQL descartáveis para validar migrations/RLS sem conexão com Supabase.
- Migrações renomeadas para ordem previsível. **Nenhuma foi executada no Supabase compartilhado.**

## Ordem de migrações para validação descartável

1. `20261209_01_asaas_financial_read_restriction.sql`
2. `20261209_02_whatsapp_cloud_api.sql`
3. `20261209_03_test_vendeon_admin.sql`
4. `20261209_04_test_vendeon_intelligence.sql` (código final do Work 5 segue fora desta integração)

## Bloqueios/limites conhecidos

- WhatsApp permanece sem envio real: `WHATSAPP_SEND_ENABLED` deve continuar diferente de `true`; somente destinatários explicitamente aprovados em eventual teste.
- Financeiro permanece fechado se `ASAAS_SANDBOX_ENABLED` não estiver como `true`; nenhuma cobrança foi solicitada ou criada.
- A execução de IA continua desativada. A versão final do Work 5 foi revisada, mas não foi incorporada nesta rodada.
- A aplicação das migrações no Supabase de testes compartilhado continua pendente de processo autorizado de backup/restauração.
- O Work 6 deve repetir auditoria independente de segurança, migrações, isolamento, dependências e Preview.

## Segurança do pipeline

Os workflows administrativos e WhatsApp foram ajustados para executar somente com o código e as migrations desta branch, em PostgreSQL efêmero. Eles não fazem fetch de código do Work 5 nem conectam ao Supabase compartilhado.
