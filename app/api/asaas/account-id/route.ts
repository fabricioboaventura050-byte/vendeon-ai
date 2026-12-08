import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

// Read-only, branch-scoped diagnostic. It does not enable the billing module
// or create customers, subscriptions, charges, or webhooks.
export async function GET() {
  if (
    process.env.VERCEL_ENV !== "preview" ||
    process.env.VERCEL_GIT_COMMIT_REF !== "feature/asaas-financeiro-sandbox"
  ) {
    return new NextResponse(null, { status: 404, headers: { "cache-control": "no-store" } });
  }

  const apiKey = process.env.ASAAS_SANDBOX_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "Sandbox API key is not configured." }, { status: 503, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });
  }

  try {
    const response = await fetch("https://api-sandbox.asaas.com/v3/myAccount/status/", {
      method: "GET",
      headers: { accept: "application/json", access_token: apiKey },
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      return NextResponse.json({ error: "Sandbox account lookup failed.", providerStatus: response.status }, { status: 502, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });
    }

    const data: unknown = await response.json();
    if (!data || typeof data !== "object" || !("id" in data) || typeof data.id !== "string") {
      return NextResponse.json({ error: "Sandbox account response did not include an account ID." }, { status: 502, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });
    }

    return NextResponse.json(
      { accountId: data.id, environment: "sandbox" },
      { headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } },
    );
  } catch {
    return NextResponse.json({ error: "Sandbox account lookup could not be completed." }, { status: 502, headers: { "cache-control": "no-store", "x-robots-tag": "noindex" } });
  }
}
