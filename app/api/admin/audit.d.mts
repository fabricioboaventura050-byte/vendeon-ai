import type { SupabaseClient } from "@supabase/supabase-js";
export function writeAudit(
  db: SupabaseClient,
  actorId: string,
  action: string,
  details?: Record<string, unknown>,
): Promise<void>;
