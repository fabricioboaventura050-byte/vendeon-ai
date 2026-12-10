import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Rotina da equipe | VENDEON Academy",
  description: "Orientações de uso do CRM, produtos, atendimento, equipe, agentes e relatórios da VENDEON AI.",
};

export default function OperacaoPage() {
  return <section className="page-wrap narrow">
    <p className="breadcrumb"><Link href="/comercial">Início</Link> / <Link href="/comercial/academy">Academy</Link> / Rotina da equipe</p>
    <span className="eyebrow">Guia 02 · operação</span>
    <h1 className="page-title">Organize o trabalho da equipe.</h1>
    <p className="lead">Use o CRM para registrar o andamento do relacionamento. Os dados do painel não substituem o sistema financeiro nem confirmam pagamento.</p>
    <div className="content-stack" style={{ marginTop: 28 }}>
      <article className="content-card"><h3>CRM: contatos e oportunidades</h3><ol>
        <li>Confirme a empresa ativa antes de consultar um contato.</li>
        <li>Cadastre somente informações necessárias e autorizadas.</li>
        <li>Atualize a etapa da oportunidade conforme o atendimento real e registre uma observação objetiva.</li>
        <li>Ao concluir, marque o resultado correto. O valor de oportunidade ganha é uma estimativa comercial, não receita recebida.</li>
      </ol></article>
      <article className="content-card"><h3>Produtos e catálogo</h3><p>Mantenha nome, descrição e preço de referência atualizados na empresa correta. Confirme condições com o proprietário antes de apresentar valores ao cliente. A exibição no catálogo não executa cobrança, reserva ou pagamento.</p></article>
      <article className="content-card"><h3>Caixa de entrada e atendimento</h3><p>Abra a caixa de entrada somente depois de confirmar a empresa ativa. Responda de forma clara, respeite pedidos para parar e não envie conteúdo promocional sem consentimento válido. No estado atual de homologação, o envio real está desativado; uma conversa ou mensagem de demonstração não comprova entrega pela Meta.</p><p style={{ marginTop: 10 }}>As mensagens recebidas e os estados de entrega dependem de webhook, número conectado e configuração válida do ambiente. Consulte o <Link href="/comercial/academy/whatsapp" style={{ color: "#16803b", fontWeight: 800 }}>guia do WhatsApp</Link> antes da homologação.</p></article>
      <article className="content-card"><h3>Equipe e distribuição</h3><p>O proprietário ou administrador pode criar convite e distribuir conversas conforme as permissões disponíveis. Confirme o nome do responsável e da empresa antes de transferir um atendimento. Uma transferência não autoriza compartilhar dados com outra empresa.</p></article>
      <article className="content-card"><h3>Agentes VICK AI, ALFA AI e NEXUS AI</h3><p>As telas de agentes permitem preparar configurações, instruções e materiais de conhecimento para revisão. VICK (vendas), ALFA (suporte) e NEXUS (financeiro) permanecem sem execução automática. Nenhum agente responde clientes, consulta um modelo de IA ou movimenta dinheiro neste ambiente. Revise conteúdo e permissões sem ativar execução.</p></article>
      <article className="content-card"><h3>Relatórios</h3><p>Use os períodos disponíveis para acompanhar métricas operacionais. A área pode limitar a leitura aos 5.000 eventos mais recentes. Valores de oportunidades ganhas são estimativas; não os apresente como faturamento, saldo ou conciliação financeira.</p></article>
    </div>
    <p style={{ marginTop: 24 }}><Link href="/comercial/academy/primeiros-passos" style={{ color: "#16803b", fontWeight: 800 }}>← Primeiros passos</Link> · <Link href="/comercial/academy/whatsapp" style={{ color: "#16803b", fontWeight: 800 }}>Conectar WhatsApp →</Link></p>
  </section>;
}
