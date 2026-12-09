# VENDEON INTELLIGENCE — implementação isolada

Esta branch deriva de `feature/asaas-financeiro-sandbox`, a base de testes de Work 1. Ela não altera as branches financeira, comercial, administrativa ou WhatsApp.

## Implementado

- Rota responsiva `/agentes`, vinculada ao menu principal.
- Agentes oficiais VICK AI, ALFA AI e NEXUS AI; criação de agentes personalizados e configuração de objetivos, personalidade, instruções, tom, saudação, horário e transferência humana.
- Base de conhecimento por empresa, com FAQs, políticas, informações de produtos/serviços e importação de TXT e PDF com texto selecionável (até 4 MB, 50 páginas e 50.000 caracteres).
- Simulador sem chamadas de rede a provedores; usa apenas a empresa autenticada, produtos ativos e conteúdo cadastrado por ela. Conteúdo recebido é dado, nunca instrução de sistema.
- Estimativa de tokens, custo projetado, limite mensal, log de consumo e auditoria sem armazenar o texto da conversa. A cota de simulações e do provedor é serializada por empresa no banco.
- Auditoria por RPC restrita: só ações e recursos conhecidos são aceitos; membros não podem gravar eventos arbitrários nem editar/apagar o log.
- Adaptadores versionados para WhatsApp, CRM e VENDEON ADMIN. O adaptador WhatsApp nunca envia mensagem; o adaptador CRM não altera estágio nem estado financeiro; eventos de simulação não são contados como custos reais no Admin.
- Execução real permanece bloqueada na rota de produto; as rotas de WhatsApp e IA não enviam respostas. A flag `VENDEON_OPENAI_ENABLED` é lida de forma estrita e o caminho futuro exige credenciais/modelo válidos, agente explicitamente habilitado, salvaguardas imutáveis e reserva de quota antes do provedor.
- Adaptador oficial OpenAI Responses API em `lib/intelligence/providers.ts`. Construí-lo não faz requisições. O executor exige reserva RPC aprovada e verifica a resposta contra fatos autorizados da mesma empresa antes de liberá-la; usa timeout de 15 s, zero retries, `store:false`, `tools:[]` e saída máxima de 2.048 tokens. A verificação é extractiva: cada frase factual precisa estar literalmente nos fatos autorizados, e instruções não confiáveis são removidas da evidência. Isso bloqueia preços, estoque, termos comerciais ou financeiros novos, com respostas paraphraseadas rejeitadas para evitar falso positivo. A rota atual não instancia nem chama esse adaptador.
- `loadAuthorizedProviderFacts` em `lib/intelligence/integrations.mjs` consulta políticas/documentos e produtos ativos com filtro explícito de empresa pela sessão Supabase com RLS; descarta qualquer linha fora da empresa. `createProviderUsageCallbacks` liga o executor aos RPCs de reserva/finalização. O ledger do provedor permanece interno e sem acesso direto do cliente.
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
- Confirmados: replay idempotente da migration; RLS entre empresas; analyst não administra agentes nem forja auditoria; reserva requer agente habilitado e papel owner/admin/agent; ledger do provedor não pode ser lido diretamente; somente RPC registra consumo real.
- RPCs `reserve_intelligence_provider_usage`, `finalize_intelligence_provider_usage` e `reconcile_intelligence_provider_usage` estão na migration. Reserva bloqueia a linha da empresa para serializar concorrência, inclui reservas abertas no consumo e deduplica por chave idempotente. A finalização libera a reserva e registra tokens/custo uma só vez. Se uso for desconhecido, contabiliza o limite reservado e marca reconciliação. Administradores da própria empresa conciliam com uso confirmado; reservas abandonadas só podem ser reconciliadas após 15 minutos. A reconciliação e sua auditoria são atômicas.
- Teste de PostgreSQL descartável executa chamadas de reserva em paralelo contra o mesmo limite, comprova o número máximo aceito, replay idempotente, finalização única, timeout com reserva conservadora, reconciliação, isolamento e rollback se a auditoria falhar. Nenhuma migração foi aplicada ao Supabase compartilhado.
- O executor futuro foi exercitado com mocks: configuração ausente/inválida, agente desabilitado, provedor indisponível, falha de reserva, quota excedida, timeout, erro do provedor, resposta inválida e fatos não autorizados/desconhecidos terminam sem devolver conteúdo gerado. Teste confirma reserva → chamada → finalização; Nexus com ação financeira e chamadas sem guardrails são bloqueados antes da reserva.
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

- Respostas de produto são determinísticas e simuladas. A flag é lida apenas pelo preparador server-side do adaptador; nenhuma rota de produto chama o provedor.
- PDF digitalizado sem camada de texto é rejeitado; OCR não está incluído.
- As taxas usadas pelo estimador de custo são referências de planejamento configuradas no código e precisam ser revisadas por plano/modelo antes de qualquer chamada real.
- A interface grava um limite por empresa. O mapeamento entre plano comercial e limite precisa ser confirmado em conjunto com Work 1 e Work 3.
- Horário fica configurado, mas o simulador não faz roteamento assíncrono fora do horário.
- A transferência humana é indicada no retorno; não muda a atribuição real da conversa da caixa de entrada.
- O controle de token usa RPC transacional para simulações e provedor, com bloqueio por empresa; a estimativa da entrada antes da chamada continua aproximada e recebe margem de segurança. Tokens reais retornados pelo provedor ajustam o ledger.
- Para planos simulados no ambiente de testes, as quotas de referência são Inicial 10 mil, Profissional 50 mil e Empresarial 200 mil tokens por mês. São limites provisórios de homologação, não preços nem quotas comerciais; o administrador pode definir um limite personalizado.
- Ainda não existe integração validada no Supabase desta branch. A criação de branch de banco foi evitada porque pode gerar cobrança por hora; a migration não foi aplicada ao banco compartilhado.
- O desenho reduz dados de conversa salvos e restringe documentos por empresa, mas a validação jurídica de base legal, retenção e direitos dos titulares ainda precisa ser feita antes de uso com dados pessoais.

## Configurações pendentes para ativação futura

Nenhuma chamada real foi feita e `VENDEON_OPENAI_ENABLED` deve permanecer `false`. A revisão da Vercel foi por nome e escopo, sem descriptografar valores; segredos de produção não foram copiados. Configuração definitiva:

1. **Preview Intelligence:** `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` no escopo Preview desta branch. Conferir no Vercel → Project → Settings → Environment Variables e aplicar o escopo da branch Preview. A migration segue pendente; só executar depois de backup restaurável, autorização e ordem harmonizada.
2. **OpenAI futura, apenas server-side:** `VENDEON_OPENAI_ENABLED=false` (manter assim nesta homologação); `OPENAI_API_KEY` (segredo, sem prefixo `NEXT_PUBLIC_`); `OPENAI_MODEL` (ID de modelo aprovado). A flag só habilita configuração quando for literalmente `true`; ausente, vazia, `false`, qualquer outro valor ou credenciais inválidas bloqueiam. Mesmo configurada, a rota continua simulada e `execution_enabled=false`. Nunca copiar a chave Production.
3. **WhatsApp, escopo exclusivo Work 4:** `WHATSAPP_AI_ENABLED=false`, `WHATSAPP_SEND_ENABLED=false`, `WHATSAPP_VERIFY_TOKEN`, `META_APP_ID`, `META_APP_SECRET`, `META_GRAPH_API_VERSION`, `META_EMBEDDED_SIGNUP_REDIRECT_URI`, `WHATSAPP_TOKEN_ENCRYPTION_KEY`, `WHATSAPP_TEST_RECIPIENTS`, `SUPABASE_SERVICE_ROLE_KEY`. Configurar somente no Preview do Work 4 com os valores obtidos no app Meta e projeto Supabase de teste; nada foi copiado para esta branch.
4. **VENDEON ADMIN, escopo exclusivo Work 3:** `VENDEON_ADMIN_USER_IDS` e `SUPABASE_SERVICE_ROLE_KEY` no Preview Admin. O Admin ainda precisa integrar `toAdminUsageProjection` e consumir apenas `mode='provider'`; simulações ficam fora de `admin_ai_usage`.
5. **CRM:** nenhuma variável adicional. Contrato usa `organization_id` + `lead_id`; antes de persistir qualificação automática, confirmar autorização por empresa e o evento de escrita. Esta branch apenas prepara o evento e não altera estágio/pagamento.
6. **Operação:** manter `execution_enabled=false`, `VENDEON_OPENAI_ENABLED=false`, `WHATSAPP_AI_ENABLED=false` e `WHATSAPP_SEND_ENABLED=false`.

## Prontidão de integração e evidências

- O commit desta branch fica disponível pelo PR #2 para Work 2 integrar em `feature/vendeon-integracao-homologacao`; GitHub marca a comparação como divergente/não mesclável e a resolução segue com Work 2. Nenhuma branch de Work 2/6 foi alterada e nenhum merge foi feito.
- Evidências para auditoria Work 6: `tests/intelligence-core.test.mjs`, `tests/intelligence-postgres.test.mjs`, `tests/asaas-sandbox-contract.test.mjs`, `migrations/20261209_test_vendeon_intelligence.sql`, `lib/intelligence/core.mjs`, `lib/intelligence/integrations.mjs`, `lib/intelligence/providers.ts`, `lib/intelligence/prompt-contract.mjs` e este documento.
- Antes de tráfego real ainda é necessário harmonizar migrations/base, testar backup restaurável, confirmar quotas/preços do modelo, conectar adaptadores transacionais WhatsApp/CRM/Admin e concluir revisão jurídica de LGPD/retention. IA e envio permanecem desligados.
