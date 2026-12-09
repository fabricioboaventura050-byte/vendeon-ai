# Integração oficial WhatsApp Business — estado da branch

## Base e compatibilidade

Branch: `feature/whatsapp-integracao-final`, baseada em `feature/whatsapp-integracao-validada` (commit de base `3ebb2d0e5faff1bae72e2e0e01caeaebeaffc79c`). O banco compartilhado não foi alterado e nenhum merge foi feito.

A integração existente recebia texto por webhook e verificava assinatura, mas não tinha conta/token por empresa, conversas, mídia, consentimento, status, modelos ou envio funcional. A migração `migrations/20261209_whatsapp_cloud_api.sql` prepara essas tabelas e políticas RLS; contém transação idempotente e não foi aplicada ao Supabase.

## Implementação na branch

- `POST /api/whatsapp/signup`: inicia estado CSRF de uso único e conclui Embedded Signup; troca o código no servidor, confere WABA/telefone pela Graph API e guarda token cifrado AES-256-GCM fora das tabelas acessíveis a usuários.
- `GET /api/whatsapp/accounts`: lista somente metadados não secretos da empresa autenticada.
- `GET/POST /api/whatsapp/messages`: histórico isolado por empresa e envio oficial de texto, mídia e modelo aprovado.
- `POST /api/whatsapp/media` e `GET /api/whatsapp/media/[mediaId]`: upload para a Meta e download autenticado de mídia vinculada à empresa.
- `GET/POST /api/whatsapp`: verificação e recebimento de eventos assinados; aceita vários números por evento, persiste mensagens e mídia, atualiza status de envio/entrega/leitura/falha e ignora duplicatas.
- `GET/PATCH /api/whatsapp/conversations`: histórico de conversas, atribuição/transferência a membros da mesma empresa, resolução e modo humano/IA. IA segue fechada por padrão e agente selecionável entre VICK AI, ALFA AI e NEXUS AI; a mudança para IA retorna 403.
- `GET /api/whatsapp/templates`: sincroniza modelos e seus estados diretamente da Meta.
- `PUT /api/whatsapp/consents`: registra ou revoga consentimento com origem.
- `GET/PUT /api/whatsapp/hours`: configura horário e fuso da empresa.
- `GET /api/whatsapp/health` e `GET /api/whatsapp/usage`: verifica a conexão e resume volume/categorias/custos efetivamente informados. Custo monetário permanece nulo quando a Meta não fornece valor; a plataforma não inventa tarifas.

A tela `/empresa/whatsapp` inicia o Embedded Signup. A caixa de entrada existente já atualiza a cada cinco segundos e lê mensagens sob RLS. O envio usa a API nova e fica bloqueado por padrão; para qualquer teste de envio, ambos `WHATSAPP_SEND_ENABLED=true` e um destinatário autorizado em `WHATSAPP_TEST_RECIPIENTS` são necessários. Ainda assim, não habilitar sem confirmação de que o número é destinatário de teste.

A janela de 24 horas é verificada pelo instante da última mensagem recebida; fora dela, somente modelo aprovado e consentimento registrado são aceitos. Segredos não são enviados ao cliente nem registrados em logs. Os agentes VICK AI, ALFA AI e NEXUS AI não são acionados; a rota de IA permanece desativada.

## Testes e bloqueios de ativação

O workflow roda lint, testes unitários com respostas simuladas da Graph API, auditoria, TypeScript e build. Também inicia PostgreSQL 16 descartável, aplica a migração duas vezes e verifica isolamento por empresa, acesso negado aos tokens e bloqueio de escrita privilegiada. Isto não aplica migração ao banco Supabase compartilhado.

Credenciais e aprovações da Meta não são necessárias para os testes simulados, mas são necessárias para concluir OAuth e provar conexão real. O teste Meta precisa de App ID, App Secret, Config ID/redirect URI, permissões aprovadas, webhook inscrito e número destinatário de teste. Os envs têm nomes em `.env.example`; nunca enviar segredos pelo chat. Até essa configuração segura, `WHATSAPP_SEND_ENABLED` permanece false e a allowlist vazia.

## Compatibilidade com os outros Works

Comparação das branches com a referência, sem escrever nelas:

| Work | Branch | Sobreposição observada |
|---|---|---|
| Work 1 — Asaas | `feature/asaas-financeiro-sandbox` (32 commits à frente da referência) | `.env.example`, `package.json`, `schema.sql`; seus arquivos de workflow e APIs financeiras são separados. |
| Work 1 — operacional | `feature/plataforma-operacional-testes` (20 commits à frente) | Herda mudanças Asaas e adiciona workflow/docs/testes próprios; permissões/equipe são relevantes para atribuição de conversas. |
| Work 2 — comercial | `feature/site-comercial-vendeon-ai` (40 commits à frente, divergiu por 1 commit) | `package.json` e `package-lock.json`; suas páginas e CSS comerciais ficam sob `app/comercial`. |
| Work 3 — VENDEON ADMIN | `feature/vendeon-admin` (33 commits à frente) | Herda Asaas e adiciona `app/admin`, rotas/admin e migração própria sob `app/admin/migrations`; painel global deve consumir métricas sem ler tokens WhatsApp. |

A branch desta integração altera `.env.example`, `package.json`, workflow WhatsApp, novas rotas WhatsApp e uma migração top-level dedicada. Antes de consolidação, reconciliar env/scripts/dependências com os Works 1–3 e validar as políticas de equipe e RLS; nenhuma dessas branches foi modificada.
