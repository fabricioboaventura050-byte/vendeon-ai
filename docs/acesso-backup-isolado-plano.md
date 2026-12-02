# Acesso de backup: plano e validação (NÃO EXECUTADO)

Status em 2026-12-02: apenas planejamento. Não criar role, não redefinir senha, não executar dump real e não publicar até haver caminho de restauração validado.

## Descoberta documental
A documentação oficial do Supabase sobre restauração para self-hosted recomenda exportações separadas de roles, schema e data com `supabase db dump`. Ela alerta que `pg_dump` puro inclui componentes internos Supabase e pode produzir erros de permissão na restauração. Portanto o workflow experimental `backup-postgres-manual.yml` NÃO deve ser considerado backup completo e restaurável da plataforma. Também não inclui objetos binários do Storage.

Referência: https://supabase.com/docs/guides/self-hosting/restore-from-platform

## Acesso exclusivo: pré-condições
- Identificar o escopo necessário para leitura de roles, schemas, dados, auth e storage metadata, e limites do privilégio `pg_read_all_data`.
- Avaliar impacto da criação de um login PostgreSQL em produção, incluindo pooler, RLS, dados sensíveis e rotação de credenciais.
- Não gravar senhas em arquivos, commits, logs ou mensagens.
- Preparar credenciais somente em armazenamento protegido, após revisão de permissões e aprovação específica.
- Não criar login na produção enquanto vigorar a restrição de nenhuma alteração antes do backup.
- Se a política for alterada, obter aprovação explícita de exceção, escopo e rollback antes de executar qualquer DDL.

## Teste isolado
- Usar PostgreSQL temporário com dados sintéticos.
- Criar login de leitura apenas nesse banco de teste, verificar que SELECT funciona e INSERT/UPDATE/DELETE falham.
- Gerar dump sintético e restaurar em outro banco temporário, verificar contagens, constraints e schemas.
- Registrar execução e evidências. Workflow `teste-restauracao-ficticia.yml` ainda não foi executado.
- Teste sintético NÃO demonstra que o backup real do Supabase é restaurável.

## Próxima etapa
Redesenhar o backup segundo as recomendações oficiais de exportação de roles/schema/data; incluir escopo de Storage separadamente; executar apenas após credenciais e teste de restauração em ambiente isolado. Nenhuma operação em produção foi autorizada implicitamente por este documento.
