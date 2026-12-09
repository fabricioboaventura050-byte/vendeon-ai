import type { Metadata } from "next";
import Link from "next/link";
export const metadata: Metadata = { title: "VENDEON SECURITY", description: "Informações transparentes sobre segurança, privacidade e o estágio atual do projeto." };
export default function SecurityPage(){return <section className="page-wrap narrow">
  <p className="breadcrumb"><Link href="/comercial">Início</Link> / VENDEON SECURITY</p><span className="eyebrow">Segurança e privacidade</span>
  <h1 className="page-title">VENDEON SECURITY</h1>
  <p className="lead">Segurança é parte do desenvolvimento. Esta página apresenta o estado conhecido do ambiente de testes e as validações que ainda faltam.</p>
  <div className="content-stack" style={{marginTop:28}}>
    <article className="content-card"><span className="status">Ambiente de testes</span><h2>Proteções em desenvolvimento</h2><p>O projeto usa políticas de acesso por empresa nas tabelas verificadas do ambiente de testes. Essa configuração não equivale a uma auditoria completa, certificação ou garantia de segurança do produto.</p></article>
    <article className="content-card"><span className="status status-validation">Em validação</span><h2>Integrações externas</h2><p>A integração com WhatsApp ainda não está validada em operação real. Envio de mensagens e respostas por IA permanecem desativados.</p></article>
    <article className="content-card"><span className="status status-planned">Antes do lançamento</span><h2>Revisões pendentes</h2><ul><li>Revisar controles de acesso e isolamento no produto completo.</li><li>Documentar operadores, retenção, solicitações de titulares e canal de contato.</li><li>Concluir revisão técnica, operacional e jurídica das políticas.</li></ul></article>
  </div>
  <div className="notice" style={{marginTop:20}}>Não use informações confidenciais ou dados reais de clientes no ambiente de demonstração. Esta apresentação não substitui os termos e avisos finais do serviço.</div>
  <p style={{marginTop:22}}>Leia também a <Link href="/comercial/privacidade" style={{color:"#116b35",fontWeight:800}}>minuta da política de privacidade</Link> e a <Link href="/comercial/termos" style={{color:"#116b35",fontWeight:800}}>minuta dos termos de uso</Link>.</p>
</section>}
