import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Central de ajuda", description: "Orientações sobre o ambiente de testes e o estágio atual da VENDEON AI." };
export default function AjudaPage(){return <section className="page-wrap narrow">
  <p className="breadcrumb"><Link href="/comercial">Início</Link> / Central de ajuda</p><span className="eyebrow">Central de ajuda</span>
  <h1 className="page-title">Orientações para conhecer a plataforma.</h1>
  <p className="lead">A VENDEON AI está em fase de testes. Consulte estas orientações antes de explorar o painel.</p>
  <div className="content-stack" style={{marginTop:30}}>
    <article className="content-card"><h3>Como acessar</h3><p>O painel de testes está no site principal. Use apenas uma conta autorizada e siga o fluxo de acesso disponível na plataforma.</p><p style={{marginTop:12}}><Link className="button button-dark" href="/">Abrir ambiente de testes ↗</Link></p></article>
    <article className="content-card"><h3>Dados e privacidade</h3><p>Use dados fictícios ou não sensíveis durante os testes. Não insira informações confidenciais de clientes em um ambiente de demonstração.</p></article>
    <article className="content-card"><h3>WhatsApp e automações</h3><p>A conexão real com WhatsApp está em validação. O envio de mensagens e as respostas automáticas com IA estão desativados; não espere mensagens automáticas.</p></article>
    <article className="content-card"><h3>Planos e valores</h3><p>Os valores publicados são provisórios e não podem ser contratados nesta versão. Não há cobrança ou assinatura ativa pela central comercial.</p></article>
  </div>
  <p style={{marginTop:22}}>Ainda tem dúvidas? Consulte as <Link href="/comercial/faq" style={{color:"#16A34A",fontWeight:800}}>perguntas frequentes</Link>.</p>
</section>}
