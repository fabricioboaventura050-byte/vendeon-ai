
import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";

export const runtime = "nodejs";

type JsonRecord = Record<string, unknown>;
const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN;

  if (!verifyToken) {
    return new NextResponse("Servidor não configurado", {
      status: 503,
    });
  }

  if (
    params.get("hub.mode") === "subscribe" &&
    params.get("hub.verify_token") === verifyToken
  ) {
    return new NextResponse(params.get("hub.challenge") ?? "", {
      status: 200,
    });
  }

  return new NextResponse("Verificação inválida", {
    status: 403,
  });
}

export async function POST(request: NextRequest) {
  const appSecret = process.env.META_APP_SECRET;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!appSecret || !supabaseUrl || !serviceKey) {
    return new NextResponse("Servidor não configurado", {
      status: 503,
    });
  }

  const body = await request.text();
  const signature = request.headers.get("x-hub-signature-256");
  if (!signature?.startsWith("sha256=")) {
    return new NextResponse("Assinatura ausente", {
      status: 401,
    });
  }

  const receivedHex = signature.slice(7);

  if (!/^[a-fA-F0-9]{64}$/.test(receivedHex)) {
    return new NextResponse("Assinatura inválida", {
      status: 401,
    });
  }

  const expected = createHmac("sha256", appSecret)
    .update(body, "utf8")
    .digest();

  const received = Buffer.from(receivedHex, "hex");
  if (!timingSafeEqual(expected, received)) {
    return new NextResponse("Assinatura inválida", {
      status: 401,
    });
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return new NextResponse("JSON inválido", { status: 400 });
  }

  if (!isRecord(parsed)) return new NextResponse("Payload inválido", { status: 400 });
  const payload = parsed;
  if (payload.object !== "whatsapp_business_account") {
    return NextResponse.json({ received: true });
  }

  const entries = Array.isArray(payload.entry) ? payload.entry : [];
  const incomingPhoneIds = new Set<string>();
  for (const rawEntry of entries) {
    if (!isRecord(rawEntry)) continue;
    const changes = Array.isArray(rawEntry.changes) ? rawEntry.changes : [];
    for (const rawChange of changes) {
      if (!isRecord(rawChange) || rawChange.field !== "messages") continue;
      const value = isRecord(rawChange.value) ? rawChange.value : {};
      const metadata = isRecord(value.metadata) ? value.metadata : {};
      if (typeof metadata.phone_number_id === "string") incomingPhoneIds.add(metadata.phone_number_id);
    }
  }
  if (incomingPhoneIds.size === 0) return NextResponse.json({ received: true });

  const phoneId = Array.from(incomingPhoneIds)[0];
  if (incomingPhoneIds.size > 1) return new NextResponse("Múltiplas contas no mesmo evento não são aceitas", { status: 400 });
  const lookupUrl = supabaseUrl + "/rest/v1/organizations?whatsapp_phone_number_id=eq." +
    encodeURIComponent(phoneId) + "&select=id&limit=1";
  const organizationLookup = await fetch(
    lookupUrl,
    { headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey }, cache: "no-store" }
  );
  if (!organizationLookup.ok) return new NextResponse("Não foi possível identificar a empresa", { status: 500 });
  const organizationRows: unknown = await organizationLookup.json();
  const organizationId = Array.isArray(organizationRows) && isRecord(organizationRows[0]) ? organizationRows[0].id : null;
  if (typeof organizationId !== "string") return NextResponse.json({ received: true });

  // The legacy webhook must honor the reversible owner suspension control too.
  // Fail closed if the control table is unavailable; no message is persisted.
  const controlLookup = await fetch(
    supabaseUrl + "/rest/v1/admin_company_controls?organization_id=eq." + encodeURIComponent(organizationId) + "&select=status&limit=1",
    { headers: { apikey: serviceKey, Authorization: "Bearer " + serviceKey }, cache: "no-store" }
  );
  if (!controlLookup.ok) return new NextResponse("Controle administrativo indisponível", { status: 503 });
  const controls: unknown = await controlLookup.json();
  const companyStatus = Array.isArray(controls) && isRecord(controls[0]) ? controls[0].status : "active";
  if (companyStatus === "suspended") return NextResponse.json({ received: true, stored: false });

  const messages: {
    message_id: string;
    phone_number: string;
    contact_name: string | null;
    message_text: string | null;
    direction: "incoming";
    organization_id: string;
  }[] = [];

  for (const rawEntry of entries) {
    if (!isRecord(rawEntry)) continue;
    const changes = Array.isArray(rawEntry.changes) ? rawEntry.changes : [];
    for (const rawChange of changes) {
      if (!isRecord(rawChange) || rawChange.field !== "messages") continue;
      const value = isRecord(rawChange.value) ? rawChange.value : {};
      const metadata = isRecord(value.metadata) ? value.metadata : {};
      if (metadata.phone_number_id !== phoneId) continue;
      const contacts = Array.isArray(value.contacts) ? value.contacts : [];
      const incomingMessages = Array.isArray(value.messages) ? value.messages : [];

      for (const rawMessage of incomingMessages) {
        if (!isRecord(rawMessage) || typeof rawMessage.id !== "string" || !rawMessage.id ||
          typeof rawMessage.from !== "string" || !rawMessage.from) continue;
        const contact = contacts.find(item => isRecord(item) && item.wa_id === rawMessage.from);
        const profile = isRecord(contact) && isRecord(contact.profile) ? contact.profile : null;
        const textObject = isRecord(rawMessage.text) ? rawMessage.text : null;
        const messageType = typeof rawMessage.type === "string" ? rawMessage.type : "unknown";
        const messageText = messageType === "text"
          ? (typeof textObject?.body === "string" ? textObject.body : null)
          : "[" + messageType + "]";

        messages.push({
          message_id: rawMessage.id,
          phone_number: rawMessage.from,
          contact_name: typeof profile?.name === "string" ? profile.name : null,
          message_text: messageText,
          direction: "incoming",
          organization_id: organizationId,
        });
      }
    }
  }

  if (messages.length === 0) return NextResponse.json({ received: true });

  const response = await fetch(
    supabaseUrl + "/rest/v1/whatsapp_messages?on_conflict=message_id",
    {
      method: "POST",
      headers: {
        apikey: serviceKey,
        Authorization: "Bearer " + serviceKey,
        "Content-Type": "application/json",
        Prefer: "resolution=ignore-duplicates",
      },
      body: JSON.stringify(messages),
    }
  );

  if (!response.ok) {
    console.error("Erro ao salvar mensagens:", response.status);
    return new NextResponse("Erro ao armazenar mensagens", { status: 500 });
  }

  return NextResponse.json({ received: true });

}


