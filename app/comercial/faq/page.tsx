import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Perguntas frequentes",
  description: "Respostas sobre o WhatsApp oficial, o número da empresa, segurança, IA e recursos da VENDEON AI.",
};

const questions = [
  ["Preciso comprar outro número?", "Não necessariamente. Comece com o número que sua empresa já controla. A Meta decide se ele pode ser migrado para a Cloud API ou se a coexistência com o WhatsApp Business App está disponível. A tela VENDEON ainda não processa o evento especial de conclusão de coexistência; interrompa e valide esse caso antes de confirmar. Não apague nem desregistre a linha."],
  ["A conexão do WhatsApp está pronta para enviar mensagens reais?", "A integração de código está em homologação. Envio real permanece desligado até autorização e configuração completas. O status exibido no Preview depende das credenciais, permissões e webhooks da Meta."],
  ["Por que não recebi atualização de uma mensagem?", "A atualização depende da Meta enviar um evento ao webhook HTTPS assinado para a empresa/número corretos. Confira conectividade, assinatura do evento messages/status e configuração do Preview. Um estado ausente não confirma entrega."],
  ["O que fazer quando o token expira?", "Não compartilhe nem tente editar o token manualmente. Peça a um administrador para revisar a autorização Meta e refazer o fluxo oficial. Tokens e segredos devem permanecer somente em configurações protegidas do servidor."],
  ["Posso enviar mensagem fora da janela de atendimento?", "Para iniciar ou retomar uma conversa fora da janela de atendimento de 24 horas, use somente um modelo aprovado da categoria adequada e respeite consentimento e políticas Meta. Não faça disparo não solicitado."],
  ["A VENDEON responde mensagens com IA?", "Não. VICK AI, ALFA AI e NEXUS AI podem ter configurações preparadas, mas a execução automática está desativada."],
  ["A seleção da empresa é automática?", "Não. Se a conta estiver associada a várias empresas, selecione explicitamente a empresa ativa. Antes de abrir conversas ou configurar números, confirme o nome exibido."],
  ["Convites da equipe são enviados por e-mail?", "No fluxo documentado, um administrador gera um link de uso único e o compartilha diretamente. O convite deve ser aceito com o e-mail correspondente e dentro do prazo mostrado."],
  ["Relatório de oportunidade ganha é faturamento?", "Não. O valor no CRM é estimativa comercial e pode refletir apenas oportunidades registradas. Não representa pagamento confirmado, receita contábil ou conciliação."],
  ["Como desconectar ou recuperar uma linha?", "Pare os testes, confirme empresa e número e peça a um administrador para seguir o procedimento oficial de remoção/revogação na Meta e no painel. A interface atual não documenta um botão de desconexão; não apague o WABA ou a linha e não tente reconectar repetidamente."],
  ["A plataforma já pode ser contratada?", "Esta área comercial e o ambiente descrito são de preparação/homologação. Consulte o estado atual antes de tratar planos, assinaturas ou preços provisórios como oferta ativa."],
];

export default function FAQPage() {
  return <section className="page-wrap narrow">
    <p className="breadcrumb"><Link href="/comercial">Início</Link> / Perguntas frequentes</p>
    <span className="eyebrow">Dúvidas comuns</span>
    <h1 className="page-title">Perguntas frequentes.</h1>
    <p className="lead">Respostas sobre o estado atual da plataforma e os limites do ambiente de homologação.</p>
    <div className="faq-list" style={{ marginTop: 30 }}>{questions.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
    <p style={{ marginTop: 24 }}>Precisa de instruções? Acesse a <Link href="/comercial/academy" style={{ color: "#16803b", fontWeight: 800 }}>VENDEON Academy</Link> ou a <Link href="/comercial/ajuda" style={{ color: "#16803b", fontWeight: 800 }}>Central de ajuda</Link>.</p>
  </section>;
}
