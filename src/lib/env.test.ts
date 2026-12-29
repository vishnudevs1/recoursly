import { afterEach, describe, expect, it, vi } from "vitest";
import { getSecretKey, isSupabaseConfigured } from "./env";

afterEach(() => vi.unstubAllEnvs());

describe("isSupabaseConfigured", () => {
  it("is false when the keys are missing", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "");
    expect(isSupabaseConfigured()).toBe(false);
  });

  it("is false while .env.local still holds the sample values from .env.example", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://YOUR-PROJECT-ID.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_xxx");
    expect(isSupabaseConfigured()).toBe(false);
  });

  it("is true once real values are filled in", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://abcd1234.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_realvalue");
    expect(isSupabaseConfigured()).toBe(true);
  });
});

describe("getSecretKey", () => {
  it("ignores the sample value and trims stray spaces", () => {
    vi.stubEnv("SUPABASE_SECRET_KEY", "sb_secret_xxx");
    expect(getSecretKey()).toBeUndefined();
    vi.stubEnv("SUPABASE_SECRET_KEY", "  sb_secret_realvalue ");
    expect(getSecretKey()).toBe("sb_secret_realvalue");
  });
});
