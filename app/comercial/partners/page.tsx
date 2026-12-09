import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "VENDEON PARTNERS", description: "Conheça a proposta provisória do programa de parceiros VENDEON PARTNERS." };
const steps=[["01","Conheça a proposta","Entenda para quem a plataforma está sendo desenvolvida e quais recursos ainda estão em validação."],["02","Apresente com transparência","Compartilhe informações claras sobre o estágio do produto, sem prometer funções que ainda não foram validadas."],["03","Acompanhe o lançamento","Regras, elegibilidade, comissões e materiais serão definidos antes da abertura oficial." ]];
export default function PartnersPage(){return <section className="page-wrap">
  <p className="breadcrumb"><Link href="/comercial">Início</Link> / VENDEON PARTNERS</p><span className="eyebrow">Programa de parceiros em preparação</span>
  <h1 className="page-title">VENDEON PARTNERS</h1>
  <p className="lead">Uma proposta para aproximar a VENDEON AI de negócios e profissionais que acreditam em um atendimento comercial mais organizado.</p>
  <div className="notice" style={{marginTop:24}}>O programa ainda não está aberto. Não há inscrição ativa, comissão definida, pagamento de indicação ou promessa de renda nesta página.</div>
  <div className="grid-3" style={{marginTop:28}}>{steps.map(([number,title,text])=><article className="info-card" key={number}><span className="info-icon">{number}</span><h2>{title}</h2><p>{text}</p></article>)}</div>
  <section className="content-card" style={{marginTop:22}}><span className="status status-planned">Regras pendentes</span><h2>O que será definido antes da abertura</h2><ul className="check-list"><li>Critérios para participação e aprovação de parceiros</li><li>Modelo de atribuição e apuração de indicações</li><li>Comissões, prazos, impostos e forma de pagamento</li><li>Materiais, uso da marca, suporte e regras de divulgação</li></ul><p className="note">Qualquer condição comercial dependerá de regulamento próprio e revisão antes do lançamento.</p></section>
  <div className="cta-band" style={{marginTop:24}}><div><span className="eyebrow">Acompanhe o projeto</span><h2>Quer conhecer a proposta?</h2><p>Veja o estágio atual do produto e acompanhe quando novas informações forem publicadas.</p></div><Link className="button button-primary" href="/comercial/pre-lancamento">Pré-lançamento →</Link></div>
</section>}
