import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { logoFor } from "@/config/logos";
import { scorePolicy, type ScoreResult } from "@/lib/scoring";
import { createPublicClient } from "@/lib/supabase/public";
import type { InstitutionRow, PolicyRow } from "@/lib/types";

/** Cache label. Admin saves call updateTag(SCORECARD_TAG) so public pages refresh at once. */
export const SCORECARD_TAG = "scorecard";

export type PublicInstitution = Pick<
  InstitutionRow,
  "id" | "slug" | "name" | "type" | "country" | "logo_url" | "website"
>;

export type VerifiedPolicy = Pick<
  PolicyRow,
  | "covers_agent_errors"
  | "covers_unauthorized_agent"
  | "covers_merchant_disputes_for_agent_buys"
  | "dispute_window_days"
  | "requires_agent_registration"
  | "key_quotes"
  | "source_url"
  | "source_title"
  | "last_verified_at"
  | "notes"
  | "summary"
>;

export type ScorecardEntry = {
  institution: PublicInstitution;
  /** null means "not yet verified": nothing about the policy is shown publicly. */
  policy: VerifiedPolicy | null;
  score: ScoreResult | null;
};

/**
 * Every institution with its verified policy (if any) and score.
 * Cached for about a minute and refreshed instantly after an admin save.
 * Errors are never cached.
 */
export async function getScorecard(): Promise<ScorecardEntry[]> {
  "use cache";
  cacheTag(SCORECARD_TAG);

  const supabase = createPublicClient();
  const { data, error } = await supabase
    .from("institutions")
    .select(
      `id, slug, name, type, country, logo_url, website,
      policy:policies (
        covers_agent_errors, covers_unauthorized_agent, covers_merchant_disputes_for_agent_buys,
        dispute_window_days, requires_agent_registration, key_quotes,
        source_url, source_title, last_verified_at, notes, summary
      )`,
    )
    // Second safety net on top of the database rule: never return an unverified policy.
    .eq("policy.verified", true)
    .order("name");

  if (error) {
    const hint = /fetch failed/i.test(error.message)
      ? "Supabase could not be reached: check NEXT_PUBLIC_SUPABASE_URL and that your Supabase project is not paused."
      : "If this is a new project, create the tables first (README, step 3).";
    const message = `Recoursly could not read the "institutions" table (${error.message}). ${hint}`;
    console.error(message);
    throw new Error(message);
  }

  if (data.length === 0) {
    // An empty database means setup is still in progress: look again every few
    // seconds so the starter list shows up soon after it is loaded.
    cacheLife({ stale: 300, revalidate: 5, expire: 3600 });
    return [];
  }
  cacheLife("minutes");

  return data.map(({ policy, ...institution }) => ({
    institution: { ...institution, logo_url: logoFor(institution.slug, institution.logo_url) },
    policy,
    score: policy ? scorePolicy(policy) : null,
  }));
}

export async function getScorecardEntry(slug: string): Promise<ScorecardEntry | null> {
  const entries = await getScorecard();
  return entries.find((entry) => entry.institution.slug === slug) ?? null;
}
