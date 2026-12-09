import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Sobre o projeto", description: "Conheça o propósito e a fase atual do projeto VENDEON AI." };
export default function SobrePage(){return <section className="page-wrap narrow">
  <p className="breadcrumb"><Link href="/comercial">Início</Link> / Sobre</p><span className="eyebrow">Sobre a VENDEON AI</span>
  <h1 className="page-title">Tecnologia útil começa com conversas bem cuidadas.</h1>
  <p className="lead">A VENDEON AI é um projeto em desenvolvimento com a proposta de apoiar a organização do atendimento e das rotinas comerciais de pequenos negócios.</p>
  <div className="content-stack" style={{marginTop:30}}>
    <article className="content-card"><h3>O propósito</h3><p>Reunir informações importantes do atendimento em uma experiência simples, acessível e preparada para diferentes tamanhos de tela.</p></article>
    <article className="content-card"><h3>A fase atual</h3><p>A plataforma principal possui um ambiente de testes. Recursos comerciais, a integração real com WhatsApp e o uso de respostas automáticas ainda passam por implementação e validação.</p></article>
    <article className="content-card"><h3>Uma marca provisória</h3><p>VENDEON AI é o nome provisório usado durante a construção e validação do projeto. A identidade, os planos e os preços podem ser ajustados antes do lançamento.</p></article>
  </div>
  <p style={{marginTop:26}}><Link className="button button-primary" href="/comercial/funcionalidades">Ver funcionalidades e status →</Link></p>
</section>}
