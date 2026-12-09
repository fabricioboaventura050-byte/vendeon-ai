const AGENT_BY_WHATSAPP_LABEL = { "VICK AI": "vick-ai", "ALFA AI": "alfa-ai", "NEXUS AI": "nexus-ai" };

/** Maps Work 4's WhatsApp conversation record to a simulation input. It never sends a message. */
export function prepareWhatsAppIntelligenceInput({ conversation, inboundMessage }) {
  const organizationId = String(conversation?.organization_id || "");
  const conversationId = String(conversation?.id || "");
  const agentSlug = AGENT_BY_WHATSAPP_LABEL[String(conversation?.ai_agent || "")];
  const eligible = Boolean(organizationId && conversationId && agentSlug && conversation?.state === "open" && conversation?.handling_mode === "ai");
  return {
    eligible,
    reason: eligible ? "simulation_only" : "conversation_not_enabled_for_ai",
    organizationId,
    conversationId,
    agentSlug: agentSlug || null,
    message: String(inboundMessage?.text || "").slice(0, 4000),
    sendMessage: false,
  };
}

/** Stable CRM event contract; only a qualification signal is returned, never customer payment data. */
export function toCrmQualificationEvent({ organizationId, leadId, result }) {
  if (!organizationId || !leadId || !result || result.handoff) return null;
  return {
    organization_id: String(organizationId),
    lead_id: String(leadId),
    qualification: result.qualified ? "qualified" : "unqualified",
    intent: String(result.intent || "unknown").slice(0, 40),
    source: "vendeon_intelligence",
    stage: null,
    updatePaymentState: false,
  };
}

/** Maps only real provider usage to Work 3's admin_ai_usage contract. Simulations are excluded. */
export function toAdminUsageProjection(event) {
  if (!event || event.mode !== "provider") return null;
  const cost = Number(event.estimated_cost_usd);
  if (!Number.isFinite(cost) || cost < 0) return null;
  const start = new Date(event.created_at || Date.now());
  const periodStart = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  const periodEnd = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  return {
    provider: String(event.provider || "unknown").slice(0, 80),
    model: String(event.model || "unknown").slice(0, 120),
    request_count: 1,
    cost: Number(cost.toFixed(6)),
    period_start: periodStart.toISOString(),
    period_end: periodEnd.toISOString(),
  };
}

/** Production caller adapter for the tenant-scoped, transactional provider quota RPCs. */
export function createProviderUsageCallbacks(client) {
  if (!client || typeof client.rpc !== "function") throw new Error("A server-authenticated Supabase client is required.");
  return {
    async reserveUsage(input) {
      const { data, error } = await client.rpc("reserve_intelligence_provider_usage", {
        p_organization_id: input.organizationId,
        p_agent_id: input.agentId,
        p_actor_id: input.actorId,
        p_idempotency_key: input.idempotencyKey,
        p_model: input.model,
        p_input_tokens: input.inputTokens,
        p_output_tokens: input.outputTokens,
      });
      if (error) throw new Error(`Provider usage reservation failed: ${error.message || "database error"}`);
      const row = Array.isArray(data) ? data[0] : data;
      return {
        allowed: row?.allowed === true,
        id: typeof row?.reservation_id === "string" ? row.reservation_id : undefined,
        usedTokens: Number(row?.used_tokens || 0),
        limitTokens: Number(row?.limit_tokens || 0),
        replayed: row?.replayed === true,
        reason: String(row?.reason || "unknown"),
      };
    },
    async finalizeUsage(input) {
      const { error } = await client.rpc("finalize_intelligence_provider_usage", {
        p_organization_id: input.organizationId,
        p_reservation_id: input.reservationId,
        p_actor_id: input.actorId,
        p_status: input.status,
        p_input_tokens: input.inputTokens,
        p_output_tokens: input.outputTokens,
      });
      if (error) throw new Error(`Provider usage finalization failed: ${error.message || "database error"}`);
    },
  };
}
