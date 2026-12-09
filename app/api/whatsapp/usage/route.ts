import { NextRequest, NextResponse } from "next/server";
import { apiError, organizationAccess } from "@/app/lib/whatsapp-server";
export async function GET(request: NextRequest) {
  try {
    const org = request.nextUrl.searchParams.get("organization_id") ?? "";
    const { db } = await organizationAccess(request, org, ["owner","admin","analyst"]);
    const since = request.nextUrl.searchParams.get("since") ?? new Date(Date.now() - 30 * 86400_000).toISOString();
    const { data, error } = await db.from("whatsapp_usage_events")
      .select("category,country_code,quantity,cost_minor,currency,occurred_at")
      .eq("organization_id", org).gte("occurred_at", since).order("occurred_at", { ascending: false }).limit(5000);
    if (error) throw error;
    const rows = data ?? [];
    const totalCost = rows.some(r => r.cost_minor !== null);
    return NextResponse.json({ events: rows, summary: {
      event_count: rows.length,
      message_count: rows.reduce((n, r) => n + r.quantity, 0),
      recorded_cost_minor: totalCost ? rows.reduce((n, r) => n + (r.cost_minor ?? 0), 0) : null,
      currency: rows.find(r => r.currency)?.currency ?? null,
      cost_note: totalCost ? null : "A Meta informa categoria, mas esta aplicação ainda não recebe valores faturados. Consulte a fatura da Meta.",
    } });
  } catch (error) { return apiError(error); }
}
