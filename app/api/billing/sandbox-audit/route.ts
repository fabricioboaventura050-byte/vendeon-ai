import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const asaasBase = "https://api-sandbox.asaas.com/v3";
const expectedBranch = "feature/asaas-financeiro-sandbox";

function tokenEquals(expected: string, actual: unknown) {
  if (typeof actual !== "string") return false;
  const left = Buffer.from(expected, "utf8");
  const right = Buffer.from(actual, "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}

async function providerGet(path: string, key: string) {
  return fetch(`${asaasBase}${path}`, {
    method: "GET",
    headers: { accept: "application/json", access_token: key },
    cache: "no-store",
    signal: AbortSignal.timeout(12000),
  });
}

export async function GET() {
  if (
    process.env.VERCEL_ENV !== "preview" ||
    process.env.VERCEL_GIT_COMMIT_REF !== expectedBranch
  ) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const apiKey = process.env.ASAAS_SANDBOX_API_KEY;
  const configuredAccountId = process.env.ASAAS_SANDBOX_ACCOUNT_ID;
  const webhookToken = process.env.ASAAS_SANDBOX_WEBHOOK_TOKEN;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!apiKey || !configuredAccountId || !webhookToken || !supabaseUrl || !serviceKey) {
    return NextResponse.json({ error: "Preview test configuration incomplete" }, { status: 503 });
  }

  let projectRef = "";
  try {
    projectRef = new URL(supabaseUrl).hostname.split(".")[0] ?? "";
  } catch {
    return NextResponse.json({ error: "Preview test configuration invalid" }, { status: 503 });
  }

  const webhookSecretFormatValid =
    webhookToken.length >= 32 && webhookToken.length <= 255 && !/\s/.test(webhookToken);

  try {
    const [accountResponse, webhooksResponse, dbResponse] = await Promise.all([
      providerGet("/myAccount/status/", apiKey),
      providerGet("/webhooks?offset=0&limit=100", apiKey),
      fetch(`${supabaseUrl}/rest/v1/billing_contracts?select=id&limit=0`, {
        method: "GET",
        headers: {
          apikey: serviceKey,
          authorization: `Bearer ${serviceKey}`,
          accept: "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(12000),
      }),
    ]);

    const accountPayload = await accountResponse.json().catch(() => ({}));
    const webhookPayload = await webhooksResponse.json().catch(() => ({}));
    const account = accountPayload && typeof accountPayload === "object"
      ? accountPayload as Record<string, unknown>
      : {};
    const asaasAccountId = typeof account.accountId === "string"
      ? account.accountId
      : typeof account.id === "string"
        ? account.id
        : null;
    const data = webhookPayload && typeof webhookPayload === "object" &&
      Array.isArray((webhookPayload as Record<string, unknown>).data)
      ? (webhookPayload as { data: Array<Record<string, unknown>> }).data
      : [];

    const webhookResults = data.map((hook) => ({
      id: typeof hook.id === "string" ? hook.id : null,
      url: typeof hook.url === "string" ? hook.url : null,
      active: typeof hook.enabled === "boolean"
        ? hook.enabled
        : typeof hook.active === "boolean"
          ? hook.active
          : null,
      sendType: typeof hook.sendType === "string" ? hook.sendType : null,
      events: Array.isArray(hook.events)
        ? hook.events.filter((event): event is string => typeof event === "string")
        : [],
      authenticationConfigured: typeof hook.authToken === "string" && hook.authToken.length > 0,
      authenticationMatchesPreviewSecret:
        typeof hook.authToken === "string" && tokenEquals(webhookToken, hook.authToken),
    }));

    return NextResponse.json({
      scope: {
        vercelEnvironment: process.env.VERCEL_ENV,
        branch: process.env.VERCEL_GIT_COMMIT_REF,
        asaasHost: asaasBase,
        supabaseProjectRef: projectRef,
        supabaseIsKnownTestProject: projectRef === "vuwbvibolcmuoecdpuqx",
      },
      sandboxFlagEnabled: process.env.ASAAS_SANDBOX_ENABLED === "true",
      asaas: {
        reachable: accountResponse.ok,
        httpStatus: accountResponse.status,
        configuredAccountId,
        accountIdReturnedByApi: asaasAccountId,
        accountIdMatchesConfigured: asaasAccountId === configuredAccountId,
      },
      supabase: {
        reachable: dbResponse.ok,
        httpStatus: dbResponse.status,
        testBillingTableAccessible: dbResponse.ok,
      },
      webhook: {
        reachable: webhooksResponse.ok,
        httpStatus: webhooksResponse.status,
        tokenFormatValid: webhookSecretFormatValid,
        registrations: webhookResults,
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Sandbox connectivity check failed" }, { status: 502 });
  }
}
