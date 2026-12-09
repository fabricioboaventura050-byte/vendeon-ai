# Integração da área comercial — VENDEON AI

Data de referência: 09/12/2026  
Branch: `feature/site-comercial-vendeon-ai`  
Branch de integração prevista: `feature/integracao-final-vendeon-ai`

## Escopo e rotas

A área comercial é isolada em `app/comercial/` e contém 14 rotas:

- `/comercial`
- `/comercial/academy`
- `/comercial/agentes`
- `/comercial/ajuda`
- `/comercial/faq`
- `/comercial/funcionalidades`
- `/comercial/partners`
- `/comercial/planos`
- `/comercial/pre-lancamento`
- `/comercial/privacidade`
- `/comercial/security`
- `/comercial/sobre`
- `/comercial/support`
- `/comercial/termos`

Os valores de planos estão marcados como provisórios; pré-lançamento não envia nem guarda inscrições; termos e privacidade são minutas; WhatsApp e IA são apresentados como não validados/desativados.

## Arquivos da área comercial

- `app/comercial/SiteShell.tsx` — navegação comum, menu móvel, links institucionais e rodapé.
- `app/comercial/layout.tsx` — layout e metadados da seção.
- `app/comercial/site.css` — identidade visual, estados responsivos, foco e movimento reduzido.
- `app/comercial/page.tsx` — apresentação inicial e ilustração da interface.
- `app/comercial/academy/page.tsx` — VENDEON Academy.
- `app/comercial/agentes/page.tsx` — VICK AI, ALFA AI e NEXUS AI, sem execução.
- `app/comercial/ajuda/page.tsx` — central informativa.
- `app/comercial/faq/page.tsx` — perguntas frequentes.
- `app/comercial/funcionalidades/page.tsx` — status dos recursos.
- `app/comercial/partners/page.tsx` — programa de parceiros.
- `app/comercial/planos/page.tsx` — valores provisórios sem contratação.
- `app/comercial/pre-lancamento/page.tsx` — formulário desativado.
- `app/comercial/privacidade/page.tsx` — minuta de privacidade.
- `app/comercial/security/page.tsx` — informações de segurança e pendências.
- `app/comercial/sobre/page.tsx` — apresentação do projeto.
- `app/comercial/support/page.tsx` — proposta de suporte.
- `app/comercial/termos/page.tsx` — minuta de termos.

## Ajustes feitos nesta revisão

- `app/comercial/site.css`: contraste de textos pequenos e links corrigido nos fundos claros, com exceção de cores com contraste apropriado na faixa escura; cinzas de texto e números em cartões escurecidos.
- Mantidos foco visível, navegação por teclado, menu responsivo e suporte a movimento reduzido. CSS da seção continua escopado em `.comercial-site`.
- `playwright.config.mjs` e `tests/e2e/commercial-routes.spec.mjs`: teste visual automatizado em Chromium desktop e Pixel 7, aplicado a todas as 14 rotas, com Axe, overflow, H1/main, link de pular conteúdo, menu e orçamentos de carregamento.
- `.github/workflows/commercial-validation.yml`: validação executa instalação limpa, audit, lint, testes estáticos, build, Chromium e E2E; armazena capturas/relatório.
- `scripts/vercel-install.sh` e `vercel.json`: corrigem o alias `cache-dir` no ambiente npm de instalação; wrapper customizado de build foi removido para manter o build padrão do Next.
- `package.json` e `package-lock.json`: scripts e dependências comerciais/Playwright; requerem reconciliação com os scripts financeiros e administrativos na branch integrada.
- `docs/PLANO_INTEGRACAO_VENDEON_AI.md`: plano com ownership, segurança, conflitos e passos de homologação.

## Comparação para futura integração

Comparação atual com `feature/integracao-final-vendeon-ai`: 44 commits à frente na branch comercial e 16 commits à frente na base, desde merge base `9832855`. O PR #1 continua aberto como draft e o GitHub informa `mergeable=true`; isso é estado técnico do PR, não aprovação para integrar. A base usada pelo PR é `62d58e0`.

Os caminhos `/comercial/*` não colidem com as rotas do painel, financeiras ou reservadas `/admin/*`. O CSS da área comercial é escopado. As diferenças de arquivos que exigem resolução coordenada são `package.json` e `package-lock.json`; `vercel.json` e `scripts/vercel-install.sh` devem ser revisados antes de adotar o comando de instalação no ambiente integrado.

Work 1 mantém `test:asaas` e atualmente executa esse contrato antes do build. Work 3 acrescenta `test:admin`; a suíte E2E comercial é `test:e2e` e precisa de Chromium. Consolidação proposta: preservar `test:commercial`, `test:asaas`, `test:admin`; definir `test` para os três contratos; manter `test:e2e` separado no workflow; executar `build` como `npm run test && next build`; regenerar um único lockfile depois de combinar dependências. As versões de Next/React/ESLint coincidem nas branches consultadas, mas o conjunto comercial acrescenta `@playwright/test` e `@axe-core/playwright`.

Work 3 mantém `/admin/*` e as verificações de papel global, separadas dos papéis multiempresa. Não misturar permissões de funcionários com acesso global; validar cada rota administrativa no servidor, auditar ações e nunca expor service role. Esta branch não implementa nem modifica o painel administrativo.

## Homologação automatizada e limites

Validação no commit `a06ed16f9afb993c17c4ad39258416129a5eb06f`:

- GitHub Actions: `npm ci`, audit com zero vulnerabilidades, lint, testes estáticos comerciais e build passaram.
- Playwright/Axe: 30/30 testes passaram, cobrindo 14 rotas em desktop (1440×900) e viewport móvel Pixel 7 (390×844), além de navegação e link para pular conteúdo nos dois tamanhos.
- Sem violações Axe nos critérios configurados e sem overflow horizontal. Orçamentos locais: DOMContentLoaded menor que 5 s e HTML abaixo de 400 KB; não representam métricas Core Web Vitals.
- Capturas e relatório: https://github.com/fabricioboaventura050-byte/vendeon-ai/actions/runs/48201842381.
- A comparação de planos bate com o módulo financeiro: START/Inicial R$ 59,90; PRO/Profissional R$ 129,90; BUSINESS/Empresarial R$ 249,90. São valores provisórios; não há checkout ou contratação operacional.
- O conteúdo indica agentes de IA sem execução, WhatsApp não validado, pagamentos e relatórios sujeitos a homologação, parceiros/suporte em preparação e pré-lançamento sem coleta de dados. Termos e privacidade são minutas.
- O ESLint 10.16.0 executa lint com sucesso, mas o npm ainda avisa que eslint-plugin-import, eslint-plugin-jsx-a11y e eslint-plugin-react declaram peers somente até ESLint 9. Não foi usado `legacy-peer-deps`; acompanhar atualização dos plugins.
- O aviso npm `Unknown env config cache-dir` não aparece nos logs de build do Preview READY para este commit. `vercel.json` define só o comando de instalação por wrapper de normalização.
- Preview READY: https://vendeon-1gd42waah-vendeon-ai.vercel.app. O domínio usa autenticação SSO Vercel; quem já tem acesso à equipe deve abrir diretamente. Nenhuma autenticação foi tentada aqui.
- Não houve inspeção manual com leitor de tela ou em dispositivo físico. As verificações são automatizadas em Chromium; a SSO bloqueou a inspeção interativa independente.

O PR #1 não foi mesclado; nenhuma branch financeira/administrativa foi alterada por esta revisão; nenhum deploy de produção, banco ou migração foi realizado. IA, cobranças e envio real de mensagens continuam desativados.