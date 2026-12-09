# WhatsApp Business Cloud API — branch final

## Estado após análise da referência

Base: `feature/whatsapp-integracao-validada`, commit `3ebb2d0e5faff1bae72e2e0e01caeaebeaffc79c`.

O código já recebe webhooks oficiais em `app/api/whatsapp/route.ts`, valida `X-Hub-Signature-256` com HMAC-SHA256 e comparação timing-safe, identifica uma empresa pelo `phone_number_id` e usa `message_id` único com `ignore-duplicates`. A rota de listagem valida JWT do Supabase. O envio e o agente de IA estão explicitamente fechados em `app/api/send-message` e `app/api/ai-agent`.

## Limite de compatibilidade

O schema atual tem `organizations.whatsapp_phone_number_id` e uma tabela `whatsapp_messages` com texto, telefone, direção e data. Ele não modela WABA/conta por empresa, token da Meta, conversas, atribuição a funcionários, consentimento, janela de 24 horas, anexos, status, templates, modo humano/IA, horas de atendimento ou métricas de uso. Eventos com mais de um `phone_number_id` são rejeitados. Tipos diferentes de texto são reduzidos a marcadores como `[image]`; atualizações de status não são persistidas.

Logo, habilitar envio ou onboarding sobre o schema atual poderia misturar contas de empresas ou não conseguir validar a janela/consentimento. Não foi executado SQL nem chamada de envio à Meta. A IA permanece bloqueada.

## Trabalho seguro feito nesta branch

Esta branch serve como análise compatível e ponto de integração isolado. O Preview pode validar instalação, lint, auditoria, TypeScript e build; ele não comprova conexão Meta, envio/recebimento real nem teste multiempresa. Nenhum segredo ou dado de cliente foi incluído.

## Plano de compatibilidade para implementação funcional

Antes de habilitar conexão/envio, preparar e revisar uma migração separada, com backup restaurável verificado:

- tabela de números/contas por organização, com unicidade de `phone_number_id`, estado da conexão e versão da API;
- tokens de acesso armazenados criptografados no servidor com chave de criptografia dedicada, nunca em tabelas legíveis pelo cliente ou em variáveis `NEXT_PUBLIC_*`;
- conversas e mensagens associadas a organização, número e contato; IDs de mensagem Meta únicos; tipo, metadados de mídia, timestamps e status;
- consentimento e instante da última mensagem recebida para aplicar a janela de atendimento de 24 horas; envio fora da janela somente com template aprovado e consentimento válido;
- atribuição a funcionário e modo de atendimento com IA como flag explicitamente desativada;
- idempotência de chamadas de saída, auditoria, métricas por categoria e retenção mínima necessária;
- políticas RLS por organização; rotas privilegiadas autenticam usuário, verificam associação e papel antes de cada operação.

Após revisão e autorização da migração, implementar endpoints Meta Cloud API versionados para Embedded Signup/OAuth com `state` de uso único, troca de código server-side, envio dos tipos permitidos, consulta de templates, ingestão de status e mídia. Webhook deve responder rápido, verificar assinatura sobre o corpo bruto, enfileirar/processar cada conta e evento, e ignorar duplicatas com segurança. Mídia deve ser baixada apenas via Graph API usando credencial da empresa, com limites de tamanho e validação de tipo; URLs fornecidas pelo cliente não devem ser buscadas pelo servidor.

## Dependências externas ainda pendentes

A conexão autorizada ao Vercel/GitHub permite inspecionar o projeto e criar esta branch, mas não expõe credenciais da Meta. Para testar onboarding e chamadas reais, a Meta precisa ter App, WhatsApp product, permissões aprovadas, redirect URI e número de teste/autorizado configurados; não registrar tokens no chat. O endpoint oficial configurado no app deverá apontar para o Preview somente quando as variáveis server-side e o schema compatível estiverem prontos. Nenhuma mensagem real deve ser enviada sem um destinatário de teste autorizado.

## Conflitos entre Works

- Work 1 (plataforma/Asaas): potencial sobreposição em `organizations`, autenticação, migrações e políticas RLS. Esta branch parte da referência de WhatsApp e não altera a branch do Work 1.
- Work 2 (site comercial): potencial sobreposição em `app/page.tsx`, layout, estilos e dependências. Não foi alterado conteúdo comercial.
- Work 3 (VENDEON ADMIN): potencial sobreposição em organizações, assinaturas, métricas, funcionários, permissões e auditoria. A integração deve fornecer eventos/API, sem assumir a implementação do painel administrativo.
- Merge futuro exige reconciliar migrações/schema e políticas RLS antes de deploy conjunto.

## Verificação e critério de prontidão

O workflow da branch roda lint, auditoria, TypeScript e build. Resultado READY de Preview verifica somente compilação/deploy. Considerar integração operacional somente após testes de contrato/webhook, isolamento entre duas empresas, idempotência, janela/consentimento, entrega/mídia e template aprovado em ambiente de teste Meta; nenhum deles foi alegado como concluído nesta etapa.
