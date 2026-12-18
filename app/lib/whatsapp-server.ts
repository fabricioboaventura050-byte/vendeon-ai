import { extractBearerToken } from "@/lib/security/session.mjs";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import type { NextRequest } from "next/server";
import { isWithinServiceWindow } from "./whatsapp-policy.mjs";
import { requestGraph, resolveGraphVersion } from "./whatsapp-meta.mjs";

export type Json = Record<string, unknown>;
const isRecord = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function adminDb(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new ApiError(503, "Serviço WhatsApp ainda não foi configurado.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function authenticate(request: NextRequest) {
  const token = extractBearerToken(request.headers.get("authorization"));
  if (!token) throw new ApiError(401, "Não autorizado.");
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) throw new ApiError(503, "Autenticação indisponível.");
  const authClient = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await authClient.auth.getUser(token);
  if (error || !data.user) throw new ApiError(401, "Sessão inválida.");
  return { user: data.user, db: adminDb() };
}

export async function organizationAccess(request: NextRequest, organizationId: string, roles?: string[]) {
  if (!/^[0-9a-f-]{36}$/i.test(organizationId)) throw new ApiError(400, "Empresa inválida.");
  const { user, db } = await authenticate(request);
  const { data, error } = await db.from("organization_members").select("role")
    .eq("organization_id", organizationId).eq("user_id", user.id).maybeSingle();
  if (error || !data || (roles && !roles.includes(data.role))) throw new ApiError(403, "Acesso negado.");
  const { data: control, error: controlError } = await db.from("admin_company_controls")
    .select("status").eq("organization_id", organizationId).maybeSingle();
  if (controlError) throw new ApiError(503, "Controle de acesso da empresa indisponível.");
  if (control?.status === "suspended") throw new ApiError(403, "Esta empresa está suspensa.");
  return { user, db, role: data.role as string };
}

export function apiError(error: unknown) {
  if (error instanceof ApiError) return Response.json({ error: error.message }, { status: error.status });
  console.error("WhatsApp API failure", error instanceof ApiError ? `status:${error.status}` : error instanceof Error ? error.name : "unknown");
  return Response.json({ error: "Não foi possível concluir a operação." }, { status: 500 });
}

function encryptionKey(): Buffer {
  const raw = process.env.WHATSAPP_TOKEN_ENCRYPTION_KEY;
  if (!raw) throw new ApiError(503, "Criptografia de tokens não configurada.");
  const key = Buffer.from(raw, "base64");
  if (key.length !== 32) throw new ApiError(503, "A chave de criptografia deve conter 32 bytes em Base64.");
  return key;
}
export function encryptToken(token: string, accountId: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  cipher.setAAD(Buffer.from(accountId));
  const ciphertext = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map(v => v.toString("base64url")).join(".");
}
export function decryptToken(value: string, accountId: string): string {
  const [ivText, tagText, ciphertextText] = value.split(".");
  if (!ivText || !tagText || !ciphertextText) throw new ApiError(503, "Credencial inválida.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivText, "base64url"));
  decipher.setAAD(Buffer.from(accountId));
  decipher.setAuthTag(Buffer.from(tagText, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertextText, "base64url")), decipher.final()]).toString("utf8");
}

export function graphVersion(): string {
  try { return resolveGraphVersion(process.env.META_GRAPH_API_VERSION ?? "v27.0"); }
  catch { throw new ApiError(503, "Versão da Graph API inválida."); }
}
export async function graphRequest(path: string, token: string, init: RequestInit = {}) {
  try { return await requestGraph(path, token, { version: graphVersion(), init }); }
  catch (error) {
    if (error instanceof ApiError) throw error;
    const status = typeof error === "object" && error !== null && "status" in error ? Number(error.status) : 502;
    throw new ApiError(status, error instanceof Error ? error.message : "Erro da Meta.");
  }
}
export function record(value: unknown): Json { return isRecord(value) ? value : {}; }
export const serviceWindowOpen = isWithinServiceWindow;
export function requireString(value: unknown, name: string, max = 4000) {
  if (typeof value !== "string" || !value.trim() || value.length > max) throw new ApiError(400, `${name} inválido.`);
  return value.trim();
}
