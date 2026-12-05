# VENDEON AI

Aplicação Next.js e Supabase em desenvolvimento. A branch `feature/whatsapp-integracao-validada` é exclusivamente de testes; nenhuma alteração aqui deve ser publicada em produção sem backup restaurável e autorização.

## Implementado nesta branch

- Cadastro e login pelo Supabase Auth, com criação automática de empresa e papel de proprietário.
- Dados separados por empresa com Row Level Security.
- Cadastro e consulta de clientes, oportunidades do funil e produtos.
- Permissões de proprietário, administrador, atendente e analista aplicadas no banco para os fluxos disponíveis.
- Caixa de entrada lê mensagens conforme as empresas do usuário.
- Webhook valida assinatura da Meta e associa mensagens ao telefone configurado na empresa.
- Rotas de envio real pelo WhatsApp e de respostas por IA permanecem bloqueadas.
- Convites, funções da equipe, notificações e relatórios usam os dados do ambiente de testes.
- Cobranças Asaas ficam restritas ao Sandbox; pagamento só ativa a assinatura após webhook autenticado e persistido no servidor.
- Cartões são coletados somente na página hospedada pelo Asaas; a VENDEON não recebe PAN ou CVV. IA e envio real pelo WhatsApp continuam bloqueados.

## Banco de dados

`schema.sql` é um esquema inicial para um projeto Supabase novo e vazio. Não o execute sobre um banco existente. Para mudanças em bancos existentes, use migrações revisadas no ambiente correto.

## Variáveis de ambiente

Configure `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` no front-end. As variáveis `SUPABASE_SERVICE_ROLE_KEY`, `META_APP_SECRET` e `WHATSAPP_VERIFY_TOKEN` são somente do servidor e nunca devem receber o prefixo `NEXT_PUBLIC_`.

O módulo financeiro requer, somente no Preview, `ASAAS_SANDBOX_ENABLED=true`, `ASAAS_SANDBOX_API_KEY`, `ASAAS_SANDBOX_WEBHOOK_TOKEN` (token distinto da chave de API), `ASAAS_SANDBOX_ACCOUNT_ID` e `ASAAS_SANDBOX_RETURN_URL` apontando para o domínio de Preview. A API usa endereço Sandbox fixo; sem todas as variáveis, as rotas de cobrança e webhook retornam indisponível.

Cada empresa configura o ID numérico do telefone Meta nas configurações. A configuração do webhook, a verificação com uma conta de teste autorizada e o recebimento real ainda precisam ser validados antes de considerar a integração operacional. Não há envio real habilitado nesta branch.

## Desenvolvimento

```bash
npm ci
cp .env.example .env.local
npm run dev
```

A branch tem validação de tipos, lint, build e auditoria de dependências no GitHub Actions. Não publique em produção antes de concluir o backup completo e restaurável, revisar os controles de acesso e testar a integração com destinatários de teste autorizados.

