import type { Metadata } from "next";
import Link from "next/link";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "VENDEON AI | Central de atendimento e vendas",
  description: "Conheça a VENDEON AI, uma plataforma em desenvolvimento para organizar conversas, clientes e vendas.",
};

const features = [
  { number: "01", title: "Caixa de entrada", description: "Visualize conversas em uma interface organizada e adaptada ao celular." },
  { number: "02", title: "Visão geral", description: "Acompanhe indicadores das conversas, mensagens, contatos e produtos carregados." },
  { number: "03", title: "Gestão de contatos", description: "Pesquise contatos e navegue diretamente para suas conversas." },
  { number: "04", title: "Produtos e respostas", description: "Consulte produtos e prepare rascunhos e modelos de respostas comerciais." },
  { number: "05", title: "Preparação do agente", description: "Configure uma prévia do estilo, saudação e regras do futuro atendente virtual." },
  { number: "06", title: "Planos em estudo", description: "Conheça as opções de assinatura que estão sendo planejadas." },
];

const plans = [
  { name: "Inicial", audience: "Para quem está começando", features: ["Painel de visão geral", "Caixa de entrada", "Consulta de contatos e produtos"] },
  { name: "Profissional", audience: "Para negócios em crescimento", features: ["Recursos previstos do Inicial", "Preparação de automações", "Gestão de equipe — planejada"] },
  { name: "Empresarial", audience: "Para operações maiores", features: ["Recursos previstos do Profissional", "Múltiplos atendentes — planejado", "Relatórios avançados — planejados"] },
];

export default function ApresentacaoPage() {
  return <main className={styles.site}>
    <header className={styles.header}>
      <div className={styles.wrap}>
        <nav className={styles.nav} aria-label="Navegação principal">
          <Link href="/apresentacao" className={styles.brand}><span className={styles.brandIcon}>V</span><span>VENDEON <em>AI</em></span></Link>
          <div className={styles.navLinks}><a href="#recursos">Recursos</a><a href="#como-funciona">Como funciona</a><a href="#planos">Planos</a></div>
          <Link href="/" className={styles.navCta}>Acessar plataforma <span aria-hidden="true">↗</span></Link>
        </nav>
      </div>
    </header>

    <section className={styles.hero}>
      <div className={styles.wrap}>
        <div className={styles.heroGrid}>
          <div className={styles.heroCopy}>
            <span className={styles.eyebrow}><span className={styles.greenDot}/> Plataforma em desenvolvimento</span>
            <h1>Suas conversas.<br/>Seus clientes.<br/><span>Seu negócio em foco.</span></h1>
            <p>Uma central de atendimento e vendas criada para ajudar empresas a organizar conversas, contatos e produtos em um só lugar.</p>
            <div className={styles.heroActions}><a href="#recursos" className={styles.primary}>Conhecer os recursos <span aria-hidden="true">→</span></a><a href="#planos" className={styles.secondary}>Explorar planos</a></div>
            <p className={styles.smallNote}>Prévia comercial. A integração WhatsApp, as automações e as assinaturas ainda estão em validação.</p>
          </div>
          <div className={styles.mockup} aria-label="Ilustração da interface de atendimento">
            <div className={styles.mockupTop}><span className={styles.mockBrand}>V</span><strong>VENDEON AI</strong><span className={styles.mockPill}>Prévia</span></div>
            <div className={styles.mockBody}>
              <aside className={styles.mockSide}><span>VISÃO GERAL</span><div className={styles.mockSelected}>▣ &nbsp; Caixa de entrada</div><div>◇ &nbsp; Automações</div><div>♙ &nbsp; Contatos</div><div>▤ &nbsp; Produtos</div></aside>
              <div className={styles.mockMain}><div className={styles.mockHeading}><small>CENTRAL DE ATENDIMENTO</small><h3>Caixa de entrada</h3><p>Conversas em um só lugar.</p></div><div className={styles.mockChat}><div className={styles.mockContact}><span className={styles.avatar}>CL</span><div><b>Cliente de exemplo</b><small>Conversa ilustrativa</small></div></div><div className={styles.bubble}>Olá! Gostaria de saber mais sobre os produtos.</div><div className={styles.bubbleRight}>Olá! Como podemos ajudar?</div><div className={styles.mockInput}>Digite uma mensagem... <span>➤</span></div></div></div>
            </div>
            <div className={styles.mockFooter}>Demonstração visual • Não representa uma conversa real</div>
          </div>
        </div>
      </div>
    </section>

    <section className={styles.trust}><div className={styles.wrap}><div className={styles.trustInner}><span>UMA PLATAFORMA PENSADA PARA</span><strong>Atendimento organizado</strong><strong>Gestão simplificada</strong><strong>Experiência mobile</strong></div></div></section>

    <section id="recursos" className={styles.section}><div className={styles.wrap}><div className={styles.sectionHead}><span className={styles.kicker}>FUNCIONALIDADES</span><h2>Mais organização para cada atendimento.</h2><p>Conheça as áreas que já podem ser exploradas na versão de testes e as funcionalidades em preparação.</p></div><div className={styles.features}>{features.map(feature => <article className={styles.feature} key={feature.number}><span className={styles.featureNumber}>{feature.number}</span><h3>{feature.title}</h3><p>{feature.description}</p></article>)}</div></div></section>

    <section id="como-funciona" className={styles.how}><div className={styles.wrap}><div className={styles.howGrid}><div><span className={styles.kicker}>SIMPLES DE EXPLORAR</span><h2>Um espaço de trabalho para acompanhar seu atendimento.</h2><p>A VENDEON AI está sendo desenvolvida para reunir os recursos essenciais de uma operação comercial em uma experiência clara e intuitiva.</p><a className={styles.textLink} href="#planos">Conhecer os modelos de planos <span aria-hidden="true">→</span></a></div><div className={styles.steps}><div><span>01</span><p><b>Visualize</b> conversas e mensagens no painel.</p></div><div><span>02</span><p><b>Organize</b> seus contatos e informações de produtos.</p></div><div><span>03</span><p><b>Prepare</b> configurações e respostas para o futuro agente.</p></div></div></div></div></section>

    <section id="planos" className={styles.section}><div className={styles.wrap}><div className={styles.sectionHead}><span className={styles.kicker}>PLANOS EM ESTUDO</span><h2>Uma opção para cada fase do negócio.</h2><p>Os planos abaixo são propostas comerciais. Preços, limites e contratação ainda não estão disponíveis.</p></div><div className={styles.plans}>{plans.map((plan,i) => <article className={i===1 ? styles.planFeatured : styles.plan} key={plan.name}><div className={styles.planTop}><span>MODELO DE PLANO</span>{i===1 && <small>Em destaque</small>}</div><h3>{plan.name}</h3><p>{plan.audience}</p><strong>Preço a definir</strong><ul>{plan.features.map(f=><li key={f}>{f}</li>)}</ul><span className={styles.planBottom}>Em preparação</span></article>)}</div><p className={styles.planDisclaimer}>Nenhum plano está à venda nesta prévia. Recursos planejados dependem de desenvolvimento e testes.</p></div></section>

    <section className={styles.ctaSection}><div className={styles.wrap}><div className={styles.cta}><span>O FUTURO DO SEU ATENDIMENTO</span><h2>Conheça a VENDEON AI.</h2><p>Uma plataforma sendo construída para tornar o atendimento comercial mais organizado e acessível.</p><Link href="/" className={styles.ctaButton}>Acessar plataforma <span aria-hidden="true">↗</span></Link><small>Acesso à plataforma de testes ou login existente. Sem contratação nesta página.</small></div></div></section>

    <footer className={styles.footer}><div className={styles.wrap}><div className={styles.footerRow}><span className={styles.footerBrand}>VENDEON <em>AI</em></span><span>© 2026 VENDEON AI • Página demonstrativa</span><a href="#recursos">Voltar ao início ↑</a></div></div></footer>
  </main>;
}
