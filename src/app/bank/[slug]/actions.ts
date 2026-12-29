"use server";

import { z } from "zod";
import { REPORT_FIELDS } from "@/config/report-fields";
import type { FormState } from "@/hooks/use-server-form";
import { getSecretKey } from "@/lib/env";
import { checkRateLimit, getClientFingerprint } from "@/lib/rate-limit";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  slug: z.string().min(1).max(120),
  field: z.enum(REPORT_FIELDS),
  message: z
    .string()
    .trim()
    .min(10, "Please describe the problem in at least 10 characters.")
    .max(2000, "Please keep it under 2,000 characters."),
  source_url: z
    .url({ protocol: /^https?$/, error: "Enter a full link starting with https://" })
    .max(500, "That link is too long."),
  contact_email: z.union([z.literal(""), z.email("Enter a valid email or leave it blank.")]),
});

/** Saves a "Report an error" suggestion to the moderation queue. */
export async function submitCorrection(formData: FormData): Promise<FormState> {
  // Hidden field that real people never fill in. Bots do, so we quietly drop those.
  if (formData.get("company")) return { status: "success", message: "Thanks! We'll review it." };

  const parsed = schema.safeParse({
    slug: formData.get("slug"),
    field: formData.get("field"),
    message: formData.get("message"),
    source_url: String(formData.get("source_url") ?? "").trim(),
    contact_email: String(formData.get("contact_email") ?? "").trim(),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    };
  }

  if (!getSecretKey()) {
    return { status: "error", message: "Reports aren't set up on this site yet." };
  }

  const fingerprint = await getClientFingerprint();
  const allowed = await checkRateLimit(`report:${fingerprint}`, { limit: 5, windowSeconds: 3600 });
  if (allowed === "limited") {
    return {
      status: "error",
      message: "You've sent several reports recently. Please try again in an hour.",
    };
  }
  if (allowed === "unavailable") {
    return {
      status: "error",
      message: "Reports aren't working right now. Please try again later.",
    };
  }

  const supabase = createAdminClient();
  const { data: institution } = await supabase
    .from("institutions")
    .select("id")
    .eq("slug", parsed.data.slug)
    .maybeSingle();
  if (!institution) return { status: "error", message: "We couldn't find that institution." };

  const { error } = await supabase.from("submissions").insert({
    institution_id: institution.id,
    field: parsed.data.field,
    message: parsed.data.message,
    source_url: parsed.data.source_url,
    contact_email: parsed.data.contact_email || null,
  });
  if (error) {
    console.error(`Could not save submission: ${error.message}`);
    return {
      status: "error",
      message: "Something went wrong saving your report. Please try again.",
    };
  }

  return { status: "success", message: "Thanks! Your report is in our review queue." };
}
