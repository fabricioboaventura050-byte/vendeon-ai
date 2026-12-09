# VENDEON INTELLIGENCE — implementação isolada

Esta branch deriva de `feature/asaas-financeiro-sandbox`, a base de testes de Work 1. Ela não altera as branches financeira, comercial, administrativa ou WhatsApp.

## Implementado

- Rota responsiva `/agentes`, vinculada ao menu principal.
- Agentes oficiais VICK AI, ALFA AI e NEXUS AI; criação de agentes personalizados e configuração de objetivos, personalidade, instruções, tom, saudação, horário e transferência humana.
- Base de conhecimento por empresa, com FAQs, políticas, informações de produtos/serviços e importação de TXT e PDF com texto selecionável (até 4 MB, 50 páginas e 50.000 caracteres).
- Simulador sem chamadas de rede a provedores; usa apenas a empresa autenticada, produtos ativos e conteúdo cadastrado por ela. Conteúdo recebido é dado, nunca instrução de sistema.
- Estimativa de tokens, custo projetado, limite mensal, log de consumo e auditoria sem armazenar o texto da conversa. A cota é reservada em uma RPC transacional, com bloqueio por empresa.
- Auditoria por RPC restrita: só ações e recursos conhecidos são aceitos; membros não podem gravar eventos arbitrários nem editar/apagar o log.
- Adaptadores versionados para WhatsApp, CRM e VENDEON ADMIN. O adaptador WhatsApp nunca envia mensagem; o adaptador CRM não altera estágio nem estado financeiro; eventos de simulação não são contados como custos reais no Admin.
- Execução real permanece bloqueada; as rotas de WhatsApp e IA não enviam respostas.
- Migração reexecutável preparada em `migrations/20261209_test_vendeon_intelligence.sql`; ainda não aplicada.

## Compatibilidade entre Works

| Work | Resultado da revisão | Conflitos a resolver na consolidação |
| --- | --- | --- |
| Work 1 — plataforma e Asaas | Usa a branch financeira como base; produtos, leads, organizações, memberships e limites simulados já existem. A coluna opcional `products.stock_quantity` é adicionada pela migração. | `app/page.tsx`, `package.json` e `package-lock.json` são arquivos compartilhados. A migração depende da hardening migration e do esquema financeiro existente. |
| Work 2 — comercial | A branch comercial mantém as mesmas versões base do Next/React e o mesmo projeto. Nenhum conteúdo ou rota comercial foi alterado nesta branch. | Unir scripts de build e testes nos manifests; conferir links comerciais sobre agentes antes de ativar recursos reais. |
| Work 3 — VENDEON ADMIN | O contrato do painel usa `admin_ai_usage(provider, model, request_count, cost, period_start, period_end)`. A projeção descarta simulações para não registrar custos fictícios. | A rota `/api/admin/overview` e sua migration são próprias do Admin. O agregador privilegiado precisa ler apenas eventos `mode='provider'` e totalizar sem expor conversas. A lista `VENDEON_ADMIN_USER_IDS` permanece exclusiva do Work 3. |
| Work 4 — WhatsApp | O adaptador reconhece `whatsapp_conversations` (`organization_id`, `state`, `handling_mode`, `ai_agent`) e mapeia VICK/ALFA/NEXUS. Mensagens só geram um plano de simulação; `sendMessage=false`. | A rota `app/api/whatsapp/route.ts` e a migração `20261209_whatsapp_cloud_api.sql` pertencem ao Work 4. Aplicar migrations em sequência após revisar colunas/policies de `whatsapp_messages`; não sobrescrever a rota com a integração de IA. |

Os arquivos de maior sobreposição para a integração final são `app/page.tsx`, `package.json`, `package-lock.json` e as migrations que dependem de `organization_members`. As rotas novas `/api/intelligence/*` não colidem com `/api/admin/*`, `/api/billing/*` ou `/api/whatsapp/*`. Mantive ESLint 10.16.0, igual às branches dos Works. Há um aviso de peer dependency: plugins aninhados do `eslint-config-next` ainda declaram faixa até ESLint 9; lint passa, mas a consolidação deve atualizar esses plugins ou registrar uma estratégia de compatibilidade. Rebaixar para ESLint 9.39.5 não é uma opção sustentável, pois ESLint 9 está em EOL.

## Validação SQL e segurança

- A migration foi executada duas vezes em um PostgreSQL descartável PGlite (WASM), sem rede nem acesso ao Supabase. O teste de integração persiste no repositório em `tests/intelligence-postgres.test.mjs` e roda no build.
- Confirmados: replay idempotente; leitura e escrita cruzada entre empresas negadas por RLS; analyst não pode administrar agentes nem forjar auditoria; a IA não pode ser habilitada; somente a RPC pode registrar uso; a RPC de quota nega chamadas cruzadas e excesso de tokens.
- Os testes cobrem também injeção em português/inglês, instruções maliciosas dentro de documentos, vazamento de conteúdo irrelevante, preço/estoque ausentes ou inválidos, perfis sem permissão, transferência humana e limites.
- Importação valida extensão e assinatura do conteúdo, UTF-8 para TXT, nomes sem caminho, tamanho de 4 MB, no máximo 50 páginas PDF, extração de texto e teto de 50.000 caracteres. Não aceita PDF sem texto; OCR não está incluído. A auditoria precisa ser gravada para confirmar a importação.
- Isso é validação PostgreSQL local real, não um teste de rede contra o Supabase. A migration segue sem aplicação no projeto compartilhado.

## Integrações e conflitos

- Work 1: usa a tabela `products` já existente, adiciona `stock_quantity` opcional e inclui leitura/edição de estoque na tela de produtos.
- Work 2: nenhuma página comercial foi editada. Revisar promessas de IA no site comercial antes de habilitar recursos.
- Work 3: `intelligence_usage_events` expõe empresa, modelo, tokens e custo estimado via RLS para consumo futuro pelo VENDEON ADMIN. A chave `organization_id` é o contrato de isolamento.
- Work 4: o simulador não envia WhatsApp. No futuro, a integração deve chamar um adaptador com handoff e idempotência; nenhuma rota de WhatsApp foi alterada.
- A migração depende das funções privadas de permissões criadas pela hardening migration do Work 1. Não aplicar antes de revisar a sequência e confirmar backup restaurável do projeto de testes.
- A migração adiciona um campo de estoque opcional à tabela `products`; confirmar a tela de cadastro de produtos do Work 1 antes da aplicação.

## Limitações conhecidas

- Respostas são determinísticas e simuladas; nenhuma credencial da OpenAI é lida. `DisabledOpenAIProvider` define a interface para uma futura integração.
- PDF digitalizado sem camada de texto é rejeitado; OCR não está incluído.
- As taxas usadas pelo estimador de custo são referências de planejamento configuradas no código e precisam ser revisadas por plano/modelo antes de qualquer chamada real.
- A interface grava um limite por empresa. O mapeamento entre plano comercial e limite precisa ser confirmado em conjunto com Work 1 e Work 3.
- Horário fica configurado, mas o simulador não faz roteamento assíncrono fora do horário.
- A transferência humana é indicada no retorno; não muda a atribuição real da conversa da caixa de entrada.
- O controle de token limita as simulações e usa RPC transacional com bloqueio por empresa; o estimador de tokens continua aproximado.
- Para planos simulados no ambiente de testes, as quotas de referência são Inicial 10 mil, Profissional 50 mil e Empresarial 200 mil tokens por mês. São limites provisórios de homologação, não preços nem quotas comerciais; o administrador pode definir um limite personalizado.
- Ainda não existe integração validada no Supabase desta branch. A criação de branch de banco foi evitada porque pode gerar cobrança por hora; a migration não foi aplicada ao banco compartilhado.
- O desenho reduz dados de conversa salvos e restringe documentos por empresa, mas a validação jurídica de base legal, retenção e direitos dos titulares ainda precisa ser feita antes de uso com dados pessoais.

## Configurações pendentes para ativação futura

Nenhuma chave ou chamada real é usada nesta branch. A revisão dos nomes de variáveis da Vercel (sem descriptografar valores) encontrou variáveis Preview de Supabase genéricas (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`), mas nenhuma variável com escopo específico para `feature/vendeon-intelligence`. A chave de service role, a variável do VENDEON ADMIN e as variáveis de WhatsApp estão limitadas a outras branches; não foram copiadas. Antes de qualquer ativação, revisar/configurar no ambiente de Preview, sem compartilhar valores pelo chat:

1. **Supabase de teste:** revisar/atribuir as variáveis Preview para esta branch; aplicar esta migration somente após backup restaurável verificado, autorização e sequência confirmada. Até lá, as rotas dependentes do esquema não concluem operações no banco.
2. **OpenAI futura:** `OPENAI_API_KEY` (somente server-side), `OPENAI_MODEL`, `VENDEON_OPENAI_ENABLED=false` como padrão. O nome `VENDEON_OPENAI_ENABLED` é um contrato futuro: não existe nem é lido pelo código. `OPENAI_API_KEY` não deve ser copiada do ambiente Production. Nenhuma chamada real ocorreu.
3. **WhatsApp Work 4:** `WHATSAPP_AI_ENABLED=false`, `WHATSAPP_SEND_ENABLED=false`, `WHATSAPP_VERIFY_TOKEN`, `META_APP_ID`, `META_APP_SECRET`, `META_GRAPH_API_VERSION`, `META_EMBEDDED_SIGNUP_REDIRECT_URI`, `WHATSAPP_TOKEN_ENCRYPTION_KEY`, `WHATSAPP_TEST_RECIPIENTS` e `SUPABASE_SERVICE_ROLE_KEY`. As credenciais de envio não foram copiadas; não habilitar envio.
4. **VENDEON ADMIN Work 3:** `VENDEON_ADMIN_USER_IDS`, `SUPABASE_SERVICE_ROLE_KEY`; adicionar a integração na branch do Admin para consumir somente eventos `mode='provider'`. Simulações devem permanecer fora de `admin_ai_usage`.
5. **CRM:** usar `organization_id` e `lead_id` da tabela `leads`; confirmar estágio e evento de qualificação no contrato consolidado antes de escrever qualquer lead automaticamente.
6. **Política operacional:** manter agente `execution_enabled=false`, `VENDEON_OPENAI_ENABLED=false`, `WHATSAPP_AI_ENABLED=false` e `WHATSAPP_SEND_ENABLED=false` até aprovação do fluxo, ambiente de teste e backup.
