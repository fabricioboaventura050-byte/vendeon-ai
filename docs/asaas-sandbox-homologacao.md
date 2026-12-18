# Homologação do Asaas no Sandbox

Este roteiro pertence à branch `feature/asaas-financeiro-sandbox`. Os cenários abaixo são exclusivamente de homologação e não autorizam nem configuram cobranças de Produção. A integração da aplicação usa a API fixa `https://api-sandbox.asaas.com/v3`; não altere essa URL para Produção.

## Estado e pré-requisitos

A integração permanece fechada enquanto `ASAAS_SANDBOX_ENABLED` não estiver como `true` e todas as variáveis de Sandbox exigidas estiverem válidas. A branch não deve receber valores de Produção.

Configure no Vercel, sempre como segredo quando aplicável e somente para o Preview da branch:

| Variável | Origem e regra |
| --- | --- |
| `ASAAS_SANDBOX_ENABLED` | Manter `false` até validar todas as variáveis e o webhook. |
| `ASAAS_SANDBOX_API_KEY` | Chave criada na conta Asaas Sandbox; nunca usar chave de Produção. |
| `ASAAS_SANDBOX_WEBHOOK_TOKEN` | Segredo aleatório criado para autenticar o webhook; usar o mesmo valor no painel Sandbox do Asaas. Não reutilizar a chave de API. |
| `ASAAS_SANDBOX_ACCOUNT_ID` | ID da conta Sandbox, campo `id` da resposta `GET /v3/myAccount/status`. |
| `ASAAS_SANDBOX_RETURN_URL` | URL HTTPS do Preview desta branch, nunca o domínio de Produção. |
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase de testes autorizado. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave pública do mesmo projeto de testes. |
| `SUPABASE_SERVICE_ROLE_KEY` | Chave secreta do projeto de testes, exclusivamente no servidor e somente no Preview desta branch. Nunca copiar da Produção. |

Depois de inserir os segredos no painel, habilite o webhook Sandbox para `https://<preview-desta-branch>/api/asaas/webhook`, envie eventos de cobrança e assinatura relevantes e configure o cabeçalho `asaas-access-token` com o token próprio do webhook. Confirme que as entregas recebem HTTP 200. Não coloque chaves em código, commits, logs, URL, formulário público ou conversa.

## Controles antes dos cenários

- A rota `GET /api/billing/status` deve informar `ready: true` somente no Preview da branch quando o Sandbox estiver totalmente configurado.
- Confirmar a conta consultada com a chave Sandbox e conferir que o host da API continua `api-sandbox.asaas.com`.
- Usar somente clientes fictícios, dados de teste e cartões disponibilizados pela documentação oficial do Asaas.
- Restringir os testes a uma empresa de testes; não usar CPF, cartão ou dados reais.
- Confirmar que o webhook valida o token e o ID da conta; uma requisição com token incorreto ou outra conta deve ser recusada.
- Nenhum retorno do checkout, isoladamente, pode ativar o plano. A ativação depende do webhook autenticado.

## Cenários de homologação

Registrar para cada teste: data, ambiente, resultado esperado/observado e IDs fictícios de contrato, cobrança e evento. Não registrar chave, token, dados completos de cartão, CPF ou CNPJ.

| Cenário | Passos no Sandbox | Resultado esperado na VENDEON |
| --- | --- | --- |
| Pix | Criar assinatura mensal do plano escolhido por Pix; consultar a cobrança e o QR code no Asaas; confirmar pagamento pela ferramenta de simulação Sandbox. | Contrato aguarda confirmação; evento autenticado atualiza cobrança e, em `PAYMENT_RECEIVED`, ativa o contrato; sem movimentação real. |
| Boleto | Criar assinatura mensal por boleto; conferir linha digitável e vencimento; simular pagamento pela ferramenta Sandbox. | Link/linha do boleto aparece após o webhook; confirmação atualiza a cobrança uma única vez. QR exibido em boleto de Sandbox não é um QR Pix funcional. |
| Cartão recorrente | Iniciar pelo checkout hospedado do Asaas com dados de cartão fictícios autorizados pela documentação. Não enviar dados de cartão à VENDEON. | O checkout retorna como pendente; somente o evento válido atualiza status. A aplicação não recebe nem guarda número ou código de segurança. |
| Renovação | Com a assinatura Sandbox criada, gerar cobranças futuras até uma data curta pelo recurso oficial de geração de carnê; consultar a assinatura e suas cobranças. | Cobranças futuras são listadas sem serem pagas; cada nova cobrança usa seu ID Asaas próprio e fica vinculada ao contrato/empresa corretos. |
| Inadimplência | Em uma cobrança pendente do Sandbox, usar o endpoint exclusivo `POST /v3/sandbox/payment/{id}/overdue`. | Evento `PAYMENT_OVERDUE` muda contrato elegível para `past_due` e define tolerância local de sete dias; contrato cancelado não deve voltar a atraso. |
| Cancelamento | Cancelar uma assinatura pendente/ativa pelo painel VENDEON e conferir o resultado no Asaas e nos webhooks. | Resposta imediata fica `cancel_requested`; confirmação de `SUBSCRIPTION_DELETED` ou evento de cancelamento conclui como cancelado. Cobranças pagas permanecem no histórico. |
| Estorno Pix ou boleto | Simular pagamento da cobrança; solicitar estorno em `POST /v3/payments/{id}/refund`; então usar, somente no Sandbox, `POST /v3/sandbox/payment/{id}/refund/confirm` ou `/fail`. | Webhooks atualizam o pagamento. Confirmação produz cobrança estornada; falha pode manter boleto pendente ou cancelar estorno Pix, conforme comportamento Sandbox do Asaas. |
| Repetição de webhook | Reenviar o mesmo evento, preservando o mesmo `id`; repetir também um ID de evento já aceito. | Segunda entrega retorna `duplicate: true`; o índice único do evento impede reexecutar a regra de negócio. |
| Repetição de solicitação | Reenviar a mesma solicitação com o mesmo `requestId`; testar também clique concorrente em uma empresa de teste. | Mesmo ID devolve o contrato existente; o índice único organização/solicitação e a restrição de contrato aberto impedem duplicar assinatura/cobrança. |
| Falhas de autenticação e isolamento | Enviar webhook com token inválido/conta divergente; tentar contratar ou cancelar com membro sem função owner/admin ou com outra organização. | Webhook é recusado; alterações são negadas; dados financeiros permanecem limitados à organização autorizada. |

## Limites conhecidos

- A integração ainda depende da criação de credenciais Sandbox e da configuração de segredos no Vercel. Sem elas, os cenários de ponta a ponta contra o provedor não foram executados.
- A geração de cobranças futuras e a simulação de vencimento/estorno são recursos exclusivos do Sandbox; diferenças de cobertura devem ser registradas e não equivalem à validação operacional em Produção.
- A aprovação automática de cobrança em Sandbox não substitui a homologação de recebimento real, que está fora do escopo atual.
- Nenhuma etapa deste roteiro configura Produção, efetua cobrança real, ativa IA, aplica migração ou altera dados existentes.

## Segurança Supabase observada

As tabelas de vínculo de clientes Asaas e eventos de webhook estão com RLS ativo e sem políticas de acesso ao cliente; o acesso fica restrito ao serviço no servidor. O aviso informativo de RLS sem policy é intencional para essas tabelas internas. O linter também reporta uma chave estrangeira sem índice cobridor em `billing_contracts.created_by`; fica registrado para avaliação posterior, sem alteração de banco nesta homologação. A proteção contra senhas vazadas está desligada no projeto: a configuração do Supabase informa disponibilidade a partir do plano Pro, portanto não se deve contratar ou alterar plano para este teste.

## Revisão jurídica

Os termos de uso e a política de privacidade publicados pela VENDEON devem continuar identificados como minutas pendentes de revisão jurídica. Não interpretar este roteiro de engenharia como aconselhamento jurídico nem como texto final para publicação.


## Revisão de segurança e validações — 2026-12-09

- Valores de segredos não foram exibidos. No escopo de Preview desta branch, confirmei a existência das variáveis da tabela acima. A flag permanece `false`; `GET /api/billing/status` respondeu HTTP 200 com `ready:false` e `environment:sandbox`.
- A verificação de prontidão também exige token do webhook entre 32 e 255 caracteres, sem espaços, alinhado ao formato recomendado pelo Asaas.
- O endpoint compara `asaas-access-token` em tempo constante, valida o Account ID do Sandbox e recusa payload maior que 256 KB ou JSON inválido.
- A deduplicação cobre o ID único do evento, ID único do pagamento, `request_id` único por empresa e um contrato aberto por empresa. Timeout incerto não dispara retry automático.
- **Antes de ativar o webhook, conferir `sendType: SEQUENTIALLY`.** A documentação oficial do Asaas explica que esse modo preserva a ordem; `NON_SEQUENTIALLY` pode entregar eventos em paralelo. Eventos duplicados são deduplicados pela aplicação, mas eventos distintos fora de ordem podem afetar o estado da assinatura. Referências: [Criar webhook](https://docs.asaas.com/reference/criar-novo-webhook) e [Receber eventos](https://docs.asaas.com/docs/receba-eventos-do-asaas-no-seu-endpoint-de-webhook).
- CI do commit validado: lint, 6 testes de contrato, `npm audit --audit-level=moderate`, TypeScript e build — sucesso. Preview `READY`; o módulo permanece fechado.
- Pix, boleto, recorrência, renovação, inadimplência, cancelamento, estorno e reenvio de eventos seguem como cenários de ponta a ponta pendentes, a executar exclusivamente no Sandbox após a autorização do usuário para habilitar a flag. Nesta etapa não houve chamadas de cobrança, estorno, escrita no Supabase ou ativação do webhook.


## Conferência de conexão das variáveis — 2026-12-09

A auditoria server-side foi somente leitura e a rota temporária usada para ela já foi removida do branch.

- As oito variáveis exigidas estão presentes apenas no escopo Preview da branch financeira. A flag continua `false`.
- A chave Asaas foi aceita no host `https://api-sandbox.asaas.com/v3`; o Account ID retornado pelo endpoint oficial corresponde ao valor configurado na Vercel. Nenhum valor de API key foi exibido.
- O Supabase autenticou uma consulta sem linhas ao projeto `vuwbvibolcmuoecdpuqx`. A URL e a chave pública do Preview correspondem ao projeto de testes e são diferentes das variáveis Supabase de Production.
- O webhook registrado aponta para o endpoint da branch Preview, está desativado e usa entrega `SEQUENTIALLY`. Os eventos configurados cobrem checkout, assinaturas e pagamentos.
- O Asaas não retorna o `authToken` nas consultas posteriores ao webhook. Portanto, a leitura da configuração não comprova que o token do Asaas é idêntico ao segredo do Preview. O módulo e o webhook permanecem desativados até essa correspondência ser validada por um evento autenticado. Não habilitar o Sandbox antes disso.
- O teste de conectividade não criou cobranças, alterou webhook, gravou dados no Supabase nem fez chamadas de escrita ao Asaas. A rota temporária de diagnóstico foi removida após a conferência.


## Revisão ampliada: migrações, permissões e restauração — 2026-12-09

### Cenários simulados

A suíte `tests/asaas-sandbox-scenarios.test.mjs` adiciona nove cenários determinísticos em memória: Pix, boleto, checkout recorrente por cartão, cobrança de renovação, cancelamento, inadimplência e tolerância, estorno/chargeback, reentrega duplicada e solicitação concorrente. Os testes não chamam Asaas, não escrevem no Supabase e não simulam dados reais. Eles combinam uma máquina de estados em memória com contratos que conferem os estados e índices correspondentes no SQL. Continuam pendentes os testes de ponta a ponta no Sandbox, a serem executados após a conferência do token do webhook e ativação expressamente controlada.

### Segurança revisada

- O webhook exige a flag e todas as variáveis de Sandbox, compara o cabeçalho `asaas-access-token` em tempo constante, confere o Account ID, limita o corpo a 256 KB, valida JSON e delega a persistência a uma função restrita a `service_role`.
- As rotas de checkout e cancelamento verificam sessão Supabase válida e associação à empresa com papel `owner` ou `admin`. Contratos e pagamentos só concedem leitura autenticada conforme o escopo da empresa; gravações financeiras e eventos ficam no servidor.
- A deduplicação de solicitação e de contrato aberto está protegida por índices únicos. O timeout de criação é tratado como estado inconclusivo e não dispara retry automático. A mesma cobrança Asaas tem chave única e é atualizada em vez de inserida de novo.
- Manter a entrega sequencial do webhook é requisito operacional: eventos distintos fora de ordem podem regredir ou alterar o estado. A ordenação não é substituída pela deduplicação.
- A leitura encontrou um caminho de recuperação que ainda precisa ser homologado: se a API aceitar uma operação e a conexão expirar antes da resposta, o contrato fica `unknown` e exige reconciliação manual no Asaas Sandbox antes de nova tentativa. Não repetir checkout com um novo `requestId` até resolver a operação anterior.
- A proteção contra senhas vazadas continua indisponível na configuração/plano atual do Supabase sem contratação; não foi ativado plano pago.

### Compatibilidade de migrações dos cinco Works — somente leitura

| Work/branch revisada | Situação de migração | Observação para integração |
| --- | --- | --- |
| Plataforma base — `feature/whatsapp-integracao-validada` | Contém os fundamentos comuns; não contém a migração Asaas. | Necessita comparar histórico e snapshots antes de combinar a financeira. |
| Comercial — `feature/site-comercial-vendeon-ai` | Não possui migrações próprias. | Menor risco de conflito de banco; manter páginas comerciais desacopladas do estado real do produto. |
| VENDEON ADMIN — `feature/vendeon-admin` | Migração própria em `app/admin/migrations/20261209_vendeon_admin.sql`. | Arquivo está fora da pasta canônica `migrations/`; o fluxo de integração precisa incluí-lo explicitamente e revisar segurança global. Não aplicar nesta etapa. |
| WhatsApp — `feature/whatsapp-integracao-final` | Migração própria `migrations/20261209_whatsapp_cloud_api.sql`. | Altera `whatsapp_messages`; depende da base multiempresa e ainda não foi aplicada ao banco compartilhado de testes. |
| Inteligência — `feature/vendeon-intelligence` | Migração própria `migrations/20261209_test_vendeon_intelligence.sql`. | Adiciona conhecimento, agentes, limites e auditoria; mantém a execução simulada por padrão. IA permanece desativada. |

As quatro migrações comuns identificadas e a migração Asaas têm o mesmo conteúdo nas branches em que existem. Há uma divergência de proveniência que impede restauração segura: o histórico do Supabase de testes inclui seis migrações fundacionais (`20261204012609` a `20261204212845`) cujos arquivos não foram localizados nas branches inspecionadas. Não inferir nem recriar essas migrações durante integração. O banco lista ainda as migrações de segurança/comerciais/Asaas posteriores. Nenhuma migração foi aplicada nesta revisão.

### Backup restaurável — estado e bloqueio

A inspeção confirma que a integração disponível não oferece exportação nativa de backup nem PostgreSQL descartável. O ambiente de execução também não possui `pg_dump`, `pg_restore`, `psql`, `postgres` ou Docker. O recurso de branch de banco Supabase pode gerar custo horário, portanto não foi usado. Não é seguro substituir isso por uma cópia parcial via consultas SQL: ela não preservaria de forma confiável todos os dados, funções, extensões, permissões e políticas.

**Resultado:** backup restaurável e validação de restauração ainda não executados; nenhum arquivo de backup foi criado e nenhum dado foi alterado. Para concluir sem custo, falta disponibilizar uma máquina local ou CI gratuita com cliente PostgreSQL oficial e acesso de leitura/exportação à URL de conexão do projeto de testes, além de um PostgreSQL descartável local. O procedimento deve usar `pg_dump --format=custom --no-owner --no-privileges`, verificar o arquivo com `pg_restore --list`, restaurar em instância local vazia e conferir contagens/DDL sem apontar para Produção. A URL de conexão e a cópia devem permanecer fora do chat e dos repositórios. Depois, o caminho de restauração deve ser exercitado novamente com essa instância descartável. O teste de backup é bloqueador antes de qualquer migração nova ou unificação.

### Ativação, homologação e reversão controladas

1. **Preparação:** manter `ASAAS_SANDBOX_ENABLED=false), webhook desativado, IA desligada, Production intocada; obter e validar backup restaurável; comparar manualmente o token da Vercel com o configurado no Asaas sem exibi-lo. Confirmar conta Sandbox, URL Preview e entrega `SEQUENTIALLY`.
2. **Ativação restrita:** somente depois das verificações, habilitar o webhook Sandbox no painel e habilitar a flag apenas no Preview da branch financeira. Nunca alterar variáveis de Production ou usar a API de produção. O endpoint de status deve mostrar pronto somente no Preview.
3. **Homologação:** usar empresa e dados inteiramente fictícios no Sandbox; executar Pix, boleto, checkout recorrente, renovação, atraso, cancelamento, estorno e duplicidade; conferir IDs de evento/pagamento, estado local e ausência de repetição; não guardar CPF/cartão/token nos relatórios.
4. **Reversão:** desligar primeiro `ASAAS_SANDBOX_ENABLED` no Preview e confirmar HTTP 503 nas rotas financeiras; desativar o webhook no painel Asaas; preservar registros de Sandbox para auditoria; não apagar nem restaurar por cima do Supabase. Se houver estado incerto, reconciliar pelo painel Sandbox antes de reabrir os testes.
5. **Fechamento:** registrar os resultados e manter a flag/webhook desligados após os testes. Qualquer migração/unificação requer avaliação e autorização próprias.

Este roteiro é preparação, não habilita serviços nem representa homologação real.

### Correção de permissão financeira preparada — 2026-12-09

A leitura de contratos e pagamentos na migração originalmente aplicada concedia acesso a `owner`, `admin`, `agent` e `analyst`. Para reduzir a exposição de dados financeiros, foi preparada `migrations/20261209_asaas_financial_read_restriction.sql`, que limita essas leituras a `owner` e `admin`. A correção está coberta pelo contrato automatizado. **Ela não foi aplicada ao Supabase**, conforme a restrição de não executar novas migrações sem autorização; o banco continua com as políticas anteriores até a aprovação de aplicação, após backup restaurável.


## Sequência final de homologação e pendências do proprietário — 10/12/2026

Estado confirmado na última revisão registrada: API Sandbox e Account ID foram conferidos sem expor a chave; oito variáveis estavam no Preview da branch financeira; `ASAAS_SANDBOX_ENABLED=false`; o webhook aponta para Preview, continua desativado e usa `SEQUENTIALLY`. O valor secreto do token do Asaas não pode ser lido de volta para comparação. Portanto, **alinhamento do token e teste ponta a ponta continuam pendentes**.

### Configurações protegidas no Android

1. Abra [Asaas Sandbox](https://sandbox.asaas.com/), entre na conta Sandbox e localize **Integrações → Webhooks**. Abra o webhook do Preview. Compare manualmente o token configurado aqui com `ASAAS_SANDBOX_WEBHOOK_TOKEN` no Vercel, sem copiar o valor para chat, issue ou log. Se não puder confirmar igualdade, gere/altere o segredo nos dois lados por canal protegido e confirme-o, mantendo o webhook desativado durante a troca.
2. Em [Vercel — variáveis do projeto](https://vercel.com/vendeon-ai/vendeon-ai/settings/environment-variables), selecione somente **Preview** e a branch `feature/asaas-financeiro-sandbox`. Confirme que `ASAAS_SANDBOX_ENABLED` permanece `false`, a URL de retorno é a do Preview, o Account ID é Sandbox e os segredos Supabase são do projeto de testes. Não altere escopo Production.
3. No Asaas, confirme a URL do webhook para o endpoint do Preview, eventos de checkout/assinatura/pagamento necessários e `sendType=SEQUENTIALLY`. O modo sequencial preserva a ordem de entrega; só depois da comparação do token habilite o webhook Sandbox e faça um teste de entrega autenticado, ainda com as rotas financeiras fechadas.
4. Somente após HTTP 200 no evento autenticado, status da aplicação consistente e autorização específica para a rodada, habilite a flag **apenas no Preview** e confira `GET /api/billing/status` com `ready:true`. A base oficial de API deve continuar `https://api-sandbox.asaas.com/v3`.
5. Execute em empresa de teste e dados fictícios, nesta ordem: Pix pendente → confirmação Sandbox → duplicação do webhook; boleto pendente → confirmação → duplicação; checkout/cartão recorrente → confirmação → geração da renovação; vencimento/inadimplência; cancelamento; estorno e simulação de sucesso/falha; solicitação repetida/concorrente e tentativa de acesso entre empresas. Registre IDs técnicos e estados, nunca dados pessoais ou segredos. Use os 16 contratos simulados/automatizados já existentes como pré-checagem, sem tratá-los como prova de integração real.
6. Ao terminar, desligue primeiro `ASAAS_SANDBOX_ENABLED` no Preview; confirme `ready:false`/bloqueio das rotas; desative o webhook no Sandbox. Preserve registros para auditoria e mantenha Produção intocada.

A documentação oficial confirma que o Sandbox usa conta e chave separadas da Produção e a base `https://api-sandbox.asaas.com/v3`; os pagamentos podem ser confirmados por endpoints exclusivos do Sandbox. Os endpoints de confirmar/falhar estorno estão disponíveis apenas nesse ambiente. Nenhuma dessas chamadas foi feita nesta etapa.
