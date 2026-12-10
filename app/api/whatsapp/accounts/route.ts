import { NextRequest, NextResponse } from "next/server";
import { apiError, organizationAccess } from "@/app/lib/whatsapp-server";
export async function GET(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get("organization_id") ?? "";
    const { db } = await organizationAccess(request, id);
    const { data, error } = await db.from("whatsapp_accounts")
      .select("id,organization_id,business_account_id,phone_number_id,display_phone_number,verified_name,connection_status,last_health_check_at,last_error_code,last_error_at,created_at")
      .eq("organization_id", id).order("created_at", { ascending: false });
    if (error) throw error;
    return NextResponse.json({ accounts: data ?? [] });
  } catch (error) { return apiError(error); }
}
