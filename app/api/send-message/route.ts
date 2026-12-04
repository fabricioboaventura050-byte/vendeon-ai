import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    const token = authHeader?.match(/^Bearer (.+)$/i)?.[1];

    if (!token) {
      return NextResponse.json(
        { error: "Não autorizado" },
        { status: 401 }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const ownerId = process.env.VENDEON_OWNER_UID;
    const whatsappToken = process.env.WHATSAPP_ACCESS_TOKEN;
    const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !anonKey || !ownerId || !whatsappToken || !phoneId || !serviceKey) {
      return NextResponse.json(
        { error: "Configuração incompleta" },
        { status: 503 }
      );
    }

    const supabase = createClient(url, anonKey);
    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
      return NextResponse.json(
        { error: "Sessão inválida" },
        { status: 401 }
      );
    }

    if (data.user.id !== ownerId) {
      return NextResponse.json(
        { error: "Acesso não permitido" },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => null);
    const to = body?.to;
    const message = body?.text;

    if (
      typeof to !== "string" ||
      !/^\d{8,15}$/.test(to) ||
      typeof message !== "string" ||
      !message.trim() ||
      message.length > 4096
    ) {
      return NextResponse.json(
        { error: "Número ou mensagem inválida" },
        { status: 400 }
      );
    }

    let response: Response;
    try {
      response = await fetch(
      `https://graph.facebook.com/v22.0/${phoneId}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${whatsappToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to,
          type: "text",
          text: { body: message.trim() },
        }),
      }
    );

    } catch {
      return NextResponse.json({ success: false, deliveryUnknown: true, error: "Não foi possível confirmar o envio. Confira a conversa antes de reenviar." }, { status: 502 });
    }

    if (!response.ok) {
      if (response.status >= 500 || response.status === 408) {
        return NextResponse.json({ success: false, deliveryUnknown: true, error: "Resultado do envio incerto. Confira a conversa antes de reenviar." }, { status: 502 });
      }
  const metaError = await response.json().catch(() => ({}));

  console.error("Erro da API Meta:", {
    status: response.status,
    code: metaError?.error?.code,
    message: metaError?.error?.message,
  });

  return NextResponse.json(
    { error: "Falha no envio pelo WhatsApp" },
    { status: 502 }
  );
    }

    const result = await response.json().catch(() => null);

    const messageId = result?.messages?.[0]?.id;
    if (typeof messageId !== "string" || !messageId) {
      return NextResponse.json({ success: false, deliveryUnknown: true, error: "Meta não retornou identificador. Verifique antes de reenviar." }, { status: 502 });
    }

    // Meta has accepted the message; a history failure must not trigger a second send.
    let historySaved = false;
    try {
      const admin = createClient(url, serviceKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { error: historyError } = await admin.from("whatsapp_messages").upsert({
        message_id: messageId,
        phone_number: result.contacts?.[0]?.wa_id ?? to,
        message_text: message.trim(),
        direction: "outgoing",
      }, { onConflict: "message_id", ignoreDuplicates: true });
      historySaved = !historyError;
    } catch {
      historySaved = false;
    }
    return NextResponse.json({
      success: true,
      messageId,
      historySaved,
      warning: historySaved ? undefined : "Mensagem aceita pela Meta, mas histórico não salvo. Não reenvie automaticamente.",
    });
  } catch {
    return NextResponse.json(
      { error: "Erro interno no servidor" },
      { status: 500 }
    );
  }
}
