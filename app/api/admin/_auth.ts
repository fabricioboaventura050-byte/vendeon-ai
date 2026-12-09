import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export type AdminContext = { db: SupabaseClient; userId: string };

export async function requirePlatformAdmin(request: Request): Promise<AdminContext | NextResponse> {
  const ids = (process.env.VENDEON_ADMIN_USER_IDS ?? "")
    .split(",").map((value) => value.trim()).filter(Boolean);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!ids.length || !url || !anonKey || !serviceKey) {
    return NextResponse.json({ error: "Painel administrativo indisponível: configure a lista de proprietários e as credenciais de servidor." }, { status: 503 });
  }
  if (!token) return NextResponse.json({ error: "Entre na sua conta para continuar." }, { status: 401 });

  const auth = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await auth.auth.getUser(token);
  if (error || !data.user) return NextResponse.json({ error: "Sessão inválida. Entre novamente." }, { status: 401 });
  if (!ids.includes(data.user.id)) return NextResponse.json({ error: "Acesso restrito ao proprietário da plataforma." }, { status: 403 });

  const db = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  return { db, userId: data.user.id };
}

export function isDenied(value: AdminContext | NextResponse): value is NextResponse {
  return value instanceof NextResponse;
}

export async function writeAudit(db: SupabaseClient, actorId: string, action: string, details: Record<string, unknown> = {}) {
  // Audit storage is added by the admin migration; the product operation remains usable if it is not installed yet.
  try {
    await db.from("admin_audit_logs").insert({ actor_id: actorId, action, details });
  } catch {
    // Keep an audit-table setup issue from changing the result of a completed admin operation.
  }
}
