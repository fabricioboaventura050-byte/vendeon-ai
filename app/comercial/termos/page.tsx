import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "Minuta dos termos de uso", description: "Minuta preliminar dos termos de uso, pendente de revisão jurídica e publicação oficial." };
export default function TermosPage(){return <section className="page-wrap narrow">
  <p className="breadcrumb"><Link href="/comercial">Início</Link> / Minuta dos termos</p><span className="eyebrow">Documento preliminar</span>
  <h1 className="page-title">Minuta dos termos de uso</h1>
  <p className="notice">MINUTA — pendente de revisão jurídica. Este texto é preparatório, não constitui contrato ou oferta e não deve ser usado para aceitar uma contratação.</p>
  <div className="content-stack" style={{marginTop:22}}>
    <article className="content-card"><h2>1. Finalidade</h2><p>Este espaço apresenta uma proposta de plataforma de atendimento e organização comercial ainda em desenvolvimento. A disponibilidade de cada recurso depende de validação e comunicação específica.</p></article>
    <article className="content-card"><h2>2. Acesso de demonstração</h2><p>O ambiente de teste pode mudar, ficar indisponível ou conter funcionalidades demonstrativas. A pessoa usuária deve evitar dados pessoais ou comerciais reais enquanto não houver orientações finais e ambiente apropriado.</p></article>
    <article className="content-card"><h2>3. Recursos e integrações</h2><p>WhatsApp, envio de mensagens, agentes de IA, automações, cobrança, relatórios e recursos de equipe não são prometidos como disponíveis por esta minuta.</p></article>
    <article className="content-card"><h2>4. Planos e valores</h2><p>Valores exibidos na apresentação são provisórios e não representam proposta final, pedido, assinatura ou cobrança.</p></article>
    <article className="content-card"><h2>5. Revisão antes do lançamento</h2><p>Antes de qualquer uso comercial, este documento precisa de revisão jurídica e complementação com a identificação da entidade responsável, canais de contato, regras de suporte, privacidade, cancelamento e demais condições aplicáveis.</p></article>
  </div>
</section>}
