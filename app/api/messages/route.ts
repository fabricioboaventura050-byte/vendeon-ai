import { NextRequest, NextResponse } from "next/server";
import { apiError, organizationAccess } from "@/app/lib/whatsapp-server";

export async function GET(request: NextRequest) {
  try {
    const organizationId = request.nextUrl.searchParams.get("organization_id") ?? "";
    const { db } = await organizationAccess(request, organizationId);
    const { data, error } = await db.from("whatsapp_messages")
      .select("*").eq("organization_id", organizationId)
      .order("created_at", { ascending: false }).limit(100);
    if (error) throw error;
    return NextResponse.json({ messages: data ?? [] });
  } catch (error) {
    return apiError(error);
  }
}
