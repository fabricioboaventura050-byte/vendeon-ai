import { NextRequest, NextResponse } from "next/server";
import { ApiError, apiError, organizationAccess, record } from "@/app/lib/whatsapp-server";
const validClock = (v: unknown) => typeof v === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export async function GET(request: NextRequest) {
  try {
    const organizationId = request.nextUrl.searchParams.get("organization_id") ?? "";
    const { db } = await organizationAccess(request, organizationId);
    const { data, error } = await db.from("whatsapp_business_hours").select("*").eq("organization_id", organizationId).maybeSingle();
    if (error) throw error;
    return NextResponse.json({ hours: data });
  } catch (error) { return apiError(error); }
}
export async function PUT(request: NextRequest) {
  try {
    const body = record(await request.json().catch(() => null));
    const organizationId = typeof body.organization_id === "string" ? body.organization_id : "";
    const { db } = await organizationAccess(request, organizationId, ["owner","admin"]);
    const timezone = typeof body.timezone === "string" ? body.timezone : "";
    try { new Intl.DateTimeFormat("en", { timeZone: timezone }); } catch { throw new ApiError(400, "Fuso horário inválido."); }
    const schedule = record(body.schedule);
    for (const day of Object.keys(schedule)) {
      if (!/^[0-6]$/.test(day) || !Array.isArray(schedule[day])) throw new ApiError(400, "Agenda inválida.");
      for (const interval of schedule[day] as unknown[]) {
        const i = record(interval);
        if (!validClock(i.open) || !validClock(i.close) || String(i.open) >= String(i.close)) throw new ApiError(400, "Intervalo de atendimento inválido.");
      }
    }
    const { data, error } = await db.from("whatsapp_business_hours").upsert({
      organization_id: organizationId, timezone, schedule,
      after_hours_message: typeof body.after_hours_message === "string" ? body.after_hours_message.slice(0, 1000) : null,
      updated_at: new Date().toISOString(),
    }, { onConflict: "organization_id" }).select("*").single();
    if (error) throw error;
    return NextResponse.json({ hours: data });
  } catch (error) { return apiError(error); }
}
