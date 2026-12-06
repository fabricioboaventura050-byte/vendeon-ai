import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Minuta da política de privacidade", description: "Minuta preliminar da política de privacidade, pendente de revisão jurídica e validação dos fluxos de dados." };
export default function PrivacidadePage(){return <section className="page-wrap narrow">
  <p className="breadcrumb"><Link href="/comercial">Início</Link> / Minuta de privacidade</p><span className="eyebrow">Documento preliminar</span>
  <h1 className="page-title">Minuta da política de privacidade</h1>
  <p className="notice">MINUTA — pendente de revisão jurídica e mapeamento técnico completo. Não é a política final do serviço.</p>
  <div className="content-stack" style={{marginTop:22}}>
    <article className="content-card"><h2>1. Esta página comercial</h2><p>A apresentação comercial não oferece inscrição ativa na lista de espera e não envia dados de formulário. O painel principal é um ambiente separado de testes e pode tratar dados de conta conforme sua configuração.</p></article>
    <article className="content-card"><h2>2. Dados e finalidade</h2><p>Antes do lançamento, será necessário identificar quais dados são tratados no painel, por quais finalidades e bases legais, quem é o controlador e quais fornecedores participam de cada fluxo.</p></article>
    <article className="content-card"><h2>3. Compartilhamento, retenção e segurança</h2><p>Os operadores, prazos de retenção, medidas técnicas e transferências precisam ser documentados com base na configuração real do serviço. Não insira dados sensíveis ou informações reais de clientes no ambiente de demonstração.</p></article>
    <article className="content-card"><h2>4. Direitos e contato</h2><p>O canal de atendimento a solicitações de titulares e os dados da entidade responsável precisam ser definidos antes da publicação da política final.</p></article>
    <article className="content-card"><h2>5. Revisão e publicação</h2><p>Esta minuta precisa ser revisada por profissional jurídico, comparada com os fluxos implementados e substituída por aviso completo antes de abrir inscrições ou contratar clientes.</p></article>
  </div>
</section>}
