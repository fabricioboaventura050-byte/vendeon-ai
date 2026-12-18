# WhatsApp Business oficial — branch de homologação

Branch: `feature/whatsapp-integracao-final`. A alteração permanece isolada; não houve merge, deploy de produção nem migração aplicada ao Supabase compartilhado. O Preview usa uma URL Vercel independente.

## Versão e requisitos Meta verificados em 12 de dezembro de 2026

A tela de conexão utiliza Embedded Signup v5 e Graph API v27.0. A Meta informa que v5 é a versão mais recente e habilita o onboarding de números WhatsApp Business App por padrão. O callback é restrito ao evento de coexistência. A tela exige uma única conta de mensagens v5 e confirmação explícita do Business App. No backend, a VENDEON confirma por Graph API que `is_on_biz_app=true` e `platform_type=CLOUD_API`, troca o código OAuth no servidor, cifra o token e assina o Messaging Account em `/{WABA_ID}/subscribed_apps`. Para coexistência, o número já é registrado pela Meta: a integração não solicita PIN e não chama `/{PHONE_NUMBER_ID}/register`.

A tela usa a mensagem `WA_EMBEDDED_SIGNUP` apenas de origem `facebook.com`, envia `response_type: code`, `override_default_response_type: true` e `extras.version: "v5"`. A v5 habilita coexistência por padrão. O código OAuth é trocado no backend usando `client_id`, `client_secret` e `code`; não depende de `redirect_uri` no exchange.

A tela não inicia a API `smb_app_data`; não sincroniza contatos nem importa histórico. Webhooks `history` e `smb_app_state_sync` são aceitos e descartados. Mensagens novas de entrada via Cloud API e ecos novos enviados pelo Business App são gravados na caixa de entrada, com deduplicação pelo ID Meta.

## Variáveis de ambiente para a Preview

Crie as variáveis em Vercel → projeto `vendeon-ai` → Settings → Environment Variables. Selecione somente Preview e vincule ao Git branch `feature/whatsapp-integracao-final`. Não reutilize o segredo Meta ou a service role de Production. Os valores secretos nunca devem ser compartilhados pelo chat nem colocados no repositório.

| Variável | Obrigatória | Onde obter ou definir |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | sim | Supabase do projeto de testes `vuwbvibolcmuoecdpuqx` → Project Settings → API → Project URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | sim | Mesmo painel → API Keys → publishable/anon key. É a chave pública limitada por RLS. |
| `SUPABASE_SERVICE_ROLE_KEY` | sim, segredo | Mesmo painel → API Keys → service_role/secret. Apenas server side; não adicionar prefixo `NEXT_PUBLIC_`. |
| `NEXT_PUBLIC_META_APP_ID` | sim para abrir o fluxo | Meta for Developers → App Dashboard → Settings → Basic → App ID. Identificador público. |
| `META_APP_ID` | sim, mesmo App ID | Mesmo App Dashboard; usado no exchange OAuth server side. |
| `META_APP_SECRET` | sim, segredo | Meta App Dashboard → Settings → Basic → App Secret → Show. Só Preview/server side. |
| `NEXT_PUBLIC_META_CONFIG_ID` | sim para abrir o fluxo | Meta App Dashboard → Facebook Login for Business → Configurations → configuração criada a partir de WhatsApp Embedded Signup. Copie Configuration ID. |
| `META_GRAPH_API_VERSION` | recomendada | Defina `v27.0`; o servidor também usa esse padrão quando a variável não existe. |
| `NEXT_PUBLIC_META_GRAPH_API_VERSION` | recomendada | Defina `v27.0` para alinhar o SDK JavaScript; se ausente, a tela também usa esse padrão. |
| `WHATSAPP_VERIFY_TOKEN` | sim para webhook | Crie uma string aleatória longa em um gerenciador de senhas. Você escolhe o valor; insira a mesma string em Vercel e no campo Verify Token do webhook no Meta App Dashboard. |
| `WHATSAPP_TOKEN_ENCRYPTION_KEY` | sim para salvar tokens | Gere 32 bytes aleatórios e codifique em Base64; guarde no gerenciador de senhas. Chave do lado servidor, distinta do App Secret. Perder/alterar sem recriptografar impede ler os tokens já guardados. |
| `WHATSAPP_SEND_ENABLED` | não; manter `false` | Controle local. Não habilitar durante esta etapa. |
| `WHATSAPP_AI_ENABLED` | não; manter `false` | Controle local. VICK AI, ALFA AI e NEXUS AI permanecem desligados. |
| `WHATSAPP_TEST_RECIPIENTS` | opcional; vazio agora | Futuramente, telefone E.164 do destinatário Meta que aceitou o convite de teste, sem espaços, múltiplos separados por vírgula. Não preencher até autorização e homologação. |

Ao salvar variáveis, Vercel pede um novo Preview deploy. Confira que o Deployment mostra a branch `feature/whatsapp-integracao-final` e o alvo Preview, nunca Production. Esta branch está sem variáveis próprias no Vercel neste momento; o App ID/Config ID e as credenciais Meta ainda são bloqueios do teste real.

## Preparação da Meta pelo Android

1. Abra o Meta for Developers e selecione o app Business da VENDEON AI. Confirme acesso de administrador/desenvolvedor e que o app está no programa de Tech Provider/Solution Partner requerido para onboardar outras empresas.
2. Em App Dashboard → Settings → Basic, copie App ID; abra App Secret somente para inseri-lo diretamente na variável criptografada da Vercel Preview.
3. Em Facebook Login for Business → Settings, habilite Client OAuth Login, Web OAuth Login, Enforce HTTPS, Embedded Browser OAuth Login, Strict Mode for redirect URIs e Login with the JavaScript SDK. Cadastre o domínio HTTPS da Preview atual em Allowed domains e Valid OAuth redirect URIs. Repita para cada domínio Preview novo que você utilizar.
4. Em Facebook Login for Business → Configurations, use o template WhatsApp Embedded Signup com somente as permissões/ativos necessários a Cloud API (WhatsApp Business Management e Messaging). Copie o Configuration ID para `NEXT_PUBLIC_META_CONFIG_ID`.
5. Em Webhooks, escolha WhatsApp Business Account e configure o callback da Preview atual (somente depois que o deployment estiver `READY`): `https://<domínio-do-Preview-READY>/api/whatsapp`. Use o Verify Token definido na Vercel. Inscreva `messages`, `account_update`, `history`, `smb_app_state_sync` e `smb_message_echoes`. A integração não solicita sincronização de contatos/histórico; os webhooks de histórico e contatos são confirmados e descartados sem persistência.
6. No app Meta em Development, adicione apenas usuários de teste conhecidos em App Roles. O destinatário deve estar incluído/aceito na lista de números de teste do WhatsApp Manager. A VENDEON não manda mensagem durante esta etapa.
7. Em Vercel, crie as variáveis de Preview da tabela. Nunca altere valores de Production. Depois gere um Preview novo.

A Meta exige que a empresa complete as verificações, permissões de acesso avançado/App Review, domínio, configuração de login e assinatura dos webhooks aplicáveis antes de onboardar clientes reais. Tech Provider verification e App Review são etapas separadas; a concessão de uma não substitui a outra. A disponibilidade do botão de signup não significa aprovação do app.

## Número existente: sem compra de outra linha

A homologação foi preparada para conectar um número empresarial que a empresa já controla; a plataforma não exige comprar um número novo. A documentação Meta descreve o uso do mesmo número no WhatsApp Business App e na plataforma por coexistência, quando a conta/número e a configuração do Embedded Signup forem elegíveis. A Meta determina a elegibilidade e as opções exibidas no fluxo. Se coexistência não estiver disponível para esse número, a Meta poderá exigir migração/transferência e verificação; não desconecte o app nem inicie migração fora do fluxo oficial.

Referências oficiais: [WhatsApp Business Platform e coexistência](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview), [Tech Providers](https://developers.facebook.com/docs/development/release/tech-providers/), [permissões de messaging e management para provedores](https://developers.facebook.com/docs/whatsapp/solution-providers/app-review/sample-submission), [telefones WABA no Graph API v27.0](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/phone_numbers/).

## Checklist final de configuração Meta

1. Verificar a empresa e habilitar o programa Tech Provider para permitir onboarding de outras empresas. A verificação de acesso é separada do App Review.
2. Solicitar Advanced Access/App Review para `whatsapp_business_messaging` e `whatsapp_business_management`, incluindo a gravação demonstrativa e a explicação de uso exigidas pela Meta.
3. Vincular o app ao Business Manager verificado e concluir os requisitos do app e o domínio HTTPS do Preview.
4. Criar a configuração Facebook Login for Business para WhatsApp Embedded Signup, informar `NEXT_PUBLIC_META_CONFIG_ID`, domínios/redirects válidos e somente os escopos WhatsApp aprovados.
5. Cadastrar o webhook HTTPS do Preview; usar o mesmo `WHATSAPP_VERIFY_TOKEN` na Meta e na Vercel; assinar `messages` e `account_update`.
6. Cadastrar as variáveis da tabela exclusivamente em Preview e completar OAuth/Embedded Signup escolhendo o número já existente oferecido pelo fluxo de coexistência. O backend confirma `is_on_biz_app` e `platform_type=CLOUD_API`, assina os webhooks e não chama o endpoint de registro nem solicita PIN. Código OAuth e tokens não são persistidos em texto claro.

A coexistência pode evitar a compra de outra linha quando a Meta a oferece para aquela conta; sua disponibilidade não é garantida pela VENDEON.

## Seleção ativa e isolamento multiempresa

O seletor global lista apenas associações atuais do usuário. Se houver várias empresas e nenhuma seleção válida estiver salva, a interface exige escolha e nunca seleciona a primeira associação. A preferência local não concede autorização: cada endpoint valida novamente o usuário contra o `organization_id` solicitado. Ao trocar de empresa, a interface limpa ou oculta números, PINs, convites, conversas e dados CRM anteriores até o carregamento dos dados da empresa selecionada. O endpoint legado da caixa de entrada também exige empresa explícita e filtra o histórico por ela.

## Backup restaurável antes de futura migração

O Supabase de testes está ativo em Postgres 17.12. A consulta de branches do projeto retornou nenhuma branch Supabase isolada, e as migrações listadas atualmente não incluem WhatsApp. A migração desta branch foi validada apenas em PostgreSQL descartável no GitHub Actions; não foi enviada ao banco `vuwbvibolcmuoecdpuqx`.

Procedimento seguro antes de qualquer aplicação futura:

1. No Android, abra Supabase Dashboard → projeto `vuwbvibolcmuoecdpuqx` → Database → Backups. Confira plano, data e disponibilidade do backup. Planos Pro, Team e Enterprise têm backups diários; a retenção varia por plano. Restauração no projeto de testes substituiria o estado atual, portanto não toque em Restore no projeto compartilhado.
2. Faça o backup lógico com Supabase CLI/pg_dump para arquivo protegido fora do projeto, incluindo schema e dados necessários. Backup de banco não contém objetos do Supabase Storage; estes precisam de exportação própria. A CLI pode excluir schemas gerenciados como auth/storage por padrão; esse arquivo, isoladamente, não prova restauração completa do projeto.
3. Para validar que ele é restaurável, restaure-o em um projeto Supabase isolado/temporário já existente ou em Postgres isolado compatível, compare tabelas/contagens críticas, confira RLS/policies/grants, índices, funções e um login de teste, e mantenha uma cópia segura do arquivo e checksum. Não restaure sobre o projeto de testes original.
4. Registre data, origem, checksum, destino isolado, resultado de restauração e limites (Auth, Storage, configurações externas). Só depois da restauração verificada e aprovação explícita se agenda aplicação da migração no Supabase compartilhado.

A documentação Supabase informa que o plano Free não tem backups automáticos; recomenda `supabase db dump` com CLI. No Free, não é possível provar um backup restaurável somente pela tela Android sem ambiente CLI ou projeto de restauração separado. Não contrate plano/add-on para isso; a migração fica preparada até uma cópia restaurável ser verificada.

## Seleção ativa e isolamento multiempresa

O seletor global de empresa ativa lista somente associações atuais do usuário. Se ele tiver várias empresas e nenhuma seleção válida salva, a interface exige escolha; ela nunca seleciona a primeira associação. A preferência local não concede autorização: cada endpoint volta a validar o usuário contra o organization_id solicitado. Ao trocar de empresa, os componentes limpam números, PINs, convites, conversas e dados CRM anteriores e ocultam a tela até os dados da nova empresa carregar. O endpoint legado da caixa de entrada também exige empresa explícita e filtra o histórico pela mesma.

## Compatibilidade entre Works

Comparação read-only das branches e SHAs consultados em 09/12/2026; nenhuma outra branch foi alterada:

| Branch | Áreas de integração | Conflitos que precisam de reconciliação no futuro |
|---|---|---|
| Financeiro `feature/asaas-financeiro-sandbox` | API Asaas, migrações de billing | `.env.example`, `package.json`, workflow WhatsApp e a base do webhook antigo `app/api/whatsapp/route.ts`. A migração de WhatsApp é outro arquivo, mas depende de `organizations`, `organization_members` e tabela antiga `whatsapp_messages`. |
| Operacional `feature/plataforma-operacional-testes` | membros, convites, atribuição e relatórios | Mesmos arquivos compartilhados do financeiro; validar papéis `owner/admin/agent/analyst`, associação de funcionário e página da empresa usada pela caixa de entrada. |
| ADMIN `feature/vendeon-admin` | `app/admin`, `app/api/admin`, migração em `migrations/20261209_test_vendeon_admin.sql` | `.env.example`, `package.json`, workflow e base compartilhada. A migração Admin também está no diretório raiz; não há conflito de caminho/arquivo. Métricas devem contar mensagens sem consultar `whatsapp_secrets`. |
| INTELLIGENCE `feature/vendeon-intelligence` | `app/api/intelligence`, `lib/intelligence`, migração própria | `.env.example`, `package.json`, workflow e base compartilhada. A estrutura de conversas prevê os agentes, mas este branch bloqueia execução IA; qualquer integração futura deve respeitar esse flag e o modo humano da conversa. |

A ordem recomendada para consolidação é: alinhar dependências/manifests e migrações base; financeiro e operacional; ADMIN e INTELLIGENCE; migrar WhatsApp em seguida porque ele depende de fundação multiempresa e papéis; rodar suíte unificada e testes RLS; Preview; homologar Meta; só então solicitar autorização separada para banco compartilhado. Reverter significa desligar os flags no Preview e não aplicar a migração; se migrada no futuro, rollback deve ser revisado para preservar mensagens e tokens e não deve ser um DROP automático.

## Homologação futura com destinatário autorizado (nenhuma mensagem enviada agora)

1. Validar primeiro CI: lint, testes Node simulados Meta, auditoria, TypeScript, build e migração/RLS em Postgres descartável.
2. Configurar o Preview e webhook conforme acima; completar Embedded Signup com conta e número de teste, recusar histórico e concluir na Meta. Nunca registrar novamente o número.
3. Confirmar que o número pertence à empresa certa, o health retorna connected, o histórico de conversas está vazio/isolado e nenhum token aparece na resposta do navegador/logs.
4. Obter autorização explícita para o destinatário e preencher apenas o número de teste aceito em `WHATSAPP_TEST_RECIPIENTS`. Mantenha `WHATSAPP_AI_ENABLED=false`.
5. Em autorização separada, habilitar envio na Preview e enviar uma mensagem de homologação para esse destinatário. Não usar Production nem clientes reais.
6. Responder do destinatário e verificar webhook, conversa, mensagens repetidas, status sent/delivered/read/failed e janela de atendimento. Testar mídia (imagem, áudio, vídeo e documento) com arquivos não confidenciais; testar modelo somente se estiver aprovado na Meta; fora da janela de 24 h validar modelo aprovado + consentimento vigente.
7. Testar atribuição para funcionário da mesma empresa e negar usuário de outra empresa; transferir conversa humano/IA e confirmar que a execução IA continua bloqueada.
8. Revogar consentimento, simular webhook repetido, erro Meta, token expirado e reconexão. Confirmar logs sem token/código/PIN e custo somente com valores fornecidos pela Meta.

## Revisão de armazenamento de tokens\n\nA credencial recebida da Meta é trocada no backend e cifrada com AES-256-GCM, nonce aleatório, tag de autenticação e AAD vinculada ao ID da conta. O token cifrado fica em `whatsapp_secrets`, tabela com RLS sem policy e permissões revogadas para `anon` e `authenticated`; a leitura é somente via `service_role` no servidor. Tokens, códigos OAuth e PIN não são retornados ao navegador nem escritos em logs. A chave de criptografia é independente do App Secret e não deve ser rotacionada sem recriptografar as credenciais existentes; perdê-la torna os tokens ilegíveis. O Preview não tem variáveis próprias no momento da revisão, e nenhuma credencial de produção foi lida ou copiada.\n\n## Testes automatizados e Preview

O workflow valida mensagens Meta simuladas, assinatura HMAC, versão Graph, mídia/modelos, status/deduplicação, consentimento/janela/horários, TypeScript, lint, audit e build. Um job separado PostgreSQL 16 aplica a migração duas vezes e verifica isolamento entre organizações, RLS, acesso secreto e chaves duplicadas. Nenhum teste automatizado envia mensagem externa.

Ao integrar, preservar as verificações de suspensão da versão unificada em whatsapp-server, health e webhook e a autorização do adaptador send-message. A consulta phone_numbers verifica até 100 números e falha de forma segura se o número não aparecer. A Meta documenta prazo de 24 h para sincronização e possível necessidade de novo onboarding. Antes de iniciar, confirmar com a Meta o procedimento para recusa sem solicitar dados. Não desconectar, migrar ou importar. Ver https://developers.facebook.com/documentation/business-messaging/whatsapp/embedded-signup/onboarding-business-app-users/
