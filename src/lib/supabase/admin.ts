import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { getSecretKey, getSupabaseEnv } from "@/lib/env";

/**
 * Full-access client that bypasses the database's security rules.
 * Server only. Always check the caller is allowed (see lib/auth.ts) before using it.
 */
export function createAdminClient() {
  const { url } = getSupabaseEnv();
  const secretKey = getSecretKey();
  if (!secretKey) {
    throw new Error("SUPABASE_SECRET_KEY is missing. Add it to .env.local (see README).");
  }
  return createClient<Database>(url, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
