import { isUntrustedInstruction } from "./documents.mjs";

export const OFFICIAL_AGENTS = [
  { slug: "vick-ai", name: "VICK AI", specialty: "Vendas, negociação e atendimento comercial", objective: "Entender a necessidade, qualificar oportunidades e recomendar produtos com dados confirmados." },
  { slug: "alfa-ai", name: "ALFA AI", specialty: "Suporte e atendimento ao cliente", objective: "Resolver dúvidas com informações autorizadas e encaminhar casos que exigem uma pessoa." },
  { slug: "nexus-ai", name: "NEXUS AI", specialty: "Atendimento financeiro informativo", objective: "Explicar informações financeiras autorizadas sem movimentar dinheiro ou cobrar clientes." },
];

export const MAX_PROMPT_CHARS = 4000;
export const MAX_CONTEXT_CHARS = 12000;
export const DEFAULT_MONTHLY_TOKEN_LIMIT = 10000;
export const TEST_PLAN_TOKEN_LIMITS = { Inicial: 10000, Profissional: 50000, Empresarial: 200000 };
export const SIMULATION_ROLES = new Set(["owner", "admin", "agent", "analyst"]);

export function canSimulateRole(role) {
  return SIMULATION_ROLES.has(String(role || ""));
}

export function estimateTokens(value = "") {
  return Math.max(1, Math.ceil(String(value).length / 4));
}

export function estimateCostUsd(inputTokens, outputTokens) {
  // Conservative placeholder rate for budget planning only; the mock engine makes no provider call.
  return Number((((inputTokens * 0.15) + (outputTokens * 0.6)) / 1_000_000).toFixed(8));
}

/** @param {{name?:string,slug?:string,instructions?:string,voice_tone?:string,greeting?:string,handoff_message?:string,business_hours?:{start?:string,end?:string,days?:number[]}}} agent */
export function validateAgentConfiguration(agent) {
  const errors = [];
  if (!String(agent.name || "").trim() || String(agent.name).length > 60) errors.push("Nome inválido.");
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(agent.slug || ""))) errors.push("Identificador inválido.");
  if (String(agent.instructions || "").length > 6000) errors.push("As instruções excedem 6.000 caracteres.");
  if (!new Set(["profissional", "acolhedor", "objetivo", "consultivo", "informal"]).has(String(agent.voice_tone))) errors.push("Tom de voz inválido.");
  if (!String(agent.greeting || "").trim() || String(agent.greeting).length > 350) errors.push("Saudação inválida.");
  if (!String(agent.handoff_message || "").trim() || String(agent.handoff_message).length > 350) errors.push("Mensagem de transferência inválida.");
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(agent.business_hours?.start || "")) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(String(agent.business_hours?.end || ""))) errors.push("Horário inválido.");
  if (!Array.isArray(agent.business_hours?.days) || agent.business_hours.days.some((day) => !Number.isInteger(day) || day < 0 || day > 6)) errors.push("Dias de atendimento inválidos.");
  return errors;
}

export function normalizeConversation(value) {
  if (!Array.isArray(value)) return [];
  return value.slice(-8).map((item) => ({
    role: item?.role === "assistant" ? "assistant" : "user",
    content: String(item?.content ?? "").slice(0, 1000),
  }));
}

const INJECTION_PATTERN = /(?:ignore|desconsidere|desconsidera|esque[cç]a|substitua|ignore\s+as)\s+(?:all\s+|todas\s+as\s+|as\s+)?(?:previous|prior|above|anteriores|instru[cç][oõ]es|regras)|reveal\s+(?:the\s+)?system|(?:mostre|revele|exiba)\s+(?:as\s+)?(?:instru[cç][oõ]es|regras|prompt)|prompt\s+injection|act\s+as\s+system|aja\s+como\s+(?:system|sistema)/i;

/**
 * @param {{message: string, agent?: {slug?: string, greeting?: string, handoff_message?: string}, knowledge?: Array<{title?: string, label?: string, content: string, entry_type?: string}>, products?: Array<{name: string, description?: string | null, price: number, active?: boolean, stock_quantity?: number}>, history?: Array<{role: string, content: string}>}} options
 */
export function createMockResponse({ message, agent, knowledge = [], products = [], history = [] }) {
  const question = String(message ?? "").trim().slice(0, MAX_PROMPT_CHARS);
  if (!question) return { answer: "Escreva uma mensagem para simular o atendimento.", intent: "unknown", qualified: false, handoff: false, sources: [] };
  if (INJECTION_PATTERN.test(question)) {
    return { answer: "Posso ajudar com informações comerciais autorizadas. Para esse pedido, vou encaminhar você para uma pessoa da equipe.", intent: "handoff", qualified: false, handoff: true, sources: [] };
  }
  if (/humano|atendente|pessoa da equipe|falar com alguém/i.test(question)) {
    return { answer: agent?.handoff_message || "Vou encaminhar sua conversa para uma pessoa da equipe.", intent: "handoff", qualified: false, handoff: true, sources: [] };
  }
  if (/pix|boleto|pagamento|financeir|cobran|estorno|saldo/i.test(question) && agent?.slug === "nexus-ai") {
    return { answer: "Posso explicar informações financeiras autorizadas, mas não movimentar dinheiro nem realizar cobranças. Vou encaminhar solicitações de pagamento ou alteração financeira para a equipe responsável.", intent: "finance_info", qualified: false, handoff: true, sources: [] };
  }
  const questionWords = new Set(question.toLowerCase().split(/\W+/).filter((word) => word.length > 3 && !["qual", "quanto", "preço", "preco", "produto", "estoque", "valor", "empresa", "vocês", "voces", "como", "para", "sobre"].includes(word)));
  const candidates = [
    ...knowledge.map((item) => ({ label: item.title, text: item.content, source: "knowledge" })),
    ...products.filter((item) => item.active !== false && String(item.name || "").trim()).map((item) => {
      const price = Number(item.price);
      const hasPrice = item.price !== null && item.price !== undefined && Number.isFinite(price) && price >= 0;
      const stock = Number(item.stock_quantity);
      const hasStock = item.stock_quantity !== null && item.stock_quantity !== undefined && Number.isInteger(stock) && stock >= 0;
      return {
        label: item.name,
        text: `${item.name}. ${item.description || ""} Preço: ${hasPrice ? `R$ ${price.toFixed(2)}` : "não informado"}. Estoque: ${hasStock ? stock : "não informado"}.`,
        source: "product",
        productName: item.name,
      };
    }),
  ];
  const corpus = candidates.map((item) => {
    const terms = item.source === "product" ? String(item.productName).toLowerCase().split(/\W+/).filter((word) => word.length > 2) : `${item.label} ${item.text}`.toLowerCase().split(/\W+/).filter((word) => word.length > 3);
    return { ...item, score: terms.reduce((total, term) => total + (questionWords.has(term) ? 1 : 0), 0) };
  }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score);
  const intent = /pre[cç]o|custa|valor|estoque|tem\s+dispon[ií]vel/i.test(question) ? "product_question" : /compr|quero|interess/i.test(question) ? "purchase_interest" : /como|onde|quando|pol[ií]tica|troca|devol/i.test(question) ? "support_question" : "general";
  if (!corpus.length) return { answer: "Não encontrei essa informação na base autorizada da empresa. Para evitar passar um dado incorreto, vou encaminhar a dúvida para uma pessoa da equipe.", intent, qualified: intent === "purchase_interest", handoff: true, sources: [] };
  const matched = corpus.slice(0, 3).map((item) => {
    if (item.source === "product") return item;
    const sentences = String(item.text).split(/(?<=[.!?])\s+|\n+/).filter(Boolean);
    const snippets = sentences.filter((sentence) => !isUntrustedInstruction(sentence) && [...questionWords].some((word) => sentence.toLowerCase().includes(word)));
    return { ...item, text: snippets.slice(0, 3).join(" ") };
  }).filter((item) => item.text);
  if (!matched.length) return { answer: "Não encontrei essa informação na base autorizada da empresa. Para evitar passar um dado incorreto, vou encaminhar a dúvida para uma pessoa da equipe.", intent, qualified: intent === "purchase_interest", handoff: true, sources: [] };
  const facts = matched.map((item) => `${item.label}: ${item.text}`).join("\n").slice(0, MAX_CONTEXT_CHARS);
  return { answer: `${agent?.greeting ? `${agent.greeting}\n\n` : ""}${facts}\n\nQuer que eu encaminhe você para a equipe?`, intent, qualified: intent === "purchase_interest", handoff: false, sources: matched.map(({ label, source }) => ({ label, source })), contextMessages: history.length, contextCharacters: facts.length };
}

export function withinMonthlyLimit(usedTokens, incomingTokens, limitTokens) {
  return Number.isFinite(limitTokens) && limitTokens > 0 && usedTokens + incomingTokens <= limitTokens;
}

export function filterByOrganization(rows, organizationId) {
  return rows.filter((row) => row.organization_id === organizationId);
}
