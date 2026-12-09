import { NextRequest, NextResponse } from "next/server";
import { ApiError, apiError, decryptToken, graphRequest, organizationAccess, record, requireString, serviceWindowOpen } from "@/app/lib/whatsapp-server";
import { buildMessagePayload } from "@/app/lib/whatsapp-meta.mjs";

export const runtime = "nodejs";
const validPhone = (s: string) => /^\+?[1-9]\d{6,14}$/.test(s);
export async function GET(request: NextRequest) {
  try {
    const org = request.nextUrl.searchParams.get("organization_id") ?? "";
    const conversationId = request.nextUrl.searchParams.get("conversation_id") ?? "";
    const { db } = await organizationAccess(request, org);
    const q = db.from("whatsapp_messages").select("*").eq("organization_id", org)
      .order("created_at", { ascending: true }).limit(500);
    const { data, error } = conversationId ? await q.eq("conversation_id", conversationId) : await q;
    if (error) throw error;
    return NextResponse.json({ messages: data ?? [] });
  } catch (error) { return apiError(error); }
}

export async function POST(request: NextRequest) {
  try {
    const body = record(await request.json().catch(() => null));
    const org = requireString(body.organization_id, "Empresa", 36);
    const idem = requireString(body.idempotency_key, "Chave de idempotência", 80);
    if (!/^[A-Za-z0-9_-]{12,80}$/.test(idem)) throw new ApiError(400, "Chave de idempotência inválida.");
    const { db, user } = await organizationAccess(request, org, ["owner", "admin", "agent"]);
    const accountId = requireString(body.account_id, "Número conectado", 36);
    const phone = requireString(body.to, "Destinatário", 20).replace(/\D/g, "");
    if (!validPhone(phone)) throw new ApiError(400, "Use o telefone no formato internacional.");
    const { data: account } = await db.from("whatsapp_accounts").select("id,phone_number_id,connection_status")
      .eq("id", accountId).eq("organization_id", org).maybeSingle();
    if (!account) throw new ApiError(404, "Número conectado não encontrado.");\n    if (account.connection_status !== "connected") throw new ApiError(409, "Conclua o registro do número antes de enviar mensagens.");
    if (process.env.WHATSAPP_SEND_ENABLED !== "true") throw new ApiError(403, "Envio real desativado até a autorização de destinatário de teste.");
    const allowedRecipients = (process.env.WHATSAPP_TEST_RECIPIENTS ?? "").split(",").map(v => v.replace(/\D/g, "")).filter(Boolean);
    if (!allowedRecipients.includes(phone)) throw new ApiError(403, "Destinatário não consta na lista autorizada de testes.");
    const { data: secret } = await db.from("whatsapp_secrets").select("encrypted_access_token").eq("account_id", account.id).maybeSingle();
    if (!secret) throw new ApiError(503, "Credencial da Meta não encontrada.");
    const { data: existing } = await db.from("whatsapp_messages").select("id,message_id,status")
      .eq("organization_id", org).eq("idempotency_key", idem).maybeSingle();
    if (existing) return NextResponse.json({ message_id: existing.message_id, status: existing.status, duplicate: true }, { status: 200 });

    let conversation: Record<string, unknown> | null = null;
    if (typeof body.conversation_id === "string" && body.conversation_id) {
      const result = await db.from("whatsapp_conversations").select("*").eq("id", body.conversation_id)
        .eq("organization_id", org).eq("account_id", account.id).eq("contact_phone", phone).maybeSingle();
      conversation = result.data as Record<string, unknown> | null;
      if (!conversation) throw new ApiError(404, "Conversa não encontrada para este número e empresa.");
    } else {
      const result = await db.from("whatsapp_conversations").upsert({
        organization_id: org, account_id: account.id, contact_phone: phone, state: "open", handling_mode: "human",
        updated_at: new Date().toISOString(),
      }, { onConflict: "account_id,contact_phone" }).select("*").single();
      if (result.error) throw result.error;
      conversation = result.data as Record<string, unknown>;
    }
    const type = body.type === "text" || body.type === "image" || body.type === "audio" ||
      body.type === "video" || body.type === "document" || body.type === "template" ? body.type : "";
    if (!type) throw new ApiError(400, "Tipo de mensagem inválido.");
    const isTemplate = type === "template";
    const withinWindow = serviceWindowOpen(typeof conversation.last_inbound_at === "string" ? conversation.last_inbound_at : null);
    if (!isTemplate && !withinWindow) throw new ApiError(403, "Fora da janela de 24 horas: use um modelo aprovado pela Meta.");
    if (isTemplate) {
      const { data: consent } = await db.from("whatsapp_consents").select("granted")
        .eq("organization_id", org).eq("contact_phone", phone).maybeSingle();
      if (!consent?.granted) throw new ApiError(403, "É necessário consentimento registrado para mensagem proativa por modelo.");
    }
    const { data: hours } = await db.from("whatsapp_business_hours").select("timezone,schedule")
      .eq("organization_id", org).maybeSingle();
    if (process.env.WHATSAPP_SEND_ENABLED !== "true") throw new ApiError(403, "Envio real desativado até a autorização de destinatário de teste.");
    const token = decryptToken(secret.encrypted_access_token, account.id);
    let content: Record<string, unknown> = { messaging_product: "whatsapp", recipient_type: "individual", to: phone, type };
    let messageText: string | null = null;
    let mediaId: string | null = null;
    if (type === "text") {
      const text = record(body.text);
      messageText = requireString(text.body, "Texto", 4000);
      content = buildMessagePayload({ to: phone, type, text: messageText });
    } else if (["image","audio","video","document"].includes(type)) {
      const media = record(body.media);
      mediaId = requireString(media.id, "ID de mídia", 300);
      if (type === "image" || type === "video" || type === "document") {
        content[type] = { id: mediaId, ...(typeof media.caption === "string" ? { caption: media.caption.slice(0, 1024) } : {}),
          ...(typeof media.filename === "string" && type === "document" ? { filename: media.filename.slice(0, 240) } : {}) };
      } else content.audio = { id: mediaId };
    } else {
      const template = record(body.template);
      const name = requireString(template.name, "Modelo", 512);
      const language = requireString(template.language, "Idioma", 20);
      const { data: approved } = await db.from("whatsapp_templates").select("id")
        .eq("organization_id", org).eq("account_id", account.id).eq("name", name).eq("language", language).eq("status", "APPROVED").maybeSingle();
      if (!approved) throw new ApiError(403, "O modelo não está sincronizado como aprovado pela Meta.");
      content = buildMessagePayload({ to: phone, type, template: { name, language: { code: language }, ...(Array.isArray(template.components) ? { components: template.components } : {}) } });
    }

    const pendingId = `pending:${org}:${idem}`;
    const { data: pending, error: insertError } = await db.from("whatsapp_messages").insert({
      message_id: pendingId, organization_id: org, account_id: account.id, conversation_id: conversation.id,
      phone_number: phone, contact_name: conversation.contact_name ?? null, message_text: messageText,
      direction: "outgoing", message_type: type, media_id: mediaId, status: "accepted", idempotency_key: idem,
      metadata: { requested_by: user.id, business_timezone: hours?.timezone ?? null },
    }).select("id").single();
    if (insertError || !pending) {
      const { data: race } = await db.from("whatsapp_messages").select("message_id,status").eq("organization_id", org).eq("idempotency_key", idem).maybeSingle();
      if (race) return NextResponse.json({ message_id: race.message_id, status: race.status, duplicate: true });
      throw new ApiError(503, "Não foi possível registrar a solicitação.");
    }
    try {
      const sent = record(await graphRequest(`${account.phone_number_id}/messages`, token, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(content),
      }));
      const messages = Array.isArray(sent.messages) ? sent.messages : [];
      const metaMessageId = record(messages[0]).id;
      if (typeof metaMessageId !== "string") throw new ApiError(502, "A Meta não confirmou a mensagem.");
      await db.from("whatsapp_messages").update({ message_id: metaMessageId, status: "sent", status_updated_at: new Date().toISOString() })
        .eq("id", pending.id).eq("organization_id", org);
      await db.from("whatsapp_conversations").update({ last_message_at: new Date().toISOString(), updated_at: new Date().toISOString() })
        .eq("id", conversation.id).eq("organization_id", org);
      return NextResponse.json({ message_id: metaMessageId, status: "sent" }, { status: 202 });
    } catch (error) {
      await db.from("whatsapp_messages").update({ status: "failed", status_updated_at: new Date().toISOString(),
        error_detail: error instanceof Error ? error.message.slice(0, 500) : "Falha na Meta" }).eq("id", pending.id).eq("organization_id", org);
      throw error;
    }
  } catch (error) { return apiError(error); }
}
