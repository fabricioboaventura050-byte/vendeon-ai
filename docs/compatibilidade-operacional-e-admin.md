# Preparação de módulos operacionais e VENDEON ADMIN

**Status:** revisão de código em branch de testes, 2026-12-09. Não representa homologação em produção.  
**Base:** `feature/integracao-final-vendeon-ai`. Esta branch é independente e não integra nem altera outras branches.

## Estado observado

| Módulo | Estado no código-base | Limites conhecidos |
| --- | --- | --- |
| Equipe e permissões | Página `/equipe`; funções de banco validam ações de proprietário/administrador. Convites usam token aleatório de 256 bits, armazenam SHA-256, expiram em 7 dias e exigem o mesmo e-mail. | Não há envio de e-mail; o administrador compartilha o link. Gestão usa procedimentos SQL protegidos por papel. |
| CRM | Cadastro e edição de clientes e oportunidades na página principal; regras por empresa e papel estão nas políticas do banco. | A operação depende das credenciais e políticas do Supabase de testes disponíveis no Preview. |
| Relatórios | Página `/relatorios`, período de 7 ou 30 dias, consultas limitadas a 5.000 leads e mensagens; totais de clientes e produtos usam contagem do banco. | A soma de oportunidades ganhas é uma estimativa do CRM, não receita recebida. Séries são calculadas no cliente. |
| Notificações | Página `/notificacoes`; consulta por usuário, atualização de leitura restrita à coluna `read_at`, atualização manual/foco e polling de 30 s quando a página está visível. | Não envia e-mail, WhatsApp nem notificações push. |
| Agentes configuráveis | Preferências e identidade visual podem ser preparadas; no esquema revisado, `active` tem valor padrão e restrição que o mantém falso. | Execução de IA continua desativada e fora do escopo desta branch. |
| Asaas Sandbox | Preparado isoladamente em `feature/asaas-financeiro-sandbox`; endpoint do provedor é fixo no Sandbox e bloqueia ações quando a flag não é literalmente `true`. | A validação final depende das variáveis secretas no Preview; a flag deve permanecer `false` até homologação. |
| VENDEON ADMIN | **Não implementado.** Não foi encontrada rota ou permissão global de administração. | Não tratar proprietário/administrador de uma empresa como administrador global da plataforma. |

## Compatibilidade prevista

- Catálogo comercial/financeiro usa os mesmos nomes e valores provisórios: Inicial — R$ 59,90; Profissional — R$ 129,90; Empresarial — R$ 249,90.
- O checkout financeiro deve permanecer isolado no Sandbox e somente conceder acesso após confirmação verificada no servidor.
- CRM, equipe, relatórios e notificações devem continuar escopados à empresa e às políticas RLS; telas não substituem autorização de servidor/banco.
- O painel VENDEON ADMIN futuro precisa de um privilégio global separado, guardado no servidor e auditável. Esse privilégio ainda não existe e não pode ser inferido das funções `owner` ou `admin` da empresa.
- A unificação exige comparação de migrações, rotas e variáveis de ambiente, seguida de revisão e aprovação explícita. Esta branch não abre nem executa merge.

## Verificações e pendências

- Contratos automatizados desta branch cobrem o escopo das permissões, armazenamento de convites, dados das notificações, limites dos relatórios e estado desligado dos agentes.
- Testes de integração com Supabase dependem das variáveis de Preview; esta revisão não escreve dados nem executa migrações.
- Proteção contra senhas vazadas continua sujeita ao recurso/plano habilitado no projeto Supabase; nenhum plano pago foi contratado.
- Não foram criados usuários, convites, pagamentos, cobranças ou notificações durante a revisão.
