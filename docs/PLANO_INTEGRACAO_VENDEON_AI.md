# Plano de integração da VENDEON AI

Data: 09/12/2026  
Ambiente: branches de teste e Previews  
Estado: preparação e homologação em branches; nenhum merge ou deploy de produção foi executado.

## Responsabilidades

| Work | Responsabilidade | Caminhos de trabalho |
| --- | --- | --- |
| Work 1 | Plataforma, autenticação, multiempresa e financeiro Asaas Sandbox | /, painel, /api/billing/*, /api/asaas/*, contratos financeiros e migrações |
| Work 2 | Site comercial | app/comercial/*, conteúdo institucional, CSS isolado e testes comerciais |
| Work 3 | VENDEON ADMIN | /admin/* quando definido pelo Work 3, rotas server-side, auditoria e testes |

Preservar cada branch original. Fazer consolidação somente em uma branch de integração de teste com revisão por PR. O PR #1 permanece aberto como draft. Não publicar em produção, executar migrações, iniciar cobranças ou ativar IA.

## Mapa de rotas e fronteiras

| Módulo | Rotas/arquivos | Regras |
| --- | --- | --- |
| Plataforma | /, painel e app/globals.css | Supabase Auth e RLS com escopo da organização |
| Financeiro | /planos, /api/billing/*, /api/asaas/webhook | Sandbox; registros ligados a organization_id; confirmação server-side e idempotência |
| Comercial | 14 rotas /comercial/*, layout próprio | Conteúdo sem sessão, banco, checkout ou envio de inscrições |
| VENDEON ADMIN | reservar /admin/* para o Work 3 | Papel global do proprietário validado no servidor e ações auditadas |

/comercial/planos é conteúdo institucional; /planos é a área financeira. CTAs comerciais não devem abrir checkout. IA, respostas automáticas, convites, relatórios, afiliados, suporte e pagamentos só podem ser anunciados como operacionais quando a equipe responsável concluir implementação e homologação.

O CSS comercial foi escopado em .comercial-site, inclusive variáveis e seletores compartilhados como .breadcrumb, .avatar, .active e .eyebrow, para reduzir vazamento ao painel.

## Dependências e scripts para consolidar

As branches comercial e financeira alteram package.json e package-lock.json. Combinar os scripts sem sobrescrever a suíte de outro Work:

- lint: lint do repositório integrado.
- test:commercial: contrato estático das 14 rotas comerciais.
- test:asaas: suíte contratual do financeiro.
- test:admin: suíte do Work 3 quando existir.
- test: executar todas as suítes de módulos.
- build: next build depois das validações relevantes.

A branch comercial usa ESLint 10.16.0 com eslint-config-next 16.4.5 e Next 16.4.5. A suíte e o lint passam no GitHub Actions. ESLint 9 está em fim de vida. Porém eslint-plugin-import, eslint-plugin-react e eslint-plugin-jsx-a11y ainda declaram faixas de peer dependency que terminam na versão 9, gerando avisos npm com ESLint 10. As versões instaladas executaram o lint com sucesso. Não mascarar os avisos com legacy-peer-deps; reavaliar quando os plugins publicarem suporte formal e então alinhar o lockfile.

Antes de integrar, usar Node 22+, npm ci, npm audit, lint, TypeScript, contratos por módulo e next build. Resolver o lockfile final em uma alteração revisável. O workflow comercial foi atualizado para Node 22.

## Autenticação, permissões e dados

1. Manter a plataforma sob Supabase Auth e RLS. Consultas de clientes, produtos, conversas e cobranças precisam impor a empresa no servidor e no banco.
2. Restringir cobrança e cancelamento a papéis gerenciais da empresa. Ativar assinatura apenas após webhook validado no servidor; proteger idempotência de requisição, pagamento e evento do provedor.
3. Manter API keys Asaas, tokens de webhook, chave de serviço Supabase e segredos Meta apenas em variáveis server-side de Preview/teste. Não copiar credenciais reais para teste.
4. Não reutilizar o papel de funcionário da empresa para acesso de administrador global. Work 3 define e verifica no servidor um papel independente de proprietário em cada rota administrativa. Auditar ações entre empresas. Nunca enviar service role ao cliente.
5. Homologar usuário anônimo, proprietário, gerente, funcionário, usuário de outra empresa e proprietário global com dados sintéticos; validar que cada perfil não ultrapassa seu escopo.
6. Manter Asaas Sandbox fechado até homologação, sem cobrança real. Manter envio Meta real bloqueado e IA desativada.

## Compatibilidade e conflitos

- As páginas estão em app/comercial/*; não ocupam as rotas de raiz, /planos ou /api/*.
- app/comercial/site.css está escopado. Preservar app/layout.tsx e app/globals.css da plataforma.
- package.json e package-lock.json são os conflitos conhecidos entre área comercial e financeira. Mesclar os scripts em vez de escolher uma branch inteira.
- O site comercial não tem migrações. Migrações financeiras/Admin pertencem aos Works 1 e 3; não executar nesta fase.
- A comparação atual com feature/integracao-final-vendeon-ai registra 30 commits exclusivos comerciais e 16 commits exclusivos na base desde o ancestral comum. O GitHub marca o PR #1 como aberto, draft e mergeable. Isso não substitui validação em branch integrada.
- O projeto Vercel protege os Previews com SSO. Não criar bypass ou link temporário público para completar inspeção visual.

## Sequência de homologação

1. Work 1 revisa a plataforma e mantém RLS, Asaas Sandbox, bloqueio de envio e IA desligados.
2. Revisar o diff comercial e consolidar o PR #1 somente em branch de teste; manter draft até a revisão visual manual.
3. Work 3 prepara a área administrativa em sua branch. Revisar permissão global separadamente de papéis de empresa.
4. Resolver scripts/dependências e regenerar o lockfile uma vez. Rodar npm ci, audit, lint, TypeScript, todos os contratos e build.
5. No Preview integrado, homologar:
   - 14 rotas em celular e desktop, navegação por teclado, foco, contraste, leitor de tela e overflow;
   - CRM, equipe, relatórios, notificações e Admin com duas empresas sintéticas;
   - Asaas Sandbox em Pix, boleto e cartão de teste, webhook válido/inválido/duplicado, renovação, cancelamento e inadimplência;
   - envio Meta e agentes de IA sem execução real.
6. Anexar resultados e capturas; só declarar prontidão comercial após revisão visual, segurança e fluxos financeiros/administrativos aprovados.

## Cache do npm na Vercel

Logs anteriores mostravam npm warn Unknown env config "cache-dir". Scripts curtos em scripts/vercel-install.sh e scripts/vercel-build.sh normalizam a variável para cache e removem a variante desconhecida antes de executar npm. O Preview mais recente concluiu READY sem registrar o aviso cache-dir. O primeiro protótipo foi recusado pelo limite de 256 caracteres de vercel.json; foi substituído por scripts no repositório. vercel.json define comandos de instalação/build para deployments desta branch e precisa ser revisto na consolidação, pois altera o processo de build a partir do repositório.

## Estado de validação e limitações

- CI do PR #1 no commit comercial fab9072: instalação, audit de alta gravidade, lint, teste comercial e build passaram. O Preview ficou READY e pré-renderizou 23 páginas, incluindo as 14 comerciais.
- scripts/test-commercial-routes.mjs verifica as 14 rotas, H1, metadata, destinos de links, estrutura do menu acessível, breakpoints, foco, redução de movimento, preços de referência e estados inativos do formulário/IA.
- A branch financeira foi revisada anteriormente: preços coincidem com os planos e o contrato Asaas passou 6/6; o workflow financeiro concluiu lint, audit, TypeScript e build. Nenhuma branch financeira foi alterada nesta revisão.
- Acesso visual interativo permanece bloqueado pela tela de autenticação Vercel desta sessão. Não tentamos login nem criamos link temporário de acesso. As verificações disponíveis são estáticas e CI; faltam capturas/avaliação visual manual, leitor de tela e métricas Core Web Vitals.
- Termos e política são minutas pendentes de revisão jurídica. Preços são propostas; waitlist não coleta dados; recursos não homologados são apresentados como planejados ou indisponíveis.

Nenhum merge, mudança de produção ou banco, migração, contratação, cobrança real, mensagem ou ativação de IA ocorreu.
