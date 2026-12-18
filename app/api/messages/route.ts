import { consumeDistributedRateLimit } from "@/lib/security/rate-limit.mjs";
import { NextRequest, NextResponse } from "next/server";
import { apiError, organizationAccess } from "@/app/lib/whatsapp-server";

export async function GET(request: NextRequest) {
  try {
    const organizationId = request.nextUrl.searchParams.get("organization_id") ?? "";
    const { db, user } = await organizationAccess(request, organizationId);
    const rate = await consumeDistributedRateLimit(db, {
      subject: user.id, scope: "messages_read", limit: 120, windowSeconds: 60,
    });
    if (rate.status === "unavailable") return NextResponse.json({ error: "Proteção indisponível." }, { status: 503 });
    if (rate.status === "limited") return NextResponse.json({ error: "Aguarde antes de consultar novamente." },
      { status: 429, headers: { "retry-after": String(rate.retryAfterSeconds) } });
    const { data, error } = await db.from("whatsapp_messages")
      .select("*").eq("organization_id", organizationId)
      .order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    return NextResponse.json({ messages: data ?? [] });
  } catch (error) {
    return apiError(error);
  }
}
