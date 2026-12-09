# VENDEON INTELLIGENCE — implementação isolada

Esta branch deriva de `feature/asaas-financeiro-sandbox`, a base de testes de Work 1. Ela não altera as branches financeira, comercial, administrativa ou WhatsApp.

## Implementado

- Rota responsiva `/agentes`, vinculada ao menu principal.
- Agentes oficiais VICK AI, ALFA AI e NEXUS AI; criação de agentes personalizados e configuração de objetivos, personalidade, instruções, tom, saudação, horário e transferência humana.
- Base de conhecimento por empresa, com FAQs, políticas, informações de produtos/serviços e importação de TXT e PDF com texto selecionável (até 5 MB e 50.000 caracteres).
- Simulador sem chamadas de rede a provedores; usa apenas a empresa autenticada, produtos ativos e conteúdo cadastrado por ela. Conteúdo recebido é dado, nunca instrução de sistema.
- Estimativa de tokens, custo projetado, limite mensal, log de consumo e auditoria sem armazenar o texto da conversa.
- Execução real permanece bloqueada; as rotas de WhatsApp e IA não enviam respostas.
- Migração reexecutável preparada em `migrations/20261209_test_vendeon_intelligence.sql`; ainda não aplicada.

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
- Ainda não existe integração validada no Supabase desta branch. A criação de branch de banco foi evitada porque o Supabase informa que pode gerar cobrança por hora e há proibição de contratar serviços pagos.
- O desenho reduz dados de conversa salvos e restringe documentos por empresa, mas a validação jurídica de base legal, retenção e direitos dos titulares ainda precisa ser feita antes de uso com dados pessoais.
