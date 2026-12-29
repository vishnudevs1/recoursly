import { z } from "zod";
import { DISPUTES, RESOLUTION_IDS } from "@/config/disputes";
import { COVERAGE_CHECK } from "@/config/coverage-check";
import { isDateOnly, isPlausiblePurchaseDate, normalizeAmount } from "@/lib/coverage-check";
import type { DisputeDetails, TimelineEvent } from "@/lib/disputes/types";

const REASONS = [
  "wrong_item",
  "overpaid",
  "duplicate",
  "scam_merchant",
  "subscription_trap",
  "unauthorized_by_me",
  "other",
] as const;

const optionalText = (max: number, message: string) =>
  z
    .string()
    .trim()
    .max(max, message)
    .transform((value) => value || null);

const formSchema = z.object({
  bank: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Choose your bank or card."),
  issue: z.enum(REASONS, "Choose what went wrong."),
  date: z.string().trim().refine(isDateOnly, "Pick the date of the purchase."),
  amount: z
    .string()
    .transform((value) => normalizeAmount(value))
    .refine((value): value is string => value !== null, {
      message: "Enter the amount charged, for example 120.50.",
    }),
  currency: z.enum(COVERAGE_CHECK.currencies, "Choose a currency."),
  merchant: z
    .string()
    .trim()
    .min(2, "Enter the name of the seller or website.")
    .max(120, "Keep the seller's name under 120 characters."),
  agent: optionalText(80, "Keep the agent's name under 80 characters."),
  description: z
    .string()
    .trim()
    .min(20, "Tell us what happened in at least a sentence (20 characters or more).")
    .max(2000, "Please keep it under 2,000 characters."),
  resolution: z.enum(RESOLUTION_IDS, "Choose what you want your bank to do."),
  resolution_note: optionalText(300, "Please keep it under 300 characters."),
  order_reference: optionalText(80, "Keep the order reference under 80 characters."),
  sender_name: optionalText(100, "Keep your name under 100 characters."),
  account_last4: z
    .string()
    .trim()
    .refine((value) => value === "" || /^\d{4}$/.test(value), {
      message: "Enter only the last 4 digits, or leave it blank.",
    })
    .transform((value) => value || null),
  timeline_dates: z.array(z.string()),
  timeline_texts: z.array(z.string()),
});

export type DisputeInput = {
  bank: string;
  issue: (typeof REASONS)[number];
  date: string;
  amount: string;
  currency: string;
  merchant: string;
  agent: string | null;
  description: string;
  details: Omit<DisputeDetails, "letterSource">;
};

export type DisputeInputResult =
  | { ok: true; data: DisputeInput }
  | { ok: false; fieldErrors: Record<string, string[] | undefined> };

/** Checks the dispute form. `today` is "2026-12-29" style and guards against future dates. */
export function parseDisputeForm(formData: FormData, today: string): DisputeInputResult {
  const text = (name: string) => String(formData.get(name) ?? "");
  const parsed = formSchema.safeParse({
    bank: text("bank"),
    issue: text("issue"),
    date: text("date"),
    amount: text("amount"),
    currency: text("currency"),
    merchant: text("merchant"),
    agent: text("agent"),
    description: text("description"),
    resolution: text("resolution"),
    resolution_note: text("resolution_note"),
    order_reference: text("order_reference"),
    sender_name: text("sender_name"),
    account_last4: text("account_last4"),
    timeline_dates: formData.getAll("timeline_date").map(String),
    timeline_texts: formData.getAll("timeline_text").map(String),
  });

  const fieldErrors: Record<string, string[] | undefined> = parsed.success
    ? {}
    : { ...z.flattenError(parsed.error).fieldErrors };
  const add = (field: string, message: string) => {
    fieldErrors[field] ??= [message];
  };

  if (isDateOnly(text("date").trim()) && !isPlausiblePurchaseDate(text("date").trim(), today)) {
    add("date", "The purchase date can't be in the future or before the year 2000.");
  }
  if (text("resolution") === "other" && !text("resolution_note").trim()) {
    add("resolution_note", "Tell your bank what you would like it to do.");
  }

  // Timeline rows: both parts are needed, and fully empty rows are ignored.
  const timeline: TimelineEvent[] = [];
  const dates = formData.getAll("timeline_date").map((value) => String(value).trim());
  const texts = formData.getAll("timeline_text").map((value) => String(value).trim());
  dates.forEach((date, index) => {
    const eventText = texts[index] ?? "";
    if (!date && !eventText) return;
    if (!isDateOnly(date) || !isPlausiblePurchaseDate(date, today)) {
      add("timeline", "Each timeline row needs a valid date that isn't in the future.");
    } else if (eventText.length < 3 || eventText.length > 200) {
      add("timeline", "Describe each timeline row in 3 to 200 characters.");
    } else {
      timeline.push({ date, text: eventText });
    }
  });
  if (timeline.length > DISPUTES.maxTimelineEvents) {
    add("timeline", `Keep the timeline to ${DISPUTES.maxTimelineEvents} rows.`);
  }

  if (!parsed.success || Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };

  const value = parsed.data;
  return {
    ok: true,
    data: {
      bank: value.bank,
      issue: value.issue,
      date: value.date,
      amount: value.amount,
      currency: value.currency,
      merchant: value.merchant,
      agent: value.agent,
      description: value.description,
      details: {
        resolution: value.resolution,
        resolutionNote: value.resolution_note,
        orderReference: value.order_reference,
        senderName: value.sender_name,
        accountLast4: value.account_last4,
        timeline,
      },
    },
  };
}

const evidenceSchema = z.object({
  name: z.string().trim().min(1).max(120),
  size: z.number().int().positive().max(DISPUTES.evidence.maxFileBytes),
  note: z.string().trim().max(160),
  sha256: z
    .string()
    .regex(/^[a-f0-9]{64}$/)
    .nullable(),
});

/** The stored type for a file name, or null when that kind of file isn't accepted. */
export function evidenceTypeFor(fileName: string): string | null {
  const extension = fileName.split(".").pop()?.toLowerCase() ?? "";
  return DISPUTES.evidence.types[extension] ?? null;
}

export function parseEvidenceRequest(input: unknown) {
  const parsed = evidenceSchema.safeParse(input);
  if (!parsed.success) return null;
  const type = evidenceTypeFor(parsed.data.name);
  return type ? { ...parsed.data, type } : null;
}

/** Reads the details column back, tolerating rows saved by an older version. */
export function readDetails(value: unknown): DisputeDetails {
  const raw = (value && typeof value === "object" ? value : {}) as Partial<DisputeDetails>;
  const resolution = RESOLUTION_IDS.includes(raw.resolution as never)
    ? (raw.resolution as DisputeDetails["resolution"])
    : "full_refund";
  const timeline = Array.isArray(raw.timeline)
    ? raw.timeline.filter(
        (event): event is TimelineEvent =>
          Boolean(event) && isDateOnly(String(event.date)) && typeof event.text === "string",
      )
    : [];
  const stringOrNull = (input: unknown) => (typeof input === "string" && input ? input : null);
  return {
    resolution,
    resolutionNote: stringOrNull(raw.resolutionNote),
    orderReference: stringOrNull(raw.orderReference),
    senderName: stringOrNull(raw.senderName),
    accountLast4: stringOrNull(raw.accountLast4),
    timeline,
    letterSource:
      raw.letterSource === "ai" || raw.letterSource === "template" ? raw.letterSource : null,
  };
}

/** Reads the evidence_files column back as a clean list. */
export function readEvidence(value: unknown): import("@/lib/disputes/types").EvidenceFile[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const file = item as Record<string, unknown>;
    if (typeof file.path !== "string" || typeof file.name !== "string") return [];
    return [
      {
        path: file.path,
        name: file.name,
        size: typeof file.size === "number" ? file.size : 0,
        type: typeof file.type === "string" ? file.type : "application/octet-stream",
        note: typeof file.note === "string" ? file.note : "",
        sha256: typeof file.sha256 === "string" ? file.sha256 : null,
      },
    ];
  });
}
