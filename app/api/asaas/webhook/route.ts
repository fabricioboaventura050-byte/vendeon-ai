import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { adminClient, sandboxReady } from "../../billing/_shared";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!sandboxReady()) return new NextResponse("Sandbox webhook não configurado", { status: 503 });
  const expected = process.env.ASAAS_SANDBOX_WEBHOOK_TOKEN!;
  const received = request.headers.get("asaas-access-token") ?? "";
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(received, "utf8");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return new NextResponse("Não autorizado", { status: 401 });
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > 256_000) return new NextResponse("Payload muito grande", { status: 413 });
  let payload: unknown;
  try { payload = await request.json(); } catch { return new NextResponse("JSON inválido", { status: 400 }); }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return new NextResponse("Evento inválido", { status: 400 });
  const event = payload as Record<string, unknown>;
  const account = event.account as Record<string, unknown> | undefined;
  if (account?.id !== process.env.ASAAS_SANDBOX_ACCOUNT_ID) return new NextResponse("Conta sandbox inválida", { status: 401 });
  if (typeof event.id !== "string" || typeof event.event !== "string") return new NextResponse("Evento sem identificador", { status: 400 });
  try {
    const { data, error } = await adminClient().rpc("process_asaas_webhook", { p_event: event });
    if (error) return new NextResponse("Falha ao persistir evento", { status: 500 });
    return NextResponse.json({ received: true, duplicate: Boolean(data?.duplicate) });
  } catch {
    return new NextResponse("Falha ao processar evento", { status: 500 });
  }
}
