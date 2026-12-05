import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Pré-lançamento", description: "Acompanhe a fase de preparação da VENDEON AI. Sem cadastro ou cobrança nesta página." };
export default function PreLancamentoPage(){return <section className="hero">
  <div className="page-wrap split">
    <div className="split-copy"><span className="eyebrow">Pré-lançamento</span><h1 className="page-title">Estamos preparando uma nova forma de organizar o atendimento.</h1>
      <p className="lead">A VENDEON AI segue em desenvolvimento. Esta página apresenta o estágio atual e não coleta dados pessoais nem inicia uma contratação.</p>
      <div className="actions"><Link className="button button-primary" href="/comercial">Voltar à apresentação <span aria-hidden="true">→</span></Link><Link className="button button-secondary" href="/comercial/planos">Ver valores provisórios</Link></div>
    </div>
    <div className="content-card">
      <span className="status status-validation">Em preparação</span><h2>Antes do lançamento</h2>
      <ul className="check-list"><li>Validar os recursos em ambiente de testes</li><li>Concluir a validação da integração com WhatsApp</li><li>Definir disponibilidade, limites e preços finais</li><li>Preparar suporte e materiais de orientação</li></ul>
      <p className="note">Não há lista de espera, formulário, pagamento ou compromisso de lançamento nesta página.</p>
    </div>
  </div>
</section>}
