# Integração da área comercial — VENDEON AI

Data de referência: 06/12/2026  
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

Na comparação atual (07/12/2026) com `feature/integracao-final-vendeon-ai`, a branch comercial está 6 commits à frente e 16 atrás do ancestral comum. O diff do lado comercial contém os arquivos em `app/comercial/` e este documento. O PR #1 está aberto em modo draft, aponta para a branch de integração, e o GitHub informa `mergeable=true`; não foi feito merge. A verificação é apenas do estado atual do PR e não substitui testes de integração contra a versão mais recente do destino.

Não identifiquei caminhos comerciais conflitantes no diff consultado, mas a branch de integração avançou 16 commits desde a base comum. Antes de considerar o site pronto para integração final, atualize a branch comercial com a branch de integração por um processo controlado e rode novamente build, rotas, testes e inspeção visual no Preview unificado. Preserve `app/layout.tsx` e `app/globals.css` da plataforma: o layout comercial permanece escopado em `app/comercial/layout.tsx` e seu CSS em `app/comercial/site.css`. Não integre migrações comerciais com mudanças de banco sem autorização e controles de backup correspondentes.

## Verificações disponíveis e limites

- O deployment Vercel de Preview no commit `35d4e590b21c46932df78179ba70582fc347045d` estava READY. O build passou compilação, TypeScript e geração de 23 páginas estáticas, incluindo as 14 rotas acima.
- O build registrou avisos de compatibilidade de peer dependency: ESLint 10.16.0 enquanto plugins usados por `eslint-config-next` declaram suporte até ESLint 9. Os avisos não impediram o build, mas a árvore deve ser alinhada na revisão de dependências.
- A consulta de GitHub Actions por workflow disparado por push para aquele commit retornou nenhuma execução.
- A inspeção visual autenticada em mobile e desktop ainda precisa ser concluída. Este documento não declara aprovação visual nem medição de Core Web Vitals.
- Em 07/12/2026, o deployment do commit comercial documentado está READY e o status Vercel do GitHub é sucesso. A consulta de Actions para o evento `pull_request` não encontrou execuções.

Não houve merge, alteração de produção, mudança de banco, cobrança, envio de mensagens ou ativação de IA nesta revisão.
