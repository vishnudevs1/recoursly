import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

type Limit = { limit: number; windowSeconds: number };

/** "unavailable" means the check itself failed (wrong secret key, or the tables don't exist yet). */
export type RateLimitResult = "ok" | "limited" | "unavailable";

/**
 * Basic rate limiting backed by the database, so it works across Vercel's
 * serverless instances. Only continue on "ok": if the check itself fails we
 * refuse, so a broken limiter can never drain an API key.
 */
export async function checkRateLimit(
  key: string,
  { limit, windowSeconds }: Limit,
): Promise<RateLimitResult> {
  const supabase = createAdminClient();
  const { data, error } = await supabase.rpc("check_rate_limit", {
    p_key: key,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });
  if (error) {
    console.error(`Rate limit check failed for "${key}": ${error.message}`);
    return "unavailable";
  }
  return data === true ? "ok" : "limited";
}

/** A short, anonymous fingerprint of the visitor's IP address (the raw IP is never stored). */
export async function getClientFingerprint(): Promise<string> {
  const headerList = await headers();
  const ip =
    headerList.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headerList.get("x-real-ip") ||
    "unknown";
  return createHash("sha256").update(ip).digest("hex").slice(0, 24);
}
