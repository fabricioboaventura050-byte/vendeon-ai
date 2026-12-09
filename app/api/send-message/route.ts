import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { POST as sendWhatsAppMessage } from "@/app/api/whatsapp/messages/route";
import { ApiError, apiError, organizationAccess, record, requireString } from "@/app/lib/whatsapp-server";
import { parseExplicitOrganizationId } from "@/app/lib/whatsapp-organization.mjs";

export async function POST(request: NextRequest) {
  try {
    const body = record(await request.json().catch(() => null));
    const organizationId = parseExplicitOrganizationId(body.organization_id);
    if (!organizationId) throw new ApiError(400, "Selecione uma empresa válida para continuar.");

    const { db } = await organizationAccess(request, organizationId, ["owner", "admin", "agent"]);
    const to = requireString(body.to, "Destinatário", 30);
    const text = requireString(body.text, "Mensagem", 4000);

    // Keep the safety switch before any account lookup or outbound side effect.
    if (process.env.WHATSAPP_SEND_ENABLED !== "true") {
      throw new ApiError(403, "Envio real permanece desativado até a autorização de destinatário de teste.");
    }
    const phone = to.replace(/\D/g, "");
    if (!/^\+?[1-9]\d{6,14}$/.test(phone)) throw new ApiError(400, "Use o telefone no formato internacional.");
    const allowedRecipients = (process.env.WHATSAPP_TEST_RECIPIENTS ?? "").split(",").map((value) => value.replace(/\D/g, "")).filter(Boolean);
    if (!allowedRecipients.includes(phone)) throw new ApiError(403, "Destinatário não consta na lista autorizada de testes.");

    let query = db.from("whatsapp_accounts").select("id")
      .eq("organization_id", organizationId).eq("connection_status", "connected");
    if (body.account_id !== undefined) {
      if (typeof body.account_id !== "string" || !body.account_id.trim()) throw new ApiError(400, "Número conectado inválido.");
      query = query.eq("id", body.account_id.trim());
    }
    const { data: accounts, error } = await query.limit(2);
    if (error) throw error;
    if (!accounts?.length) throw new ApiError(503, "Não há número oficial conectado nesta empresa.");
    if (accounts.length > 1) throw new ApiError(409, "Selecione o número conectado da empresa ativa.");

    const forwarded = new NextRequest(request.url, {
      method: "POST",
      headers: { authorization: request.headers.get("authorization") ?? "", "content-type": "application/json" },
      body: JSON.stringify({
        organization_id: organizationId,
        account_id: accounts[0].id,
        to: phone,
        type: "text",
        text: { body: text },
        idempotency_key: typeof body.idempotency_key === "string" && /^[A-Za-z0-9_-]{12,80}$/.test(body.idempotency_key)
          ? body.idempotency_key : randomUUID().replace(/-/g, ""),
      }),
    });
    const result = await sendWhatsAppMessage(forwarded);
    const payload = record(await result.json().catch(() => null));
    if (!result.ok) return NextResponse.json({ success: false, error: payload.error ?? "Falha no envio." }, { status: result.status });
    return NextResponse.json({ success: true, messageId: payload.message_id, historySaved: true });
  } catch (error) {
    return apiError(error);
  }
}
