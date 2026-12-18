import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { verifyBearerSession } from "../../../lib/security/session.mjs";
import { consumeDistributedRateLimit } from "../../../lib/security/rate-limit.mjs";
import { recordMonitoringEvent } from "../../../lib/monitoring/telemetry.mjs";

export const asaasBase = "https://api-sandbox.asaas.com/v3";
export type BillingPlan = "Inicial" | "Profissional" | "Empresarial";
export const planCatalog: Record<BillingPlan, { amount: number; label: string }> = {
  Inicial: { amount: 59.9, label: "VENDEON AI Inicial" },
  Profissional: { amount: 129.9, label: "VENDEON AI Profissional" },
  Empresarial: { amount: 249.9, label: "VENDEON AI Empresarial" },
};

export function sandboxReady() {
  const returnUrl = process.env.ASAAS_SANDBOX_RETURN_URL;
  let validReturn = false;
  try {
    const url = new URL(returnUrl ?? "");
    validReturn = url.protocol === "https:" && url.hostname.endsWith(".vercel.app") && url.hostname !== "vendeon-ai.vercel.app";
  } catch {
    validReturn = false;
  }
  return process.env.ASAAS_SANDBOX_ENABLED === "true" &&
    Boolean(process.env.ASAAS_SANDBOX_API_KEY) &&
    Boolean(process.env.ASAAS_SANDBOX_WEBHOOK_TOKEN) &&
    Boolean(process.env.ASAAS_SANDBOX_ACCOUNT_ID) && validReturn &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) &&
    Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function adminClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Server configuration unavailable");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export async function authorizeManager(request: Request, organizationId: string) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    recordMonitoringEvent({ event: "system.failure", status: 503, code: "AUTH_CONFIG_MISSING" });
    return { error: NextResponse.json({ error: "Serviço de autenticação indisponível." }, { status: 503, headers: { "cache-control": "no-store" } }) };
  }
  const authClient = createClient(url, anon, { auth: { autoRefreshToken: false, persistSession: false } });
  const session = await verifyBearerSession(request.headers.get("authorization"), authClient);
  if (!session.ok) return { error: NextResponse.json({ error: session.status === 401 ? "Sessão inválida." : "Autenticação temporariamente indisponível.", status: session.status }, { status: session.status, headers: { "cache-control": "no-store" } }) };
  const db = adminClient();
  const { data: membership, error } = await db.from("organization_members")
    .select("role").eq("organization_id", organizationId).eq("user_id", session.user.id).maybeSingle();
  if (error || !membership) return { error: NextResponse.json({ error: "Empresa não encontrada para esta conta." }, { status: 403 }) };
  if (!(["owner", "admin"] as string[]).includes(membership.role)) {
    return { error: NextResponse.json({ error: "Apenas proprietário ou administrador pode gerenciar assinaturas." }, { status: 403 }) };
  }
  const rate = await consumeDistributedRateLimit(db, {
    subject: `${organizationId}:${session.user.id}`,
    scope: "billing_manager",
    limit: 8,
    windowSeconds: 60,
  });
  if (rate.status === "unavailable") return { error: NextResponse.json({ error: "Proteção de requisições indisponível; tente novamente." }, { status: 503, headers: { "cache-control": "no-store" } }) };
  if (rate.status === "limited") return { error: NextResponse.json({ error: "Muitas solicitações financeiras. Aguarde antes de tentar novamente." }, { status: 429, headers: { "cache-control": "no-store", "retry-after": String(rate.retryAfterSeconds) } }) };
  return { db, userId: session.user.id };
}

export async function asaasRequest<T>(path: string, init: RequestInit): Promise<T> {
  const key = process.env.ASAAS_SANDBOX_API_KEY;
  if (!key) throw new Error("Sandbox unavailable");
  let response: Response;
  try {
    response = await fetch(`${asaasBase}${path}`, {
      ...init,
      headers: { accept: "application/json", "content-type": "application/json", access_token: key, ...(init.headers ?? {}) },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    const timedOut = error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError");
    const code = timedOut ? "PROVIDER_TIMEOUT" : "PROVIDER_REQUEST_FAILED";
    recordMonitoringEvent({ event: "provider.failure", status: timedOut ? 504 : 502, code });
    throw new Error(timedOut ? "O provedor de testes está indisponível." : "Falha no provedor de testes.");
  }
  const data: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    recordMonitoringEvent({ event: "provider.failure", status: 502, code: "PROVIDER_REJECTED" });
    throw new Error("O provedor de testes não aceitou a solicitação.");
  }
  return data as T;
}

export function isUuid(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}
