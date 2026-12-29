/** Returns the value, or undefined when it is empty or still the sample text from .env.example. */
function filled(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  if (!trimmed || /YOUR-PROJECT-ID|_xxx$/.test(trimmed)) return undefined;
  return trimmed;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    filled(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
    filled(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  );
}

export function getSupabaseEnv(): { url: string; publishableKey: string } {
  const url = filled(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const publishableKey = filled(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
  if (!url || !publishableKey) {
    throw new Error(
      "Supabase is not configured. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local (see README).",
    );
  }
  return { url, publishableKey };
}

/** The full-access database key. Server only. */
export function getSecretKey(): string | undefined {
  return filled(process.env.SUPABASE_SECRET_KEY);
}

export function getAdminEmails(): string[] {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

export function getSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return "http://localhost:3000";
}
