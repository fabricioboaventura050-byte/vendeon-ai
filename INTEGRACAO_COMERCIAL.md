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

- `app/comercial/page.tsx`: a ilustração de demonstração agora expõe papel e nome acessíveis a leitores de tela.
- `app/comercial/site.css`: foco visível consistente para links, botões e controles FAQ; movimento de hover removido quando o sistema pede movimento reduzido.
- `INTEGRACAO_COMERCIAL.md`: este inventário e análise de integração.

## Comparação para futura integração

Na comparação de 09/12/2026 com `feature/integracao-final-vendeon-ai`, as branches continuam divergentes; a base de integração tem 16 commits posteriores ao ponto comum que ainda não estão nesta branch. Os arquivos de página e estilo são novos em `app/comercial/`; não colidem com os caminhos da plataforma. O PR #1 permanece aberto como draft, sem merge, e o GitHub informa `mergeable=true`. `package.json` também é alterado pela branch financeira, mas em campos distintos: esta branch define ESLint 9 e os testes comerciais; a financeira acrescenta `test:asaas` e executa esse contrato antes do build. Na futura consolidação, preserve ambos os conjuntos de scripts, além do ESLint 9 e do lockfile correspondente; a branch financeira contém o teste Asaas e sua alteração não está neste PR.

Não identifiquei caminhos comerciais conflitantes no diff consultado. Antes de considerar o site pronto para integração final, atualize a branch comercial com a branch de integração por um processo controlado e rode novamente build, rotas, testes e inspeção visual no Preview unificado. Preserve `app/layout.tsx` e `app/globals.css` da plataforma: o layout comercial permanece escopado em `app/comercial/layout.tsx` e seu CSS em `app/comercial/site.css`. Não integre migrações comerciais com mudanças de banco sem autorização e controles de backup correspondentes.

## Homologação automatizada e limites

Revisão atualizada em 09/12/2026:

- O workflow `.github/workflows/commercial-validation.yml` executou com sucesso nos eventos de push e pull request para o commit comercial `b05e6b3ac3d89c6dd37441c70c4a8e6eb68f7d4a`. Ele roda `npm ci`, `npm audit --audit-level=high`, lint, `npm test` e build. O audit informou 0 vulnerabilidades; lint, testes e build passaram.
- `scripts/test-commercial-routes.mjs` validou as 14 rotas: presença de arquivo, um H1 por página, metadados de título e descrição, destinos internos, navegação por teclado/menu, breakpoints, foco, movimento reduzido, preços provisórios, formulário desativado e estado de IA desativada.
- O build Vercel do mesmo commit está READY, compilou e gerou 23 páginas estáticas. O aviso de peer dependency entre ESLint 10 e plugins do Next foi corrigido: `package.json` e `package-lock.json` agora usam ESLint 9.39.5. Permanece apenas um aviso de configuração `cache-dir` fornecida ao npm no ambiente Vercel; não interfere no build.
- Revisão cruzada do Asaas Sandbox: os preços START/Inicial R$ 59,90, PRO/Profissional R$ 129,90 e BUSINESS/Empresarial R$ 249,90 coincidem. A suíte contratual da branch financeira teve um falso negativo causado por escapes duplicados na expressão regular; a asserção foi corrigida no arquivo de teste dessa branch, sem alterar migração ou banco. Os 6 testes passaram; o workflow financeiro também passou lint, audit moderado, TypeScript e build.
- O PR #1 permanece aberto como draft e não foi mesclado. O estado consultado está limpo/mergeable. Para homologação unificada, ainda é necessário consolidar o módulo financeiro e preservar `test:asaas` e seu teste ao unir os scripts alterados em `package.json`.
- A inspeção estática não substitui a inspeção visual interativa em celulares/desktops, testes com leitor de tela nem medição de Core Web Vitals. Não foram criadas URLs temporárias de compartilhamento nem usadas tentativas de autenticação pelo navegador.

Não houve merge, alteração de produção ou banco de dados, cobrança, envio de mensagens ou ativação de IA nesta revisão.
