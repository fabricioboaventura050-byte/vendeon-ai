import { NextRequest, NextResponse } from "next/server";
import { ApiError, apiError, organizationAccess, requireString } from "@/app/lib/whatsapp-server";
export async function PUT(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({})) as Record<string, unknown>;
    const org = requireString(body.organization_id, "Empresa", 36);
    const phone = requireString(body.contact_phone, "Telefone", 20).replace(/\D/g, "");
    const source = requireString(body.source, "Origem do consentimento", 500);
    const { db, user } = await organizationAccess(request, org, ["owner","admin","agent"]);
    if (!/^\+?[1-9]\d{6,14}$/.test(phone)) throw new ApiError(400, "Telefone internacional inválido.");
    const granted = body.granted === true;
    const { data, error } = await db.from("whatsapp_consents").upsert({
      organization_id: org, contact_phone: phone, granted, source,
      granted_at: granted ? new Date().toISOString() : null,
      revoked_at: granted ? null : new Date().toISOString(),
      updated_by: user.id, updated_at: new Date().toISOString(),
    }, { onConflict: "organization_id,contact_phone" }).select("organization_id,contact_phone,granted,source,granted_at,revoked_at").single();
    if (error) throw error;
    return NextResponse.json({ consent: data });
  } catch (error) { return apiError(error); }
}
