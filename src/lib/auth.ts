import "server-only";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { getAdminEmails, isSupabaseConfigured } from "@/lib/env";
import { createSessionClient } from "@/lib/supabase/server";

export type AdminUser = { id: string; email: string };

export function isAdminEmail(email: string | null | undefined): boolean {
  return Boolean(email) && getAdminEmails().includes(email!.toLowerCase());
}

/** Returns the signed-in admin, or null when nobody is signed in or they are not an admin. */
export async function getAdminUser(): Promise<AdminUser | null> {
  if (!isSupabaseConfigured()) return null;
  // Tells Next.js this check needs a live request, so it is never prerendered or prefetched.
  await io();
  const supabase = await createSessionClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.email || !isAdminEmail(data.user.email)) return null;
  return { id: data.user.id, email: data.user.email };
}

/** Use at the top of every admin page and admin action. Sends everyone else to the login page. */
export async function requireAdmin(): Promise<AdminUser> {
  const admin = await getAdminUser();
  if (!admin) redirect("/admin/login");
  return admin;
}
