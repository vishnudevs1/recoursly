import "server-only";
import { cookies } from "next/headers";
import { getAdminUser } from "@/lib/auth";
import { createSessionClient } from "@/lib/supabase/server";

/**
 * A dispute pack contains personal details, so only the browser that created
 * it (remembered in a private cookie) or an admin can open it. The random id
 * in the address is not enough on its own.
 */
const COOKIE_NAME = "recoursly_packs";
const MAX_IDS = 30;

function parse(value: string | undefined): string[] {
  return (value ?? "").split(",").filter((id) => id.length > 0);
}

export async function rememberPack(id: string): Promise<void> {
  const store = await cookies();
  const ids = parse(store.get(COOKIE_NAME)?.value);
  const next = [id, ...ids.filter((item) => item !== id)].slice(0, MAX_IDS);
  store.set(COOKIE_NAME, next.join(","), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function hasPackAccess(id: string, ownerId: string | null): Promise<boolean> {
  const store = await cookies();
  if (parse(store.get(COOKIE_NAME)?.value).includes(id)) return true;
  if (ownerId) {
    const supabase = await createSessionClient();
    const { data } = await supabase.auth.getUser();
    if (data.user?.id === ownerId) return true;
  }
  const admin = await getAdminUser();
  return Boolean(admin);
}
