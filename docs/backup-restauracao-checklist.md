# Checklist de restauração isolada — VENDEON AI

**Estado: PLANEJAMENTO. Nenhuma restauração executada.**

## Antes de qualquer execução
- Aprovação explícita do usuário para o teste de backup, após revisão de código.
- Configurar segredos em **ambiente protegido** do GitHub Actions, com aprovação obrigatória e acesso limitado. Evitar secrets gerais do repositório quando possível.
- Confirmar endpoint PostgreSQL, usuário com acesso suficiente e certificados TLS; não registrar valores em logs.
- Conferir que o workflow manual não será disponibilizado na branch padrão antes da revisão. O GitHub exige o workflow presente na branch padrão para a opção de disparo manual.
- Criar banco PostgreSQL 17 **descartável**, sem ligação com o Supabase real, para ensaio. Não reutilizar a base de produção.
- Validar capacidade de espaço, timeout, permissões e retenção do artefato.

## Validação em etapas
1. Executar exportação com `pg_dump` de todas as estruturas acessíveis ao usuário do banco; registrar versão do cliente e código de saída.
2. Criptografar dump e excluir arquivo claro do runner antes de enviar artefato. **O runner ainda manipula plaintext temporário**; usar proteção de ambiente e segredos adequados.
3. Descriptografar em ambiente isolado e executar `pg_restore --list`; essa etapa valida leitura do arquivo, **não** prova restauração.
4. Restaurar em instância efêmera PostgreSQL 17 usando `pg_restore --exit-on-error`. Identificar incompatibilidades de roles, extensões e objetos gerenciados pelo Supabase.
5. Comparar inventário de esquemas/tabelas/funções/políticas, contagens e dados de amostra com a origem, sem expor dados privados em logs.
6. Documentar exclusões, falhas e dependências externas; se houver falha, **não** declarar o backup restaurável.
7. Testar procedimento de recuperação da chave e download do artefato criptografado.
8. Inventariar separadamente Storage (objetos físicos), Auth externo, configurações de projeto, segredos, Edge Functions e integrações.

## Limitações importantes
- Um dump do PostgreSQL não inclui os arquivos físicos do Storage nem configurações externas.
- Banco PostgreSQL genérico pode não reproduzir automaticamente serviços e roles gerenciados pelo Supabase.
- O backup completo do projeto só estará confirmado após a cobertura desses componentes e restauração verificada.
- Nenhuma migração ou escrita na produção é necessária para preparar o plano.
