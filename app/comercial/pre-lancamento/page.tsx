import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Pré-lançamento", description: "Acompanhe a preparação da VENDEON AI. A lista de espera ainda não recebe inscrições." };
export default function PreLancamentoPage(){return <section className="hero">
  <div className="page-wrap split">
    <div className="split-copy"><span className="eyebrow">Pré-lançamento</span><h1 className="page-title">Estamos preparando uma nova forma de organizar o atendimento.</h1>
      <p className="lead">A VENDEON AI segue em desenvolvimento. Esta página apresenta o estágio atual e não coleta dados pessoais nem inicia uma contratação.</p>
      <div className="actions"><Link className="button button-primary" href="/comercial">Voltar à apresentação <span aria-hidden="true">→</span></Link><Link className="button button-secondary" href="/comercial/planos">Ver valores provisórios</Link></div>
    </div>
    <div className="content-card waitlist-card">
      <span className="status status-validation">Lista de espera em preparação</span>
      <h2>Seja avisado quando houver novidades.</h2>
      <p>Estamos preparando uma forma segura de receber inscrições. O formulário abaixo é apenas uma prévia: não aceita nem envia informações.</p>
      <form aria-label="Prévia desativada da lista de espera">
        <fieldset disabled>
          <label htmlFor="waitlist-name">Seu nome</label>
          <input id="waitlist-name" name="name" autoComplete="name" placeholder="Nome" />
          <label htmlFor="waitlist-email">Seu e-mail</label>
          <input id="waitlist-email" name="email" type="email" autoComplete="email" placeholder="voce@exemplo.com" />
          <button className="button button-primary" type="button">Inscrição ainda não disponível</button>
        </fieldset>
      </form>
      <p className="note">Nenhum dado digitado é guardado ou transmitido nesta versão.</p>
    </div>
  </div>
</section>}
