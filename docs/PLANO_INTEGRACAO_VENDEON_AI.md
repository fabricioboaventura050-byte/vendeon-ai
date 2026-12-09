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

- Manter `test:commercial`, `test:asaas` e `test:admin` como contratos independentes.
- Definir `test` como sequência dos três contratos; manter `test:e2e` separado porque depende do Chromium e do servidor de produção local.
- Definir `build` como `npm run test && next build`; no CI, executar depois `npm run test:e2e`.
- Preservar os scripts comuns `dev`, `start` e `lint`; combinar dependências de navegador e módulos, depois gerar um único `package-lock.json` revisável.
- No estado atual, comercial usa Next 16.4.5/React 19.3.1/ESLint 10.16.0, Asaas inclui `test:asaas`, e Work 3 acrescenta `test:admin`. Não escolher um `package.json` de branch inteira.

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
- A comparação atual com feature/integracao-final-vendeon-ai registra 44 commits à frente no site e 16 à frente na base, desde o ancestral comum 9832855. O PR #1 está aberto como draft e o GitHub informa mergeable=true. A divergência ainda requer uma branch de integração de teste e validação completa; não é autorização para merge.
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

O aviso observado era `npm warn Unknown env config \"cache-dir\"`. A branch mantém apenas `scripts/vercel-install.sh`, chamado por `vercel.json` como comando de instalação. Ele normaliza o alias de cache para `npm_config_cache`, remove o alias desconhecido e executa `npm ci --no-audit --no-fund`. O wrapper customizado de build foi removido; Next.js usa o build padrão. Os logs do Preview READY em `a06ed16` não registram o aviso `cache-dir`. Na consolidação, revisar `vercel.json` e o install command antes de reutilizá-los no ambiente integrado.

## Estado de validação e limitações

- CI do PR #1 no commit comercial `a06ed16f9afb993c17c4ad39258416129a5eb06f`: `npm ci`, audit (`0 vulnerabilities`), lint, contratos comerciais e build passaram.
- A suíte Playwright/Axe passou 30/30: 14 rotas em Chromium desktop (1440×900) e em perfil móvel Pixel 7 (390×844), mais teste de link para pular conteúdo e navegação/menu nos dois tamanhos. Todos os checks Axe configurados passaram; não houve overflow horizontal. Orçamento de smoke local: DOMContentLoaded < 5 s e HTML < 400 KB. Isso não equivale a Core Web Vitals reais.
- O workflow salvou capturas e relatório Playwright como artifact no GitHub Actions: https://github.com/fabricioboaventura050-byte/vendeon-ai/actions/runs/48201842381.
- O teste estático também verifica as 14 rotas, H1/metadados, links internos, navegação, breakpoints, foco, movimento reduzido, preços indicativos e estado inativo do formulário e da IA.
- Revisão de conteúdo: planos continuam provisórios e sem checkout; VICK AI/ALFA AI/NEXUS AI não executam; WhatsApp, convites, relatórios e pagamentos não validados aparecem como planejados, em preparação ou indisponíveis; pré-lançamento não coleta dados; termos e privacidade são minutas.
- Os valores comerciais START/Inicial R$ 59,90, PRO/Profissional R$ 129,90 e BUSINESS/Empresarial R$ 249,90 coincidem com a documentação da branch financeira. A branch comercial não altera dados ou migrações.
- ESLint 10.16.0 e lint passam, mas `npm ci` ainda registra avisos ERESOLVE: eslint-plugin-import, eslint-plugin-jsx-a11y e eslint-plugin-react declaram peers até ESLint 9. Não ocultar com `legacy-peer-deps`; revisar novamente quando upstream atualizar essas faixas. Auditoria de dependências reportou zero vulnerabilidades.
- Vercel Preview `https://vendeon-1gd42waah-vendeon-ai.vercel.app` está READY no mesmo commit. Proteção SSO impede acesso público; não foi tentado login nem criado bypass. O usuário pode abrir direto se já tiver acesso Vercel.
- A suíte automatizada não substitui leitura manual por leitor de tela, avaliação visual humana em dispositivos reais ou medição de Core Web Vitals. Capturas estão no artifact de CI.
- O PR #1 permanece aberto como draft, sem merge. A base e o site ainda divergem (44/16 commits); a compatibilidade dos caminhos está mapeada, mas a homologação pós-consolidação ainda falta.

Nenhum merge, mudança de produção ou banco, migração, contratação, cobrança real, mensagem ou ativação de IA ocorreu.
