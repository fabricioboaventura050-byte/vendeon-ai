import { NextRequest, NextResponse } from "next/server";
import { adminClient, asaasRequest, authorizeManager, isUuid, planCatalog, sandboxReady, type BillingPlan } from "../_shared";
import { managedPlanFromRow } from "../managed-plan.mjs";

export const runtime = "nodejs";

type Body = { organizationId?: unknown; requestId?: unknown; plan?: unknown; billingType?: unknown; name?: unknown; email?: unknown; cpfCnpj?: unknown; phone?: unknown };
type ProviderCustomer = { id: string };
type ProviderSubscription = { id: string; status?: string };
type ProviderCheckout = { id: string };

export async function POST(request: NextRequest) {
  if (!sandboxReady()) return NextResponse.json({ error: "Financeiro de testes indisponível. Configure apenas as variáveis sandbox no Preview." }, { status: 503 });
  let body: Body;
  try { body = await request.json() as Body; } catch { return NextResponse.json({ error: "Dados inválidos." }, { status: 400 }); }
  if (!isUuid(body.organizationId) || !isUuid(body.requestId) || typeof body.plan !== "string" || !(body.plan in planCatalog) || !["PIX", "BOLETO", "CREDIT_CARD"].includes(String(body.billingType))) {
    return NextResponse.json({ error: "Plano ou forma de pagamento inválidos." }, { status: 400 });
  }
  const plan = body.plan as BillingPlan;
  const billingType = body.billingType as "PIX" | "BOLETO" | "CREDIT_CARD";
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
  const email = typeof body.email === "string" ? body.email.trim().slice(0, 254) : "";
  const cpfCnpj = typeof body.cpfCnpj === "string" ? body.cpfCnpj.replace(/\D/g, "").slice(0, 14) : "";
  if (name.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || ![11,14].includes(cpfCnpj.length)) {
    return NextResponse.json({ error: "Informe nome, e-mail e CPF/CNPJ válidos para o pagador." }, { status: 400 });
  }
  const auth = await authorizeManager(request, body.organizationId);
  if (auth.error) return auth.error;
  const { db, userId } = auth;
  const { data: planRow, error: planError } = await db.from("admin_plans")
    .select("id,name,monthly_price,active").eq("id", plan).eq("active", true).maybeSingle();
  if (planError) return NextResponse.json({ error: "Catálogo de planos indisponível. Aplique a migração administrativa após backup aprovado." }, { status: 503 });
  const managedPlan = managedPlanFromRow(planRow);
  if (!managedPlan) return NextResponse.json({ error: "Este plano está indisponível para novas assinaturas." }, { status: 409 });
  const { data: previous } = await db.from("billing_contracts").select("id,status,plan,billing_type,asaas_checkout_id,asaas_subscription_id")
    .eq("organization_id", body.organizationId).eq("request_id", body.requestId).maybeSingle();
  if (previous) return NextResponse.json({ contract: previous, checkoutUrl: previous.asaas_checkout_id ? `https://sandbox.asaas.com/checkoutSession/show?id=${encodeURIComponent(previous.asaas_checkout_id)}` : null, reused: true });

  const contractId = crypto.randomUUID();
  const { error: insertError } = await db.from("billing_contracts").insert({
    id: contractId, organization_id: body.organizationId, request_id: body.requestId,
    plan, amount: managedPlan.amount, billing_type: billingType, status: "processing", created_by: userId,
  });
  if (insertError) {
    if (insertError.code === "23505") return NextResponse.json({ error: "Já existe uma assinatura em andamento para esta empresa. Aguarde a confirmação ou cancele antes de iniciar outra." }, { status: 409 });
    return NextResponse.json({ error: "Não foi possível iniciar a assinatura." }, { status: 500 });
  }

  try {
    const { data: mapping } = await db.from("asaas_billing_customers").select("asaas_customer_id").eq("organization_id", body.organizationId).maybeSingle();
    let customerId = mapping?.asaas_customer_id as string | undefined;
    if (!customerId) {
      const created = await asaasRequest<ProviderCustomer>("/customers", { method: "POST", body: JSON.stringify({ name, email, cpfCnpj, phone: typeof body.phone === "string" ? body.phone.replace(/\D/g, "").slice(0, 20) : undefined, externalReference: body.organizationId, notificationDisabled: true }) });
      customerId = created.id;
      const { error: mapError } = await db.from("asaas_billing_customers").insert({ organization_id: body.organizationId, asaas_customer_id: customerId });
      if (mapError && mapError.code !== "23505") throw new Error("Não foi possível vincular o pagador à empresa.");
    }
    let checkoutUrl: string | null = null;
    if (billingType === "CREDIT_CARD") {
      const callbackBase = process.env.ASAAS_SANDBOX_RETURN_URL!;
      const checkout = await asaasRequest<ProviderCheckout>("/checkouts", { method: "POST", body: JSON.stringify({
        billingTypes: ["CREDIT_CARD"], chargeTypes: ["RECURRENT"], externalReference: contractId,
        callback: { successUrl: `${callbackBase}/planos?retorno=aguardando`, cancelUrl: `${callbackBase}/planos?retorno=cancelado`, expiredUrl: `${callbackBase}/planos?retorno=expirado` },
        items: [{ name: managedPlan.label, quantity: 1, value: managedPlan.amount }],
        customer: customerId,
        subscription: { cycle: "MONTHLY", nextDueDate: new Date(Date.now() + 86400000).toISOString().slice(0,10) },
        minutesToExpire: 60,
      }) });
      checkoutUrl = `https://sandbox.asaas.com/checkoutSession/show?id=${encodeURIComponent(checkout.id)}`;
      await db.from("billing_contracts").update({ asaas_customer_id: customerId, asaas_checkout_id: checkout.id, status: "checkout_pending", updated_at: new Date().toISOString() }).eq("id", contractId);
    } else {
      const subscription = await asaasRequest<ProviderSubscription>("/subscriptions", { method: "POST", body: JSON.stringify({ customer: customerId, billingType, value: managedPlan.amount, cycle: "MONTHLY", nextDueDate: new Date(Date.now() + 86400000).toISOString().slice(0,10), description: managedPlan.label, externalReference: contractId }) });
      await db.from("billing_contracts").update({ asaas_customer_id: customerId, asaas_subscription_id: subscription.id, status: "pending_payment", updated_at: new Date().toISOString() }).eq("id", contractId);
    }
    return NextResponse.json({ contractId, checkoutUrl, status: "pending_payment", sandbox: true });
  } catch (error) {
    const uncertain = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    await adminClient().from("billing_contracts").update({ status: uncertain ? "unknown" : "failed", updated_at: new Date().toISOString() }).eq("id", contractId);
    return NextResponse.json({ error: uncertain ? "Resultado inconclusivo. O sistema não repetirá a criação para evitar cobrança duplicada." : error instanceof Error ? error.message : "Falha ao iniciar cobrança sandbox." }, { status: uncertain ? 504 : 502 });
  }
}
