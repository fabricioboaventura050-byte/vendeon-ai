# Plano de backup PostgreSQL — VENDEON AI (RASCUNHO, NÃO EXECUTADO)

## Limites e estado
- Somente preparação em branch isolada. Nenhum backup foi criado ou validado.
- Nenhuma migração, restauração, alteração de produção, IA ou publicação foi autorizada.
- O workflow só poderá ser acionado manualmente, **depois** de revisão, configuração de secrets e aprovação específica.
- O GitHub Actions não tem acesso ao banco apenas porque o conector Supabase do ChatGPT está autorizado.

## Segredos a configurar no GitHub (Settings > Secrets and variables > Actions)
- `BACKUP_PGHOST`: hostname do **pooler de sessão** ou endpoint PostgreSQL acessível ao runner, conforme painel Supabase; não usar URL no chat.
- `BACKUP_PGPORT`: porta correspondente (ex.: a indicada no painel).
- `BACKUP_PGUSER`: usuário do banco com permissões necessárias para exportar todos os esquemas relevantes.
- `BACKUP_PGPASSWORD`: senha desse usuário, exclusivamente no GitHub Secrets.
- `BACKUP_PGDATABASE`: nome do banco.
- `BACKUP_GPG_PASSPHRASE`: frase longa e exclusiva para criptografia do artefato.

**Não** inserir valores em arquivos, commits, mensagens de chat ou logs. Considerar credencial temporária com privilégios mínimos e revogação após o backup. A execução requer acesso de rede e TLS válido.

## Etapas propostas
1. Revisar o escopo real do banco: esquemas `public`, `auth`, `storage`, `realtime`, extensões, roles, políticas, funções e outros objetos.
2. Rodar `pg_dump` do banco inteiro em formato customizado (inclui definição e dados dos objetos exportáveis pelo usuário). O dump não inclui arquivos binários do Storage, segredos externos, configurações de projeto, nem todos os objetos globais do cluster.
3. Criptografar imediatamente o dump com GPG antes de subir qualquer artefato.
4. Restaurar o dump em **PostgreSQL 17 efêmero**, fora do Supabase de produção, e registrar falhas; essa restauração pode revelar dependências específicas do Supabase que exigem tratamento.
5. Conferir objetos, contagens e dados necessários com validações apropriadas sem publicar dados nos logs.
6. Guardar o artefato cifrado com retenção curta; depois decidir destino seguro de longo prazo e testar recuperação da chave.
7. Exportar e validar separadamente arquivos do Storage, se existirem, e configurações/segredos de serviços fora do banco.

## Critério de aprovação
Só declarar **backup completo e restaurável** depois de inventário, execução, restauração sem falhas, verificação de integridade e cobertura de componentes fora do banco. Um `pg_dump` bem-sucedido isoladamente não basta.

## Observações
- O plano Free pode não oferecer backups automáticos.
- Os secrets do GitHub ficam indisponíveis para algumas execuções não confiáveis; nunca habilitar em pull requests.
- O workflow de rascunho não deve ser promovido à branch principal antes de revisão.
