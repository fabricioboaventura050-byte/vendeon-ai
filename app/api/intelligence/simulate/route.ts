import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { canSimulateRole, createMockResponse, estimateCostUsd, estimateTokens, normalizeConversation, withinMonthlyLimit } from "../../../../lib/intelligence/core.mjs";
import { getIntelligenceAuth } from "../_auth";
import { consumeDistributedRateLimit } from "../../../../lib/security/rate-limit.mjs";

export const runtime = "nodejs";

function createRateLimitClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function POST(request: Request) {
  const auth = await getIntelligenceAuth(request);
  if (!auth) return NextResponse.json({ error: "Sessão inválida. Entre novamente." }, { status: 401 });
  let body: { organizationId?: string; agentId?: string; message?: string; history?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Formato de solicitação inválido." }, { status: 400 }); }
  const organizationId = String(body.organizationId || "");
  if (!organizationId || !String(body.message || "").trim() || String(body.message).length > 4000) {
    return NextResponse.json({ error: "Informe empresa e uma mensagem de até 4.000 caracteres." }, { status: 400 });
  }

  const { data: membership } = await auth.client.from("organization_members").select("organization_id,role")
    .eq("organization_id", organizationId).eq("user_id", auth.userId).maybeSingle();
  if (!membership || !canSimulateRole(membership.role)) return NextResponse.json({ error: "Seu perfil não pode usar o simulador desta empresa." }, { status: 403 });

  const rate = await consumeDistributedRateLimit(createRateLimitClient(), {
    subject: `${organizationId}:${auth.userId}`,
    scope: "intelligence_simulation",
    limit: 30,
    windowSeconds: 60,
  });
  if (rate.status === "unavailable") return NextResponse.json({ error: "Proteção de requisições indisponível." }, { status: 503, headers: { "cache-control": "no-store" } });
  if (rate.status === "limited") return NextResponse.json({ error: "Muitas simulações. Aguarde antes de tentar novamente." }, {
    status: 429, headers: { "cache-control": "no-store", "retry-after": String(rate.retryAfterSeconds) },
  });

  const { data: agent, error: agentError } = await auth.client.from("intelligence_agents").select("*")
    .eq("organization_id", organizationId).eq("id", body.agentId || "").maybeSingle();
  if (agentError || !agent) return NextResponse.json({ error: "Agente não encontrado nesta empresa." }, { status: 404 });
  const [knowledgeResult, productsResult, limitsResult] = await Promise.all([
    auth.client.from("intelligence_knowledge_entries").select("title,content,entry_type").eq("organization_id", organizationId).limit(100),
    auth.client.from("products").select("name,description,price,active,stock_quantity").eq("organization_id", organizationId).eq("active", true).limit(100),
    auth.client.from("intelligence_usage_limits").select("monthly_token_limit,alert_threshold_percent").eq("organization_id", organizationId).maybeSingle(),
  ]);
  const knowledge = knowledgeResult.data;
  const products = productsResult.data;
  const limits = limitsResult.data;
  const month = new Date(); month.setUTCDate(1); month.setUTCHours(0, 0, 0, 0);
  const { data: usage } = await auth.client.from("intelligence_usage_events").select("input_tokens,output_tokens")
    .eq("organization_id", organizationId).gte("created_at", month.toISOString()).limit(10000);
  const usedTokens = (usage || []).reduce((sum, item) => sum + Number(item.input_tokens || 0) + Number(item.output_tokens || 0), 0);
  const message = String(body.message).trim().slice(0, 4000);
  const history = normalizeConversation(body.history);
  const limitTokens = Number(limits?.monthly_token_limit || 10000);
  const result = createMockResponse({
    message,
    agent,
    knowledge: (knowledge || []) as Array<{ title: string; content: string; entry_type: string }>,
    products: (products || []) as Array<{ name: string; description: string | null; price: number; active: boolean; stock_quantity?: number }>,
    history,
  });
  const inputTokens = estimateTokens(`${agent.instructions || ""}\n${message}\n${history.map((item) => item.content).join("\n")}\n${"x".repeat(result.contextCharacters || 0)}`);
  const outputTokens = estimateTokens(result.answer);
  if (!withinMonthlyLimit(usedTokens, inputTokens + outputTokens, limitTokens)) {
    return NextResponse.json({ error: "Limite mensal de simulação atingido. Peça ao administrador para revisar o limite.", usedTokens, limitTokens, blocked: true }, { status: 429 });
  }
  const cost = estimateCostUsd(inputTokens, outputTokens);
  const { data: reservation, error: logError } = await auth.client.rpc("record_intelligence_simulation", {
    p_organization_id: organizationId, p_agent_id: agent.id, p_actor_id: auth.userId,
    p_input_tokens: inputTokens, p_output_tokens: outputTokens,
  });
  if (logError) return NextResponse.json({ error: "Não foi possível registrar a simulação com segurança." }, { status: 500 });
  const usageReservation = Array.isArray(reservation) ? reservation[0] : reservation;
  if (!usageReservation?.allowed) return NextResponse.json({ error: "Limite mensal de simulação atingido. Peça ao administrador para revisar o limite.", usedTokens: usageReservation?.used_tokens ?? usedTokens, limitTokens: usageReservation?.limit_tokens ?? limitTokens, blocked: true }, { status: 429 });
  const { error: auditError } = await auth.client.rpc("record_intelligence_audit_event", {
    p_organization_id: organizationId, p_actor_id: auth.userId, p_action: "agent.simulated", p_resource_type: "agent", p_resource_id: agent.id,
    p_metadata: { intent: result.intent, handoff: result.handoff },
  });
  if (auditError) return NextResponse.json({ error: "Não foi possível registrar a auditoria da simulação." }, { status: 500 });
  return NextResponse.json({ ...result, usage: { mode: "simulation", inputTokens, outputTokens, estimatedCostUsd: cost, usedTokens: usageReservation.used_tokens, limitTokens: usageReservation.limit_tokens, alertThresholdPercent: limits?.alert_threshold_percent || 80 } });
}
