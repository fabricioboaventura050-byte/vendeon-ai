import { NextRequest, NextResponse } from "next/server";
import { apiError, decryptToken, graphRequest, organizationAccess } from "@/app/lib/whatsapp-server";
export async function GET(request: NextRequest) {
  try {
    const organizationId = request.nextUrl.searchParams.get("organization_id") ?? "";
    const { db } = await organizationAccess(request, organizationId);
    const { data: accounts, error } = await db.from("whatsapp_accounts")
      .select("id,phone_number_id,display_phone_number,connection_status,last_health_check_at,last_error_code")
      .eq("organization_id", organizationId);
    if (error) throw error;
    const results = [];
    for (const account of accounts ?? []) {
      let status = account.connection_status === "pending_setup" ? "pending_setup" : "connected";
      let errorCode: string | null = null;
      const { data: secret } = await db.from("whatsapp_secrets").select("encrypted_access_token").eq("account_id", account.id).maybeSingle();
      try {
        if (["pending_setup","disconnected"].includes(account.connection_status)) {
          results.push(account);
          continue;
        }
        if (!secret) throw new Error("missing_credential");
        const info = await graphRequest(`${account.phone_number_id}?fields=id,is_on_biz_app,platform_type`, decryptToken(secret.encrypted_access_token, account.id));
        if (info.id !== account.phone_number_id || info.is_on_biz_app !== true || info.platform_type !== "CLOUD_API") throw new Error("unconfirmed");
      } catch (error) { status = "error"; errorCode = "connection_check_failed"; }
      const updated = await db.from("whatsapp_accounts").update({ connection_status: status, last_health_check_at: new Date().toISOString(),
        last_error_code: errorCode, last_error_at: errorCode ? new Date().toISOString() : null }).eq("id", account.id).eq("organization_id", organizationId).eq("connection_status", account.connection_status).select("id").single();
      if (updated.error) throw updated.error;
      results.push({ ...account, connection_status: status, last_health_check_at: new Date().toISOString(), last_error_code: errorCode });
    }
    return NextResponse.json({ accounts: results });
  } catch (error) { return apiError(error); }
}
