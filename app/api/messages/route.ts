import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { verifyBearerSession } from "../../../lib/security/session.mjs";
import { consumeDistributedRateLimit } from "../../../lib/security/rate-limit.mjs";
import { recordMonitoringEvent } from "../../../lib/monitoring/telemetry.mjs";

export async function GET(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !anonKey || !serviceKey) {
    recordMonitoringEvent({ event: "request.rate_limit_unavailable", status: 503, code: "MESSAGES_CONFIG_MISSING" });
    return NextResponse.json(
      { error: "Serviço temporariamente indisponível." },
      { status: 503, headers: { "cache-control": "no-store" } }
    );
  }

  const authClient = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const session = await verifyBearerSession(request.headers.get("authorization"), authClient);
  if (!session.ok) {
    return NextResponse.json(
      { error: session.status === 401 ? "Sessão inválida." : "Autenticação temporariamente indisponível." },
      { status: session.status, headers: { "cache-control": "no-store" } }
    );
  }

  const limiterClient = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const rate = await consumeDistributedRateLimit(limiterClient, {
    subject: session.user.id,
    scope: "messages_read",
    limit: 120,
    windowSeconds: 60,
  });
  if (rate.status === "unavailable") {
    return NextResponse.json(
      { error: "Proteção de requisições indisponível; tente novamente." },
      { status: 503, headers: { "cache-control": "no-store" } }
    );
  }
  if (rate.status === "limited") {
    return NextResponse.json(
      { error: "Muitas solicitações. Aguarde antes de tentar novamente." },
      { status: 429, headers: { "cache-control": "no-store", "retry-after": String(rate.retryAfterSeconds) } }
    );
  }

  const supabase = createClient(url, anonKey, {
    global: {
      headers: { Authorization: `Bearer ${session.token}` },
    },
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data, error } = await supabase
    .from("whatsapp_messages")
    .select("id,message_id,phone_number,contact_name,message_text,direction,status,created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    recordMonitoringEvent({ event: "system.failure", status: 500, code: "MESSAGES_READ_FAILED" });
    return NextResponse.json(
      { error: "Não foi possível buscar mensagens." },
      { status: 500, headers: { "cache-control": "no-store" } }
    );
  }

  return NextResponse.json({ messages: data ?? [] }, { headers: { "cache-control": "no-store" } });
}

