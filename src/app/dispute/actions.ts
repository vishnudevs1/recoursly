"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { DISPUTES } from "@/config/disputes";
import type { FormState } from "@/hooks/use-server-form";
import { todayDateOnly } from "@/lib/coverage-check";
import { rememberPack } from "@/lib/disputes/access";
import { renderEvidenceSummary, writeDisputeTexts } from "@/lib/disputes/generate";
import { loadPack } from "@/lib/disputes/load";
import { parseDisputeForm, parseEvidenceRequest } from "@/lib/disputes/schema";
import type { DisputeFacts } from "@/lib/disputes/types";
import { getSecretKey } from "@/lib/env";
import { checkRateLimit, getClientFingerprint } from "@/lib/rate-limit";
import { ensureEvidenceBucket, removeEvidenceFile } from "@/lib/disputes/storage";
import { createAdminClient } from "@/lib/supabase/admin";
import { createSessionClient } from "@/lib/supabase/server";

export type DisputeFormState = FormState & { redirectTo?: string };

function fail(
  message: string,
  fieldErrors?: Record<string, string[] | undefined>,
): DisputeFormState {
  return { status: "error", message, fieldErrors };
}

async function signedInUserId(): Promise<string | null> {
  try {
    const supabase = await createSessionClient();
    const { data } = await supabase.auth.getUser();
    return data.user?.id ?? null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Create a new dispute pack
// ---------------------------------------------------------------------------

export async function createDisputePack(formData: FormData): Promise<DisputeFormState> {
  if (formData.get("company")) return { status: "success", message: "Thanks!" };
  if (!getSecretKey()) {
    return fail("Dispute packs aren't set up on this site yet (SUPABASE_SECRET_KEY is missing).");
  }

  const parsed = parseDisputeForm(formData, todayDateOnly());
  if (!parsed.ok) {
    return fail("Not saved yet. Please fix the highlighted fields.", parsed.fieldErrors);
  }

  const fingerprint = await getClientFingerprint();
  const allowed = await checkRateLimit(`dispute-new:${fingerprint}`, {
    limit: DISPUTES.limits.newPacksPerVisitorPerHour,
    windowSeconds: 3600,
  });
  if (allowed === "limited") {
    return fail("You've created several dispute packs recently. Please try again in an hour.");
  }
  if (allowed === "unavailable") {
    return fail("Dispute packs aren't working right now. Please try again later.");
  }

  const supabase = createAdminClient();
  const { data: institution } = await supabase
    .from("institutions")
    .select("id, name, policy:policies (verified, source_title, key_quotes)")
    .eq("slug", parsed.data.bank)
    .maybeSingle();
  if (!institution)
    return fail("We couldn't find that bank or card.", {
      bank: ["Choose a bank or card from the list."],
    });

  const policy = institution.policy?.verified ? institution.policy : null;
  const details = { ...parsed.data.details, letterSource: null };
  const facts: DisputeFacts = {
    institutionName: institution.name,
    purchaseDate: parsed.data.date,
    amount: parsed.data.amount,
    currency: parsed.data.currency,
    merchant: parsed.data.merchant,
    agentUsed: parsed.data.agent,
    reason: parsed.data.issue,
    description: parsed.data.description,
    details: { ...details, letterSource: null },
    terms:
      policy && policy.key_quotes.length > 0
        ? { sourceTitle: policy.source_title ?? "Published terms", quotes: policy.key_quotes }
        : null,
  };

  const texts = await writeDisputeTexts(facts, []);
  const summary = renderEvidenceSummary(facts, texts.summary, []);
  const userId = await signedInUserId();

  const { data: created, error } = await supabase
    .from("disputes")
    .insert({
      user_id: userId,
      institution_id: institution.id,
      agent_used: parsed.data.agent,
      merchant: parsed.data.merchant,
      amount: Number(parsed.data.amount),
      currency: parsed.data.currency,
      purchase_date: parsed.data.date,
      what_went_wrong: parsed.data.issue,
      description: parsed.data.description,
      details: { ...details, letterSource: texts.source },
      generated_letter: texts.letter,
      evidence_summary: summary,
    })
    .select("id")
    .single();
  if (error || !created) {
    console.error(`Could not save the dispute pack: ${error?.message ?? "no row returned"}`);
    return fail(
      /column .* does not exist/i.test(error?.message ?? "")
        ? "The database needs a small update first. Run the Phase 3 SQL from the README, then try again."
        : "Something went wrong saving your dispute pack. Please try again.",
    );
  }

  await rememberPack(created.id);
  return {
    status: "success",
    message: "Dispute pack ready.",
    redirectTo: `/dispute/${created.id}`,
  };
}

// ---------------------------------------------------------------------------
// Edit the letter or the summary, or ask for a fresh version
// ---------------------------------------------------------------------------

const textSchema = z.object({
  id: z.uuid(),
  letter: z
    .string()
    .trim()
    .min(50, "The letter is too short.")
    .max(12_000, "The letter is too long."),
});

export async function saveDisputeTexts(formData: FormData): Promise<FormState> {
  const parsed = textSchema.safeParse({
    id: formData.get("id"),
    letter: formData.get("letter"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Not saved.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }
  const loaded = await loadPack(parsed.data.id);
  if (!loaded) return { status: "error", message: "This dispute pack couldn't be found." };

  // The evidence summary is rebuilt from the saved facts; only the letter is
  // free text, but a change to the "what happened" text means the summary
  // should follow the customer's edits too.
  const summaryText = formData.get("summary");
  const evidence = loaded.evidence;
  let evidenceSummary = loaded.pack.evidence_summary;
  if (typeof summaryText === "string" && summaryText.trim().length >= 20) {
    evidenceSummary = renderEvidenceSummary(loaded.facts, summaryText, evidence);
  } else if (!evidenceSummary) {
    evidenceSummary = renderEvidenceSummary(loaded.facts, loaded.facts.description, evidence);
  }

  const { error } = await createAdminClient()
    .from("disputes")
    .update({ generated_letter: parsed.data.letter, evidence_summary: evidenceSummary })
    .eq("id", parsed.data.id);
  if (error) {
    console.error(`Could not save the dispute pack: ${error.message}`);
    return { status: "error", message: "Something went wrong saving. Please try again." };
  }
  return { status: "success", message: "Saved." };
}

export async function regenerateDisputeTexts(id: string): Promise<DisputeFormState> {
  const loaded = await loadPack(id);
  if (!loaded) return fail("This dispute pack couldn't be found.");

  const fingerprint = await getClientFingerprint();
  const allowed = await checkRateLimit(`dispute-rewrite:${fingerprint}`, {
    limit: DISPUTES.limits.rewritesPerVisitorPerHour,
    windowSeconds: 3600,
  });
  if (allowed === "limited") {
    return fail("That's a lot of rewrites. Please try again in an hour.");
  }

  const texts = await writeDisputeTexts(loaded.facts, loaded.evidence);
  const summary = renderEvidenceSummary(loaded.facts, texts.summary, loaded.evidence);
  const details = { ...loaded.facts.details, letterSource: texts.source };
  const { error } = await createAdminClient()
    .from("disputes")
    .update({ generated_letter: texts.letter, evidence_summary: summary, details })
    .eq("id", id);
  if (error) {
    console.error(`Could not rewrite the dispute pack: ${error.message}`);
    return fail("Something went wrong. Please try again.");
  }
  return {
    status: "success",
    message:
      texts.source === "ai"
        ? "A fresh letter was written."
        : "A fresh letter was written from your own words (the AI writer is off or unavailable).",
  };
}

// ---------------------------------------------------------------------------
// Evidence uploads
// ---------------------------------------------------------------------------

export async function addEvidence(formData: FormData): Promise<DisputeFormState> {
  const id = String(formData.get("id") ?? "");
  const loaded = await loadPack(id);
  if (!loaded) return fail("This dispute pack couldn't be found.");

  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return fail("Choose a file to upload.", { file: ["Choose a file to upload."] });
  }
  const parsed = parseEvidenceRequest({
    name: file.name,
    size: file.size,
    note: String(formData.get("note") ?? "").trim(),
    sha256: /^[a-f0-9]{64}$/.test(String(formData.get("sha256") ?? ""))
      ? String(formData.get("sha256"))
      : null,
  });
  if (!parsed) {
    return fail(
      `That kind of file isn't accepted, or it's too big (up to ${DISPUTES.evidence.maxFiles} files of ${Math.round(DISPUTES.evidence.maxFileBytes / 1024 / 1024)} MB each: images, PDF, text or logs).`,
      { file: ["Choose an image, PDF, text or log file up to 5 MB."] },
    );
  }
  if (loaded.evidence.length >= DISPUTES.evidence.maxFiles) {
    return fail(
      `You can attach up to ${DISPUTES.evidence.maxFiles} files. Remove one to add another.`,
    );
  }

  const fingerprint = await getClientFingerprint();
  const allowed = await checkRateLimit(`dispute-upload:${fingerprint}`, {
    limit: DISPUTES.limits.uploadsPerVisitorPerHour,
    windowSeconds: 3600,
  });
  if (allowed !== "ok") return fail("Uploads are temporarily paused. Please try again later.");

  if (!(await ensureEvidenceBucket())) {
    return fail("Evidence uploads aren't available right now. Please try again later.");
  }

  const extension = parsed.name.split(".").pop()?.toLowerCase() ?? "bin";
  const path = `${id}/${randomUUID()}.${extension}`;
  const supabase = createAdminClient();
  const { error: uploadError } = await supabase.storage
    .from(DISPUTES.evidence.bucket)
    .upload(path, file, { contentType: parsed.type, upsert: false });
  if (uploadError) {
    console.error(`Evidence upload failed: ${uploadError.message}`);
    return fail("The upload didn't work. Please try again.");
  }

  const nextEvidence = [
    ...loaded.evidence,
    {
      path,
      name: parsed.name,
      size: parsed.size,
      type: parsed.type,
      note: parsed.note,
      sha256: parsed.sha256,
    },
  ];
  const { error } = await supabase
    .from("disputes")
    .update({ evidence_files: nextEvidence })
    .eq("id", id);
  if (error) {
    await removeEvidenceFile(path);
    console.error(`Could not save the evidence list: ${error.message}`);
    return fail("The upload didn't save. Please try again.");
  }
  return { status: "success", message: "File attached." };
}

export async function removeEvidence(formData: FormData): Promise<DisputeFormState> {
  const id = String(formData.get("id") ?? "");
  const path = String(formData.get("path") ?? "");
  const loaded = await loadPack(id);
  if (!loaded) return fail("This dispute pack couldn't be found.");

  const nextEvidence = loaded.evidence.filter((file) => file.path !== path);
  if (nextEvidence.length === loaded.evidence.length)
    return fail("That file is no longer attached.");

  const { error } = await createAdminClient()
    .from("disputes")
    .update({ evidence_files: nextEvidence })
    .eq("id", id);
  if (error) return fail("Something went wrong removing the file. Please try again.");
  await removeEvidenceFile(path);
  return { status: "success", message: "File removed." };
}
