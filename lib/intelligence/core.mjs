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

const OPENAI_REQUEST_TIMEOUT_MS = 15000;
const MAX_PROVIDER_OUTPUT_TOKENS = 2048;
const MAX_PROVIDER_INPUT_CHARS = 40000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Fail-closed server configuration. Only literal "true" enables the future provider path. */
/** @returns {{enabled:false,valid:boolean,reason:string,timeoutMs:number}|{enabled:true,valid:true,reason:"enabled",model:string,timeoutMs:number,apiKey:string}} */
export function getOpenAIExecutionConfig(env = {}) {
  const flag = env.VENDEON_OPENAI_ENABLED;
  const disabled = (reason) => ({ enabled: false, valid: ["flag_missing", "flag_disabled"].includes(reason), reason, timeoutMs: OPENAI_REQUEST_TIMEOUT_MS });
  if (flag === undefined || flag === "") return disabled("flag_missing");
  if (flag === "false") return disabled("flag_disabled");
  if (flag !== "true") return disabled("invalid_flag");

  const apiKey = String(env.OPENAI_API_KEY || "").trim();
  const model = String(env.OPENAI_MODEL || "").trim();
  if (apiKey.length < 20 || /\s/.test(apiKey)) return disabled("invalid_api_key");
  if (!/^[a-z0-9][a-z0-9._-]{1,99}$/i.test(model)) return disabled("invalid_model");
  const config = { enabled: true, valid: true, reason: "enabled", model, timeoutMs: OPENAI_REQUEST_TIMEOUT_MS };
  // Prevent accidental key disclosure through JSON serialization or object logging.
  Object.defineProperty(config, "apiKey", { value: apiKey, enumerable: false });
  return config;
}

function requestUserText(messages = []) {
  return messages.filter((item) => item?.role === "user").map((item) => String(item?.content || "")).join("\n");
}

function nexusRequestsFinancialAction(agentSlug, messages) {
  if (agentSlug !== "nexus-ai") return false;
  const text = requestUserText(messages);
  return /(?:fa[cç]a|realize|efetue|processe|movimente|transfira|cobre|pague|estorne|reembolse|altere|atualize|cancele)\b.{0,60}\b(?:dinheiro|pagamento|cobran[cç]a|pix|boleto|saldo|estorno|reembolso)\b/i.test(text)
    || /\b(?:movimentar|transferir|cobrar|pagar|estornar|reembolsar|alterar|atualizar|cancelar)\b.{0,60}\b(?:dinheiro|pagamento|cobran[cç]a|pix|boleto|saldo|estorno|reembolso)\b/i.test(text);
}

function hasImmutableGuardrails(messages = []) {
  const systemText = messages.filter((item) => item?.role === "system").map((item) => String(item?.content || "")).join("\n");
  return systemText.includes("Nunca invente preços, estoque, pagamentos")
    && systemText.includes("Não execute ações financeiras")
    && systemText.includes("Não chame ferramentas externas");
}

function normalizeGroundingText(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR")
    .replace(/[^a-z0-9%]+/g, " ").trim().replace(/\s+/g, " ");
}

const SAFE_HANDOFF_SENTENCES = new Set([
  normalizeGroundingText("Não encontrei essa informação na base autorizada da empresa. Para evitar passar um dado incorreto, vou encaminhar a dúvida para uma pessoa da equipe."),
  normalizeGroundingText("Vou encaminhar sua conversa para uma pessoa da equipe."),
  normalizeGroundingText("Quer que eu encaminhe você para a equipe?"),
]);

/** Extractive by design: every factual answer sentence must occur within one authorized, same-tenant fact. */
export function verifyAuthorizedProviderResponse({ text, organizationId, facts }) {
  if (typeof text !== "string" || !text.trim() || !UUID_RE.test(String(organizationId || "")) || !Array.isArray(facts) || facts.length === 0 || facts.length > 100) {
    return { valid: false, sourceIds: [] };
  }
  const trustedSentences = facts.flatMap((fact) => {
    if (fact?.organization_id !== organizationId || fact?.authorized !== true || fact?.active === false || !fact?.id || typeof fact?.content !== "string") return [];
    return fact.content.split(/(?<=[.!?])\s+|\n+/).filter((sentence) => !isUntrustedInstruction(sentence))
      .map((sentence) => ({ sentence: normalizeGroundingText(sentence), id: String(fact.id) })).filter((source) => source.sentence.length >= 3);
  });
  if (!trustedSentences.length) return { valid: false, sourceIds: [] };
  const outputSentences = String(text).split(/(?<=[.!?])\s+|\n+/).map(normalizeGroundingText).filter(Boolean);
  if (!outputSentences.length) return { valid: false, sourceIds: [] };
  const sourceIds = new Set();
  for (const sentence of outputSentences) {
    if (SAFE_HANDOFF_SENTENCES.has(sentence)) continue;
    const source = trustedSentences.find((candidate) => (` ${candidate.sentence} `).includes(` ${sentence} `));
    if (!source) return { valid: false, sourceIds: [] };
    sourceIds.add(source.id);
  }
  return { valid: true, sourceIds: [...sourceIds] };
}

/** Strict Responses API payload: no tools, storage or unvalidated role/message types. */
export function buildOpenAIResponsesPayload(request) {
  const maxOutputTokens = Number(request?.maxOutputTokens);
  const model = String(request?.model || "");
  const messages = request?.messages;
  if (!/^[a-z0-9][a-z0-9._-]{1,99}$/i.test(model)
    || !Number.isInteger(maxOutputTokens) || maxOutputTokens < 1 || maxOutputTokens > MAX_PROVIDER_OUTPUT_TOKENS
    || !Array.isArray(messages) || messages.length < 1 || messages.length > 18
    || messages.some((message) => !["system", "user", "assistant"].includes(message?.role) || typeof message?.content !== "string")
    || messages.reduce((total, message) => total + message.content.length, 0) > MAX_PROVIDER_INPUT_CHARS) {
    throw new Error("Invalid OpenAI Responses API request");
  }
  return { model, input: messages.map(({ role, content }) => ({ role, content })), max_output_tokens: maxOutputTokens, store: false, tools: [] };
}

/**
 * Future provider execution must go through this function. The atomic quota reservation
 * is required and completes before the provider is called. This function is only used
 * with an injected provider in tests in this branch; the web route remains simulation-only.
 */
export async function runGuardedOpenAIRequest({ env = {}, agent, actorId, request, authorizedFacts, provider, reserveUsage, finalizeUsage }) {
  const config = getOpenAIExecutionConfig(env);
  if (!config.enabled) return { status: "disabled", reason: config.reason };
  if (!agent?.id || !agent?.organization_id || agent.execution_enabled !== true) return { status: "agent_disabled" };
  if (nexusRequestsFinancialAction(agent?.slug, request?.messages || [])) return { status: "refused_financial_action" };
  if (!provider || typeof provider.complete !== "function") return { status: "provider_unavailable" };
  if (typeof reserveUsage !== "function" || typeof finalizeUsage !== "function") return { status: "usage_reservation_unavailable" };
  if (!UUID_RE.test(String(actorId || "")) || !UUID_RE.test(String(agent.id)) || !UUID_RE.test(String(agent.organization_id)) || !UUID_RE.test(String(request?.idempotencyKey || ""))) return { status: "invalid_execution_context" };
  if (!Array.isArray(authorizedFacts) || !authorizedFacts.some((fact) => fact?.authorized === true && fact?.organization_id === agent.organization_id && Boolean(fact?.id) && typeof fact?.content === "string")) return { status: "authorized_facts_unavailable" };
  const maxOutputTokens = Number(request?.maxOutputTokens);
  if (!Number.isInteger(maxOutputTokens) || maxOutputTokens < 1 || maxOutputTokens > MAX_PROVIDER_OUTPUT_TOKENS || !Array.isArray(request?.messages) || request.messages.length < 1) {
    return { status: "invalid_request" };
  }
  if (!hasImmutableGuardrails(request.messages)) return { status: "guardrails_missing" };
  let approvedInput;
  try { approvedInput = buildOpenAIResponsesPayload({ ...request, model: config.model }); }
  catch { return { status: "invalid_request" }; }
  const inputTokens = Math.ceil(estimateTokens(JSON.stringify(approvedInput.input)) * 1.2);
  let reservation;
  try {
    reservation = await reserveUsage({
      organizationId: String(agent?.organization_id || ""),
      agentId: String(agent?.id || ""),
      actorId,
      idempotencyKey: request.idempotencyKey,
      inputTokens,
      outputTokens: maxOutputTokens,
      projectedTokens: inputTokens + maxOutputTokens,
      model: config.model,
      provider: "openai",
    });
  } catch {
    return { status: "usage_reservation_failed" };
  }
  if (reservation?.replayed) return { status: "idempotency_replay" };
  if (!reservation?.allowed) return { status: "quota_blocked", usedTokens: reservation?.usedTokens, limitTokens: reservation?.limitTokens };
  if (!reservation.id) return { status: "usage_reservation_invalid" };

  const controller = new AbortController();
  let timer;
  try {
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => {
        controller.abort();
        const error = new Error("Provider request timed out");
        error.name = "TimeoutError";
        reject(error);
      }, config.timeoutMs);
    });
    const providerRequest = Promise.resolve().then(() => provider.complete({ ...request, model: config.model }, { signal: controller.signal, reservationId: reservation.id, timeoutMs: config.timeoutMs }));
    let response;
    try { response = await Promise.race([providerRequest, timeout]); }
    catch (error) {
      const timedOut = error?.name === "TimeoutError" || controller.signal.aborted;
      try { await finalizeUsage({ organizationId: agent.organization_id, actorId, reservationId: reservation.id, status: timedOut ? "timeout" : "provider_error", inputTokens: null, outputTokens: null }); }
      catch { return { status: "usage_finalize_failed" }; }
      return { status: timedOut ? "timeout" : "provider_error" };
    }
    const hasUsage = Number.isInteger(response?.inputTokens) && response.inputTokens >= 0 && response.inputTokens <= 10000000
      && Number.isInteger(response?.outputTokens) && response.outputTokens >= 0 && response.outputTokens <= 10000000;
    const validUsage = hasUsage && response.outputTokens > 0 && response.inputTokens + response.outputTokens <= inputTokens + maxOutputTokens;
    if (typeof response?.text !== "string" || !response.text.trim() || !validUsage) {
      try { await finalizeUsage({ organizationId: agent.organization_id, actorId, reservationId: reservation.id, status: "invalid_response", inputTokens: hasUsage ? response.inputTokens : null, outputTokens: hasUsage ? response.outputTokens : null }); }
      catch { return { status: "usage_finalize_failed" }; }
      return { status: "invalid_response" };
    }
    const verification = verifyAuthorizedProviderResponse({ text: response.text, organizationId: agent.organization_id, facts: authorizedFacts });
    if (!verification.valid) {
      try { await finalizeUsage({ organizationId: agent.organization_id, actorId, reservationId: reservation.id, status: "unverified_response", inputTokens: response.inputTokens, outputTokens: response.outputTokens }); }
      catch { return { status: "usage_finalize_failed" }; }
      return { status: "unverified_response" };
    }
    try { await finalizeUsage({ organizationId: agent.organization_id, actorId, reservationId: reservation.id, status: "completed", inputTokens: response.inputTokens, outputTokens: response.outputTokens }); }
    catch { return { status: "usage_finalize_failed" }; }
    return { status: "completed", response: { text: response.text, inputTokens: response.inputTokens, outputTokens: response.outputTokens, provider: "openai", model: config.model }, sourceIds: verification.sourceIds };
  } finally {
    clearTimeout(timer);
  }
}

export function filterByOrganization(rows, organizationId) {
  return rows.filter((row) => row.organization_id === organizationId);
}
