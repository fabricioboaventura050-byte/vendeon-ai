import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { POST as sendWhatsAppMessage } from "@/app/api/whatsapp/messages/route";
import { ApiError, apiError, authenticate } from "@/app/lib/whatsapp-server";

export async function POST(request: NextRequest) {
  try {
    if (process.env.WHATSAPP_SEND_ENABLED !== "true") throw new ApiError(403, "Envio real permanece desativado até a autorização de destinatário de teste.");
    const body = await request.json().catch(() => null) as Record<string, unknown> | null;
    if (!body) throw new ApiError(400, "Dados inválidos.");
    const to = typeof body?.to === "string" ? body.to : "";
    const text = typeof body?.text === "string" ? body.text : "";
    if (!to || !text) throw new ApiError(400, "Destinatário e mensagem são obrigatórios.");
    const { user, db } = await authenticate(request);
    const { data: membership } = await db.from("organization_members").select("organization_id")
      .eq("user_id", user.id).limit(1).maybeSingle();
    if (!membership) throw new ApiError(403, "Conta sem empresa.");
    const { data: account } = await db.from("whatsapp_accounts").select("id")
      .eq("organization_id", membership.organization_id).eq("connection_status", "connected").limit(1).maybeSingle();
    if (!account) throw new ApiError(503, "Conecte um número oficial do WhatsApp primeiro.");
    const forwarded = new NextRequest(request.url, {
      method: "POST",
      headers: { authorization: request.headers.get("authorization") ?? "", "content-type": "application/json" },
      body: JSON.stringify({
        organization_id: membership.organization_id, account_id: account.id,
        to: to.replace(/\D/g, ""), type: "text", text: { body: text },
        idempotency_key: typeof body.idempotency_key === "string" && /^[A-Za-z0-9_-]{12,80}$/.test(body.idempotency_key) ? body.idempotency_key : randomUUID().replace(/-/g, ""),
      }),
    });
    const result = await sendWhatsAppMessage(forwarded);
    const payload = await result.json().catch(() => ({})) as Record<string, unknown>;
    if (!result.ok) return NextResponse.json({ success: false, error: payload.error ?? "Falha no envio." }, { status: result.status });
    return NextResponse.json({ success: true, messageId: payload.message_id, historySaved: true });
  } catch (error) { return apiError(error); }
}
