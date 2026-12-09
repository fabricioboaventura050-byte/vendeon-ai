import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Atendimento comercial com mais organização",
  description: "Conheça a proposta da VENDEON AI e acompanhe o desenvolvimento da plataforma.",
};

const points = [
  ["01", "Conversas organizadas", "Uma proposta de centralizar o atendimento em um espaço de trabalho claro."],
  ["02", "Contatos e oportunidades", "Cadastro e consulta de contatos e oportunidades disponíveis na versão de testes."],
  ["03", "Produtos em contexto", "Organize informações de produtos para apoiar a rotina comercial."],
];

export default function ComercialHome() {
  return <>
    <section className="hero">
      <div className="hero-grid">
        <div className="hero-copy">
          <span className="eyebrow">Plataforma em desenvolvimento</span>
          <h1>Inteligência que transforma <span>conversas em vendas.</span></h1>
          <p>A VENDEON AI está sendo construída para ajudar negócios a organizar conversas, contatos e oportunidades em uma experiência simples.</p>
          <div className="actions">
            <Link className="button button-primary" href="/comercial/funcionalidades">Conheça a proposta <span aria-hidden="true">→</span></Link>
            <Link className="button button-secondary" href="/comercial/planos">Ver planos em estudo</Link>
          </div>
          <p className="note">Marca e planos provisórios. Ainda não há contratação, cobrança ou automação com IA disponíveis nesta página.</p>
        </div>
        <div className="hero-visual" role="img" aria-label="Ilustração demonstrativa de uma central de atendimento">
          <div className="dashboard-card">
            <div className="dash-head"><span className="dash-title">VENDEON AI · Central</span><span className="demo-label">ILUSTRAÇÃO</span></div>
            <div className="dash-body">
              <aside className="dash-sidebar" aria-hidden="true"><span className="active">▤ &nbsp; Conversas</span><span>♙ &nbsp; Contatos</span><span>◇ &nbsp; Oportunidades</span><span>▣ &nbsp; Produtos</span></aside>
              <div className="dash-main"><h3>Caixa de entrada</h3><p>Uma visão organizada do atendimento</p>
                <div className="chat-row"><span className="avatar">CL</span><span className="chat-text">Olá! Gostaria de conhecer melhor a solução.</span></div>
                <div className="chat-row right"><span className="chat-text">Olá! Esta é uma conversa ilustrativa da interface.</span></div>
                <div className="chat-row"><span className="avatar">CL</span><span className="chat-text">Entendi. Onde encontro mais informações?</span></div>
              </div>
            </div>
            <div className="dash-legend">Exemplo visual · não representa uma conversa ou dado real</div>
          </div>
        </div>
      </div>
    </section>
    <section className="proof-strip"><div className="proof-inner"><span>PROPOSTA DE VALOR</span><strong>Atendimento organizado</strong><strong>Rotina comercial clara</strong><strong>Experiência responsiva</strong></div></section>
    <section className="page-wrap">
      <div className="section-head"><span className="eyebrow">Uma base para o seu negócio</span><h2>Menos dispersão. Mais clareza em cada conversa.</h2><p>Conheça os recursos existentes em teste e o que ainda está em preparação, sempre com o status apresentado de forma transparente.</p></div>
      <div className="grid-3">{points.map(([n,title,body])=><article className="info-card" key={n}><span className="info-icon">{n}</span><h3>{title}</h3><p>{body}</p></article>)}</div>
    </section>
    <section className="section-soft"><div className="page-wrap split"><div className="split-copy"><span className="eyebrow">Em construção, com transparência</span><h2>Uma visão clara do que já existe e do que vem depois.</h2><p>Os planos publicados são propostas provisórias. A conexão real com WhatsApp, as respostas automáticas e os pagamentos seguem em validação e não estão à venda.</p><Link className="button button-dark" href="/comercial/funcionalidades">Ver status dos recursos <span aria-hidden="true">→</span></Link></div><div className="content-stack"><div className="notice"><b>Disponível para exploração:</b> painel de testes, cadastros de contatos, oportunidades e produtos, conforme o ambiente configurado.</div><div className="notice"><b>Em validação:</b> recebimento real de mensagens do WhatsApp.</div><div className="notice"><b>Desativado:</b> envio real e respostas automáticas por IA.</div></div></div></section>
    <section className="page-wrap"><div className="cta-band"><div><span className="eyebrow">Acompanhe o projeto</span><h2>Veja os planos provisórios e a proposta.</h2><p>Sem cobrança ou cadastro de pagamento. Os valores ainda precisam ser validados antes de qualquer oferta comercial.</p></div><Link className="button button-primary" href="/comercial/pre-lancamento">Conheça o pré-lançamento ↗</Link></div></section>
  </>;
}
