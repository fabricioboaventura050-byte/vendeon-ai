import { timingSafeEqual } from "node:crypto";
import { verifyMetaSignature } from "@/app/lib/whatsapp-meta.mjs";
import { NextRequest, NextResponse } from "next/server";
import { adminDb, ApiError, apiError, record } from "@/app/lib/whatsapp-server";
export const runtime = "nodejs";
const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const asString = (v: unknown) => typeof v === "string" ? v : null;
const mediaIdFor = (message: Record<string, unknown>, type: string) => {
  const detail = record(message[type]);
  return asString(detail.id);
};
export async function GET(request: NextRequest) {
  const expected = process.env.WHATSAPP_VERIFY_TOKEN;
  const params = request.nextUrl.searchParams;
  const supplied = params.get("hub.verify_token") ?? "";
  if (!expected) return new NextResponse("Servidor não configurado", { status: 503 });
  const a = Buffer.from(expected); const b = Buffer.from(supplied);
  if (params.get("hub.mode") === "subscribe" && a.length === b.length && timingSafeEqual(a, b))
    return new NextResponse(params.get("hub.challenge") ?? "", { status: 200 });
  return new NextResponse("Verificação inválida", { status: 403 });
}
export async function POST(request: NextRequest) {
  try {
    const secret = process.env.META_APP_SECRET;
    if (!secret) throw new ApiError(503, "Webhook ainda não configurado.");
    const body = await request.text();
    if (body.length > 1_000_000) throw new ApiError(413, "Evento muito grande.");
    const signature = request.headers.get("x-hub-signature-256") ?? "";
    if (!/^sha256=[a-fA-F0-9]{64}$/.test(signature)) throw new ApiError(401, "Assinatura ausente ou inválida.");
    if (!verifyMetaSignature(body, signature, secret)) throw new ApiError(401, "Assinatura inválida.");
    const payload: unknown = JSON.parse(body);
    if (!isRecord(payload) || payload.object !== "whatsapp_business_account") return NextResponse.json({ received: true });
    const db = adminDb();
    const entries = Array.isArray(payload.entry) ? payload.entry : [];
    for (const entry of entries) {
      if (!isRecord(entry) || !Array.isArray(entry.changes)) continue;
      for (const change of entry.changes) {
        if (!isRecord(change)) continue;
        if (change.field === "account_update") {
          const wabaId = asString(entry.id);
          if (!wabaId) continue;
          const event = record(change.value).event;
          if (event === "PARTNER_REMOVED" || event === "ACCOUNT_OFFBOARDED") {
            const removed = await db.from("whatsapp_accounts").update({ connection_status: "disconnected" })
              .eq("business_account_id", wabaId);
            if (removed.error) throw removed.error;
          }
          continue;
        }
        if (change.field === "history" || change.field === "smb_app_state_sync") {
          // Acknowledge the official coexistence topics without importing chat history or contacts.
          continue;
        }
        const isAppEcho = change.field === "smb_message_echoes";
        if (change.field !== "messages" && !isAppEcho) continue;
        const value = record(change.value); const phoneId = asString(record(value.metadata).phone_number_id);
        if (!phoneId || typeof entry.id !== "string") continue;
        const { data: account, error: lookupError } = await db.from("whatsapp_accounts").select("id,organization_id,phone_number_id")
          .eq("phone_number_id", phoneId).eq("business_account_id", entry.id).eq("connection_status", "connected").maybeSingle();
        if (lookupError) throw lookupError;
        if (!account) continue;
        const { data: companyControl, error: companyControlError } = await db.from("admin_company_controls")
          .select("status").eq("organization_id", account.organization_id).maybeSingle();
        if (companyControlError) throw new ApiError(503, "Controle de acesso da empresa indisponível.");
        const companyStatus = companyControl?.status ?? "active";
        if (companyStatus === "suspended") continue;
        const contacts = Array.isArray(value.contacts) ? value.contacts : [];
        const contactName = (phone: string) => {
          const c = contacts.find(v => isRecord(v) && v.wa_id === phone);
          return c && isRecord(c) && isRecord(c.profile) ? asString(c.profile.name) : null;
        };
        const incoming = isAppEcho
          ? (Array.isArray(value.message_echoes) ? value.message_echoes : [])
          : (Array.isArray(value.messages) ? value.messages : []);
        for (const raw of incoming) {
          if (!isRecord(raw)) continue;
          const id = asString(raw.id); const phone = asString(isAppEcho ? raw.to : raw.from);
          let type = asString(raw.type) ?? "unknown";
          if (!["text","image","audio","video","document","sticker","location"].includes(type)) type = "unknown";
          if (!id || !phone) continue;
          const at = typeof raw.timestamp === "string" && /^\d+$/.test(raw.timestamp)
            ? new Date(Number(raw.timestamp) * 1000).toISOString() : new Date().toISOString();
          const details = record(raw[type]);
          const text = type === "text" ? asString(record(raw.text).body) :
            (["image","video","document"].includes(type) ? asString(details.caption) : null) ?? `[${type} recebida]`;

          const { data: conversation, error: convError } = await db.from("whatsapp_conversations").upsert({
            organization_id: account.organization_id, account_id: account.id, contact_phone: phone,
            contact_name: contactName(phone), ...(isAppEcho ? {} : { last_inbound_at: at }), last_message_at: at, state: "open", updated_at: new Date().toISOString(),
          }, { onConflict: "account_id,contact_phone" }).select("id").single();
          if (convError || !conversation) throw new ApiError(503, "Não foi possível salvar a conversa.");
          const { error: msgError } = await db.from("whatsapp_messages").upsert({
            message_id: id, organization_id: account.organization_id, account_id: account.id,
            conversation_id: conversation.id, phone_number: phone, contact_name: contactName(phone),
            message_text: text, direction: isAppEcho ? "outgoing" : "incoming", message_type: type, media_id: mediaIdFor(raw, type),
            media_mime_type: asString(details.mime_type), media_filename: asString(details.filename),
            status: isAppEcho ? "sent" : "received", status_updated_at: at, created_at: at,
            metadata: type === "location" ? record(raw.location) : {},
          }, { onConflict: "message_id", ignoreDuplicates: true });
          if (msgError) throw new ApiError(503, "Não foi possível salvar a mensagem.");
        }
        const statuses = Array.isArray(value.statuses) ? value.statuses : [];
        for (const rawStatus of statuses) {
          if (!isRecord(rawStatus)) continue;
          const id = asString(rawStatus.id); const status = asString(rawStatus.status);
          if (!id || !["sent","delivered","read","failed"].includes(status ?? "")) continue;
          const { data: existing, error: statusError } = await db.from("whatsapp_messages").select("id,status")
            .eq("message_id", id).eq("organization_id", account.organization_id).eq("account_id", account.id).maybeSingle();
          if (statusError) throw statusError;
          if (!existing || existing.status === "read" || existing.status === "failed") continue;
          const errors = Array.isArray(rawStatus.errors) ? rawStatus.errors : [];
          const err = record(errors[0]); const errorData = record(err.error_data);
          const rank: Record<string, number> = { accepted: 0, sent: 1, delivered: 2, read: 3, failed: 3, received: 3 };
          if ((rank[status!] ?? 0) < (rank[String(existing.status)] ?? 0)) continue;
          const changed = await db.from("whatsapp_messages").update({
            status, status_updated_at: new Date().toISOString(),
            error_code: err.code === undefined ? null : String(err.code),
            error_detail: asString(errorData.details) ?? asString(err.title),
          }).eq("id", existing.id).eq("organization_id", account.organization_id).eq("status", existing.status).select("id").single();
          if (changed.error) throw changed.error;
          const pricing = record(rawStatus.pricing);
          if (pricing.category) await db.from("whatsapp_usage_events").upsert({
            organization_id: account.organization_id, account_id: account.id, message_id: id,
            category: asString(pricing.category), country_code: asString(record(rawStatus).recipient_id)?.slice(0, 2) ?? null,
          }, { onConflict: "organization_id,message_id", ignoreDuplicates: true });
        }
      }
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    if (error instanceof SyntaxError) return new NextResponse("JSON inválido", { status: 400 });
    return apiError(error);
  }
}
