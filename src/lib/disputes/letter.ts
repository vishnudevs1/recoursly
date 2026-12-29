import { DISPUTES } from "@/config/disputes";
import { formatMoney } from "@/lib/coverage-check";
import type { DisputeFacts, EvidenceFile, TimelineEvent } from "@/lib/disputes/types";
import type { DisputeReason } from "@/lib/types";

/**
 * Builds the dispute letter and evidence summary as plain text.
 *
 * The transaction details, the quote from the bank's terms and the requested
 * resolution are always inserted by this code, never by the AI, so they cannot
 * be made up. The AI (when it is switched on) only rewrites the customer's own
 * description into a short formal account and picks which quote fits best.
 */

export const NAME_PLACEHOLDER = "[Your full name]";
const ADDRESS_PLACEHOLDER = "[Your address]";
const CONTACT_PLACEHOLDER = "[Your email or phone number]";

/** "2026-12-29" → "29 December 2026". */
export function formatLongDate(dateOnly: string): string {
  const date = new Date(`${dateOnly}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return dateOnly;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** One sentence that states the problem, taken from the customer's own choice. */
const PROBLEM_SENTENCES: Record<DisputeReason, string> = {
  wrong_item: "The agent ordered something different from what I asked for.",
  overpaid: "The agent paid more than the price I expected or agreed to.",
  duplicate: "The agent made the same purchase more than once.",
  scam_merchant: "The seller appears to be fraudulent or has not delivered what was paid for.",
  subscription_trap: "The purchase signed me up for a recurring charge that I did not want.",
  unauthorized_by_me: "I did not authorize this purchase.",
  other: "",
};

function agentName(agentUsed: string | null): string {
  return agentUsed ? `an AI shopping agent (${agentUsed})` : "an AI shopping agent";
}

function openingParagraph(facts: DisputeFacts): string {
  const { details } = facts;
  const money = formatMoney(facts.amount, facts.currency);
  const reference = details.orderReference ? ` (order reference ${details.orderReference})` : "";
  const account = details.accountLast4 ? ` on my account ending ${details.accountLast4}` : "";
  const how =
    facts.reason === "unauthorized_by_me"
      ? `The purchase was made by ${agentName(facts.agentUsed)} without my authorization.`
      : `The purchase was placed by ${agentName(facts.agentUsed)} that I use to shop on my behalf.`;
  const problem = facts.reason === "unauthorized_by_me" ? "" : PROBLEM_SENTENCES[facts.reason];
  return [
    `I am writing to dispute a charge of ${money} made on ${formatLongDate(facts.purchaseDate)} to ${facts.merchant}${reference}${account}.`,
    how,
    problem,
  ]
    .filter(Boolean)
    .join(" ");
}

function termsParagraph(facts: DisputeFacts, quoteIndex: number | null): string {
  if (!facts.terms) {
    return "I ask that you review this dispute under the terms of my account and the rules that apply to it.";
  }
  const quote = quoteIndex === null ? undefined : facts.terms.quotes[quoteIndex];
  if (!quote) {
    return `I ask that you review this dispute under your published terms ("${facts.terms.sourceTitle}").`;
  }
  return [
    `Your published terms ("${facts.terms.sourceTitle}") state:`,
    `"${quote}"`,
    "I ask that you review this dispute in line with these terms.",
  ].join("\n\n");
}

function resolutionParagraph(facts: DisputeFacts): string {
  const { resolution, resolutionNote } = facts.details;
  const money = formatMoney(facts.amount, facts.currency);
  const request = DISPUTES.resolutions
    .find((item) => item.id === resolution)
    ?.request.replace("{amount}", money);
  const ask = request
    ? `I am asking you to ${request}.`
    : resolutionNote
      ? ""
      : "I am asking you to review this charge and put it right.";
  return [
    ask,
    resolutionNote ? ensureSentence(resolutionNote) : "",
    "Please confirm in writing that you have received this dispute, and let me know what happens next and how long it will take.",
  ]
    .filter(Boolean)
    .join(" ");
}

function ensureSentence(text: string): string {
  const trimmed = text.trim();
  return /[.!?]$/.test(trimmed) ? trimmed : `${trimmed}.`;
}

/** Collapses stray spacing but keeps paragraph breaks. */
export function tidyParagraphs(text: string): string {
  return text
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n\n");
}

/**
 * The full letter. `narrative` is the "what happened" part: the AI's rewrite
 * when available, otherwise the customer's own description. `quoteIndex` is
 * the quote to cite (0-based), or null to refer to the terms without quoting.
 */
export function composeLetter(
  facts: DisputeFacts,
  options: { today: string; narrative: string; quoteIndex: number | null },
): string {
  const name = facts.details.senderName || NAME_PLACEHOLDER;
  const money = formatMoney(facts.amount, facts.currency);
  return [
    [name, ADDRESS_PLACEHOLDER, CONTACT_PLACEHOLDER].join("\n"),
    formatLongDate(options.today),
    [facts.institutionName, "Disputes team"].join("\n"),
    `Subject: Dispute of a charge of ${money} on ${formatLongDate(facts.purchaseDate)} (${facts.merchant})`,
    `Dear ${facts.institutionName} disputes team,`,
    openingParagraph(facts),
    tidyParagraphs(options.narrative),
    termsParagraph(facts, options.quoteIndex),
    resolutionParagraph(facts),
    "Thank you for your help.",
    ["Sincerely,", "", name].join("\n"),
  ].join("\n\n");
}

/** The numbered list of attached files that closes the letter. Empty when there are none. */
export function enclosuresBlock(files: Pick<EvidenceFile, "name" | "note">[]): string {
  if (files.length === 0) return "";
  const lines = files.map(
    (file, index) => `${index + 1}. ${file.name}${file.note ? `: ${file.note}` : ""}`,
  );
  return ["Enclosures:", ...lines].join("\n");
}

/** The letter exactly as it is copied and exported: the saved text plus the current enclosures. */
export function letterWithEnclosures(
  letter: string,
  files: Pick<EvidenceFile, "name" | "note">[],
): string {
  const enclosures = enclosuresBlock(files);
  return enclosures ? `${letter.trimEnd()}\n\n${enclosures}` : letter.trimEnd();
}

/** The dated events for the evidence summary, oldest first. Only uses what the customer entered. */
export function buildTimeline(facts: DisputeFacts, today: string): TimelineEvent[] {
  const money = formatMoney(facts.amount, facts.currency);
  const purchase: TimelineEvent = {
    date: facts.purchaseDate,
    text:
      facts.reason === "unauthorized_by_me"
        ? `Charge of ${money} to ${facts.merchant}, made by ${agentName(facts.agentUsed)} without authorization.`
        : `Purchase of ${money} from ${facts.merchant}, placed by ${agentName(facts.agentUsed)}.`,
  };
  const prepared: TimelineEvent = { date: today, text: "Dispute pack prepared." };
  const events = [purchase, ...facts.details.timeline].sort((a, b) => a.date.localeCompare(b.date));
  return [...events, prepared];
}

/** The one-page evidence summary: facts, what happened, a timeline and the attached files. */
export function composeEvidenceSummary(
  facts: DisputeFacts,
  options: {
    today: string;
    summary: string;
    evidence: Pick<EvidenceFile, "name" | "note" | "sha256">[];
  },
): string {
  const reason = findReasonLabel(facts.reason);
  const timeline = buildTimeline(facts, options.today)
    .map((event) => `- ${formatLongDate(event.date)}: ${event.text}`)
    .join("\n");
  const files = options.evidence.length
    ? options.evidence
        .map(
          (file, index) =>
            `${index + 1}. ${file.name}${file.note ? ` - ${file.note}` : ""}${file.sha256 ? ` (fingerprint ${file.sha256.slice(0, 16)}...)` : ""}`,
        )
        .join("\n")
    : "No files attached.";
  const transaction = [
    `Bank or card: ${facts.institutionName}`,
    `Seller: ${facts.merchant}`,
    `Amount: ${formatMoney(facts.amount, facts.currency)}`,
    `Purchase date: ${formatLongDate(facts.purchaseDate)}`,
    facts.agentUsed ? `AI agent: ${facts.agentUsed}` : null,
    facts.details.orderReference ? `Order reference: ${facts.details.orderReference}` : null,
    facts.details.accountLast4 ? `Account: ending ${facts.details.accountLast4}` : null,
    `Problem: ${reason}`,
  ]
    .filter(Boolean)
    .join("\n");
  return [
    "EVIDENCE SUMMARY",
    `${facts.institutionName} dispute - prepared ${formatLongDate(options.today)}`,
    "",
    "TRANSACTION",
    transaction,
    "",
    "WHAT HAPPENED",
    tidyParagraphs(options.summary),
    "",
    "TIMELINE",
    timeline,
    "",
    "EVIDENCE ATTACHED",
    files,
    "",
    `Prepared with Recoursly. Recoursly gives general information, not legal or financial advice. ${facts.terms ? `Terms quoted from "${facts.terms.sourceTitle}".` : "The bank's terms have not been verified on Recoursly."}`,
  ].join("\n");
}

function findReasonLabel(reason: DisputeReason): string {
  return CHECK_REASON_LABELS[reason] ?? reason;
}

const CHECK_REASON_LABELS: Record<DisputeReason, string> = {
  wrong_item: "Wrong item",
  overpaid: "Overpaid",
  duplicate: "Duplicate purchase",
  scam_merchant: "Scam merchant",
  subscription_trap: "Subscription trap",
  unauthorized_by_me: "I didn't authorize it",
  other: "Something else",
};

/** Pulls the "what happened" paragraph back out of a saved evidence summary. */
export function extractSummaryParagraph(summary: string | null, fallback: string): string {
  if (!summary) return fallback;
  const match = summary.match(/WHAT HAPPENED\n([\s\S]*?)\n\nTIMELINE/);
  const paragraph = match?.[1]?.trim();
  return paragraph && paragraph.length >= 20 ? paragraph : fallback;
}

const MIN_NARRATIVE = 40;
const MAX_NARRATIVE = 1500;
const MAX_SUMMARY = 1200;

/** Words a dispute letter must never contain: they promise an outcome nobody can promise. */
const FORBIDDEN =
  /\b(guarantee[ds]?|guaranteed|legally (?:required|obliged|obligated)|sue|lawsuit)\b/i;

function cleanAiText(text: string): string {
  return tidyParagraphs(text.replace(/[*#`]/g, ""));
}

/**
 * Reads the AI's answer, which must look like:
 *
 *   QUOTE: 2
 *   NARRATIVE:
 *   ...
 *   SUMMARY:
 *   ...
 *
 * Returns null when the answer doesn't follow the format or breaks a rule, in
 * which case the letter is written from the template instead.
 */
export function parseLetterDraft(
  raw: string,
  quoteCount: number,
): { narrative: string; summary: string; quoteIndex: number | null } | null {
  const match = raw.match(
    /QUOTE:\s*(\d+)[\s\S]*?NARRATIVE:\s*([\s\S]*?)\n\s*SUMMARY:\s*([\s\S]*)$/i,
  );
  if (!match) return null;

  const narrative = cleanAiText(match[2]);
  const summary = cleanAiText(match[3]);
  if (narrative.length < MIN_NARRATIVE || narrative.length > MAX_NARRATIVE) return null;
  if (summary.length < MIN_NARRATIVE || summary.length > MAX_SUMMARY) return null;
  if (FORBIDDEN.test(narrative) || FORBIDDEN.test(summary)) return null;

  const picked = Number(match[1]);
  const quoteIndex = picked >= 1 && picked <= quoteCount ? picked - 1 : null;
  return { narrative, summary, quoteIndex };
}
