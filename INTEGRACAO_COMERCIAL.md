# Integração da área comercial — VENDEON AI

Data de referência: 08/12/2026  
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

Na comparação atual com `feature/integracao-final-vendeon-ai`, as branches continuam divergentes: a comercial tem 8 commits próprios e está 16 commits atrás da base de integração. O diff da comercial contém somente este documento e novos arquivos sob `app/comercial/`; não há caminhos comerciais compartilhados com as alterações da base no diff consultado. O PR #1 permanece aberto, draft, sem merge, com `mergeable=true` no estado consultado. Isso indica que o GitHub não detectou conflito textual naquele momento, mas não substitui uma integração atualizada e os testes no Preview unificado.

Não identifiquei caminhos comerciais conflitantes no diff consultado. Antes de considerar o site pronto para integração final, atualize a branch comercial com a branch de integração por um processo controlado e rode novamente build, rotas, testes e inspeção visual no Preview unificado. Preserve `app/layout.tsx` e `app/globals.css` da plataforma: o layout comercial permanece escopado em `app/comercial/layout.tsx` e seu CSS em `app/comercial/site.css`. Não integre migrações comerciais com mudanças de banco sem autorização e controles de backup correspondentes.

## Verificações disponíveis e limites

Revisão atualizada em 08/12/2026:

- O Preview mais recente da branch comercial está READY no commit `1eccac540b754c496d3beedea586f140c833c28f`; o status Vercel no commit está como sucesso. O build compilou e gerou 23 páginas estáticas.
- Foram conferidas estaticamente as 14 rotas comerciais: cada página tem um H1; os estilos incluem breakpoints para tablet/celular, foco visível e suporte a `prefers-reduced-motion`. Foram contados 30 links internos nas páginas; o único destino fora do namespace comercial é `/`, que existe como página principal do produto.
- A comparação documental de planos na branch `feature/asaas-financeiro-sandbox` confirma os mesmos valores provisórios: START/Inicial R$ 59,90; PRO/Profissional R$ 129,90; BUSINESS/Empresarial R$ 249,90. A página comercial não chama o checkout nem habilita compra.
- O build ainda registra `ERESOLVE overriding peer dependency`: ESLint 10.16.0 é utilizado com plugins de `eslint-config-next@16.4.5` cujos intervalos de peer dependency terminam em ESLint 9. A compilação conclui, mas o alinhamento do pacote e do lockfile deve ocorrer antes de tratar essa advertência como resolvida. Também aparece aviso do ambiente npm sobre `cache-dir`.
- A consulta de GitHub Actions não retornou execuções para push nem para pull request no head comercial. A validação de build disponível é o Preview da Vercel.
- A revisão visual presencial/interativa em celulares e desktops e a medição de Core Web Vitals não foram concluídas. Não foi usado navegador nem criada URL de compartilhamento; portanto, o relatório não afirma certificação visual ou de desempenho real.

Não houve merge, alteração de produção, mudança de banco, cobrança, envio de mensagens ou ativação de IA nesta revisão.
