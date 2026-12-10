import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { writeAudit } from "./audit.mjs";
export { writeAudit };

export type AdminContext = { db: SupabaseClient; userId: string };
const denied = (message: string, status: number) => NextResponse.json(
  { error: message }, { status, headers: { "cache-control": "no-store" } },
);

export async function requirePlatformAdmin(request: Request): Promise<AdminContext | NextResponse> {
  const ids = (process.env.VENDEON_ADMIN_USER_IDS ?? "")
    .split(",").map((value) => value.trim()).filter(Boolean);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (!ids.length || !url || !anonKey || !serviceKey) {
    return denied("Painel administrativo indisponível: configure a lista de proprietários e as credenciais de servidor.", 503);
  }
  if (!token) return denied("Entre na sua conta para continuar.", 401);

  const auth = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error: authError } = await auth.auth.getUser(token);
  if (authError || !data.user) return denied("Sessão inválida. Entre novamente.", 401);
  if (!ids.includes(data.user.id)) return denied("Acesso restrito ao proprietário da plataforma.", 403);

  const db = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  return { db, userId: data.user.id };
}

export function isDenied(value: AdminContext | NextResponse): value is NextResponse {
  return value instanceof NextResponse;
}
