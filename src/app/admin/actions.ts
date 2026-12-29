"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/hooks/use-server-form";
import { isAdminEmail, requireAdmin } from "@/lib/auth";
import { SCORECARD_TAG } from "@/lib/data/scorecard";
import { getAdminEmails, getSecretKey, isSupabaseConfigured } from "@/lib/env";
import { isLlmConfigured } from "@/lib/llm";
import { checkRateLimit, getClientFingerprint } from "@/lib/rate-limit";
import { RESEARCH_POLICIES, type ResearchedPolicy } from "@/lib/data/research-policies";
import { generatePolicySummary } from "@/lib/summary";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSessionClient } from "@/lib/supabase/server";
import { COVERAGE_LEVELS, INSTITUTION_TYPES, type CoverageLevel, type SubmissionStatus } from "@/lib/types";

// ---------------------------------------------------------------------------
// Sign in / sign out
// ---------------------------------------------------------------------------

export async function signIn(formData: FormData): Promise<FormState> {
  const missing = [
    !isSupabaseConfigured() && "NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    !getSecretKey() && "SUPABASE_SECRET_KEY",
    getAdminEmails().length === 0 && "ADMIN_EMAILS",
  ].filter(Boolean);
  if (missing.length) {
    return {
      status: "error",
      message: `Admin isn't set up yet. Missing environment variables: ${missing.join(", ")}. See the README.`,
    };
  }

  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) {
    return { status: "error", message: "Enter your email and password." };
  }

  const fingerprint = await getClientFingerprint();
  const attempts = await checkRateLimit(`login:${fingerprint}`, { limit: 10, windowSeconds: 600 });
  if (attempts === "limited") {
    return { status: "error", message: "Too many attempts. Please wait a few minutes." };
  }
  if (attempts === "unavailable") {
    return {
      status: "error",
      message:
        "Couldn't reach your database. Check that SUPABASE_SECRET_KEY is correct and that you created the tables (README, step 3).",
    };
  }

  const supabase = await createSessionClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    return { status: "error", message: "Wrong email or password." };
  }
  if (!isAdminEmail(data.user.email)) {
    await supabase.auth.signOut();
    return {
      status: "error",
      message: "That account isn't an admin. Add its email to ADMIN_EMAILS and restart the app.",
    };
  }

  redirect("/admin");
}

export async function signOut(): Promise<void> {
  if (isSupabaseConfigured()) {
    const supabase = await createSessionClient();
    await supabase.auth.signOut();
  }
  redirect("/admin/login");
}

// ---------------------------------------------------------------------------
// Policy editor
// ---------------------------------------------------------------------------

const coverage = z.enum(COVERAGE_LEVELS);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Keep this under ${max} characters.`)
    .transform((value) => value || null);

const optionalUrl = z
  .string()
  .trim()
  .max(500, "That link is too long.")
  .refine((value) => value === "" || /^https?:\/\/\S+\.\S+/i.test(value), {
    message: "Enter a full link starting with https://",
  })
  .transform((value) => value || null);

const policySchema = z
  .object({
    institution_id: z.uuid(),
    name: z
      .string()
      .trim()
      .min(1, "Name is required.")
      .max(120, "Keep the name under 120 characters."),
    type: z.enum(INSTITUTION_TYPES),
    country: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{2}$/, "Use a 2-letter country code, like US, GB or IN."),
    website: optionalUrl,
    logo_url: optionalUrl,
    covers_agent_errors: coverage,
    covers_unauthorized_agent: coverage,
    covers_merchant_disputes_for_agent_buys: coverage,
    dispute_window_days: z
      .string()
      .trim()
      .refine((value) => value === "" || (/^\d{1,4}$/.test(value) && Number(value) <= 3650), {
        message:
          "Enter a whole number of days (0 to 3650), or leave it blank if the terms don't say.",
      })
      .transform((value) => (value === "" ? null : Number(value))),
    requires_agent_registration: z
      .enum(["unknown", "yes", "no"])
      .transform((value) => (value === "unknown" ? null : value === "yes")),
    key_quotes: z
      .array(z.string().trim().max(2000, "Keep each quote under 2,000 characters."))
      .transform((quotes) => quotes.filter(Boolean)),
    source_url: optionalUrl,
    source_title: optionalText(200),
    notes: optionalText(1000),
    verified: z.boolean(),
    last_verified_at: z
      .string()
      .trim()
      .refine((value) => value === "" || !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), {
        message: "Pick a valid date.",
      })
      .transform((value) => (value ? `${value}T00:00:00Z` : null)),
  })
  .superRefine((value, ctx) => {
    if (value.last_verified_at && Date.parse(value.last_verified_at) > Date.now() + 86_400_000) {
      ctx.addIssue({
        code: "custom",
        path: ["last_verified_at"],
        message: "The verified date can't be in the future.",
      });
    }
    if (!value.verified) return;
    // Nothing goes public without a source link, a title, a date and at least one quote.
    if (!value.source_url) {
      ctx.addIssue({
        code: "custom",
        path: ["source_url"],
        message: "Add the source link before marking as verified.",
      });
    }
    if (!value.source_title) {
      ctx.addIssue({
        code: "custom",
        path: ["source_title"],
        message: "Add the document's title before marking as verified.",
      });
    }
    if (value.key_quotes.length === 0) {
      ctx.addIssue({
        code: "custom",
        path: ["key_quotes"],
        message: "Add at least one quote from the terms before marking as verified.",
      });
    }
    if (!value.last_verified_at) {
      ctx.addIssue({
        code: "custom",
        path: ["last_verified_at"],
        message: "Pick the date you checked the terms.",
      });
    }
  });

type SummaryInput = { institutionName: string; sourceTitle: string | null; quotes: string[] };

/** Generates the AI summary and stores it. Returns a short note for the admin. */
async function generateAndStoreSummary(
  institutionId: string,
  input: SummaryInput,
): Promise<{ ok: boolean; note: string }> {
  if (!isLlmConfigured()) {
    return {
      ok: false,
      note: "No AI summary yet: add LLM_API_KEY to your environment, then press Regenerate summary.",
    };
  }
  const quota = await checkRateLimit("llm:summary", { limit: 30, windowSeconds: 3600 });
  if (quota !== "ok") {
    return {
      ok: false,
      note:
        quota === "limited"
          ? "AI summary skipped: the hourly limit of 30 summaries was reached. Try again later."
          : "AI summary skipped: the usage limit could not be checked. Try again in a moment.",
    };
  }
  try {
    const summary = await generatePolicySummary(input);
    const { error } = await createAdminClient()
      .from("policies")
      .update({ summary, summary_generated_at: new Date().toISOString() })
      .eq("institution_id", institutionId);
    if (error) throw new Error(error.message);
    return { ok: true, note: "AI summary updated." };
  } catch (error) {
    const reason = error instanceof Error ? error.message : "unknown error";
    console.error(`Summary generation failed: ${reason}`);
    return { ok: false, note: `The AI summary could not be generated (${reason}).` };
  }
}

export async function savePolicy(formData: FormData): Promise<FormState> {
  await requireAdmin();

  const text = (name: string) => String(formData.get(name) ?? "");
  const parsed = policySchema.safeParse({
    institution_id: text("institution_id"),
    name: text("name"),
    type: text("type"),
    country: text("country"),
    website: text("website"),
    logo_url: text("logo_url"),
    covers_agent_errors: text("covers_agent_errors"),
    covers_unauthorized_agent: text("covers_unauthorized_agent"),
    covers_merchant_disputes_for_agent_buys: text("covers_merchant_disputes_for_agent_buys"),
    dispute_window_days: text("dispute_window_days"),
    requires_agent_registration: text("requires_agent_registration"),
    key_quotes: formData.getAll("key_quotes").map(String),
    source_url: text("source_url"),
    source_title: text("source_title"),
    notes: text("notes"),
    verified: formData.get("verified") === "on",
    last_verified_at: text("last_verified_at"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Not saved. Please fix the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  const { institution_id, name, type, country, website, logo_url, ...policy } = parsed.data;
  const supabase = createAdminClient();

  const { data: before } = await supabase
    .from("policies")
    .select("key_quotes, source_title, summary, institution:institutions (name)")
    .eq("institution_id", institution_id)
    .maybeSingle();

  const { error: institutionError, count } = await supabase
    .from("institutions")
    .update({ name, type, country, website, logo_url }, { count: "exact" })
    .eq("id", institution_id);
  if (institutionError || count === 0) {
    return {
      status: "error",
      message: `Could not save the institution: ${institutionError?.message ?? "it no longer exists"}.`,
    };
  }

  // The summary is built from the name, source title and quotes. If any of them
  // changed (or the policy is no longer verified) the old summary must go.
  const summaryInputsChanged =
    !before ||
    before.institution?.name !== name ||
    before.source_title !== policy.source_title ||
    JSON.stringify(before.key_quotes) !== JSON.stringify(policy.key_quotes);
  const dropSummary = !policy.verified || summaryInputsChanged;

  const { error: policyError } = await supabase.from("policies").upsert(
    {
      institution_id,
      ...policy,
      ...(dropSummary ? { summary: null, summary_generated_at: null } : {}),
    },
    { onConflict: "institution_id" },
  );
  if (policyError) {
    return { status: "error", message: `Could not save the policy: ${policyError.message}.` };
  }

  let note = policy.verified
    ? "Saved and published as verified."
    : "Saved as a draft. It stays hidden from the public until you mark it verified.";
  if (policy.verified && (dropSummary || !before?.summary)) {
    const summary = await generateAndStoreSummary(institution_id, {
      institutionName: name,
      sourceTitle: policy.source_title,
      quotes: policy.key_quotes,
    });
    note += ` ${summary.note}`;
  }

  updateTag(SCORECARD_TAG);
  return { status: "success", message: note };
}

export async function regenerateSummary(institutionId: string): Promise<FormState> {
  await requireAdmin();
  if (!z.uuid().safeParse(institutionId).success) {
    return { status: "error", message: "Unknown institution." };
  }

  const { data: policy } = await createAdminClient()
    .from("policies")
    .select("verified, key_quotes, source_title, institution:institutions (name)")
    .eq("institution_id", institutionId)
    .maybeSingle();

  if (!policy?.institution) return { status: "error", message: "Unknown institution." };
  if (!policy.verified || policy.key_quotes.length === 0) {
    return {
      status: "error",
      message:
        "Summaries are only written for verified policies with at least one quote. Save the policy as verified first.",
    };
  }

  const summary = await generateAndStoreSummary(institutionId, {
    institutionName: policy.institution.name,
    sourceTitle: policy.source_title,
    quotes: policy.key_quotes,
  });

  updateTag(SCORECARD_TAG);
  return { status: summary.ok ? "success" : "error", message: summary.note };
}

// ---------------------------------------------------------------------------
// Researched policies (all 20 at once)
// ---------------------------------------------------------------------------

export async function applyResearchedPolicies(): Promise<FormState> {
  await requireAdmin();
  const supabase = createAdminClient();

  const { data: institutions, error: institutionsError } = await supabase
    .from("institutions")
    .select("id, slug");
  if (institutionsError) {
    return { status: "error", message: `Could not load the institutions: ${institutionsError.message}` };
  }
  const idBySlug = new Map(institutions.map((item) => [item.slug, item.id]));
  const missing = RESEARCH_POLICIES.filter((policy) => !idBySlug.has(policy.slug));
  if (missing.length > 0) {
    return {
      status: "error",
      message: `These institutions are missing from your database: ${missing.map((p) => p.slug).join(", ")}. Run the seed step from the README first.`,
    };
  }

  const rows = RESEARCH_POLICIES.map((policy: ResearchedPolicy) => ({
    institution_id: idBySlug.get(policy.slug)!,
    covers_agent_errors: policy.coversAgentErrors as CoverageLevel,
    covers_unauthorized_agent: policy.coversUnauthorizedAgent as CoverageLevel,
    covers_merchant_disputes_for_agent_buys: policy.coversMerchantDisputes as CoverageLevel,
    dispute_window_days: policy.disputeWindowDays,
    requires_agent_registration: policy.requiresAgentRegistration,
    key_quotes: policy.keyQuotes,
    source_url: policy.sourceUrl,
    source_title: policy.sourceTitle,
    last_verified_at: `${policy.verifiedOn}T00:00:00Z`,
    verified: true,
    notes: policy.notes,
    summary: null,
    summary_generated_at: null,
  }));

  const { error } = await supabase.from("policies").upsert(rows, { onConflict: "institution_id" });
  if (error) {
    return { status: "error", message: `Could not load the researched policies: ${error.message}` };
  }

  updateTag(SCORECARD_TAG);
  return {
    status: "success",
    message: `Loaded ${rows.length} verified policies with their quotes and source links. The public pages now show grades.`,
  };
}

// ---------------------------------------------------------------------------
// Submissions (moderation queue)
// ---------------------------------------------------------------------------

export async function setSubmissionStatus(id: string, status: SubmissionStatus): Promise<void> {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return;

  const { error } = await createAdminClient()
    .from("submissions")
    .update({ status, reviewed_at: status === "pending" ? null : new Date().toISOString() })
    .eq("id", id);
  if (error) throw new Error(`Could not update the submission: ${error.message}`);

  refresh();
}
