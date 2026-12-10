import { NextRequest, NextResponse } from "next/server";
import { asaasRequest, authorizeManager, isUuid, sandboxReady } from "../_shared";
import { recordMonitoringEvent } from "../../../../lib/monitoring/telemetry.mjs";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!sandboxReady()) return NextResponse.json({ error: "Financeiro de testes indisponível." }, { status: 503 });
  let body: { organizationId?: unknown; contractId?: unknown };
  try { body = await request.json() as typeof body; } catch { return NextResponse.json({ error: "Dados inválidos." }, { status: 400 }); }
  if (!isUuid(body.organizationId) || !isUuid(body.contractId)) return NextResponse.json({ error: "Empresa ou assinatura inválida." }, { status: 400 });
  const auth = await authorizeManager(request, body.organizationId);
  if (auth.error) return auth.error;
  const { db } = auth;
  const { data: contract, error } = await db.from("billing_contracts")
    .select("id,organization_id,status,asaas_subscription_id,asaas_checkout_id")
    .eq("id", body.contractId).eq("organization_id", body.organizationId).maybeSingle();
  if (error || !contract) return NextResponse.json({ error: "Assinatura não encontrada." }, { status: 404 });
  if (["canceled", "expired", "failed"].includes(contract.status)) return NextResponse.json({ status: contract.status });
  try {
    if (contract.asaas_subscription_id) {
      await asaasRequest(`/subscriptions/${encodeURIComponent(contract.asaas_subscription_id)}`, { method: "DELETE" });
    } else if (contract.asaas_checkout_id) {
      await asaasRequest(`/checkouts/${encodeURIComponent(contract.asaas_checkout_id)}/cancel`, { method: "POST", body: "{}" });
    }
    await db.from("billing_contracts").update({ status: "cancel_requested", updated_at: new Date().toISOString() })
      .eq("id", contract.id).eq("organization_id", body.organizationId);
    return NextResponse.json({ status: "cancel_requested", message: "Cancelamento solicitado no sandbox. A confirmação final será registrada pelo webhook." });
  } catch {
    recordMonitoringEvent({ event: "system.failure", status: 502, code: "BILLING_CANCEL_FAILED" });
    return NextResponse.json({ error: "Não foi possível solicitar o cancelamento no ambiente de testes." }, { status: 502, headers: { "cache-control": "no-store" } });
  }
}
