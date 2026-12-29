import "server-only";
import { DISPUTES } from "@/config/disputes";
import { todayDateOnly } from "@/lib/coverage-check";
import {
  composeEvidenceSummary,
  composeLetter,
  parseLetterDraft,
  tidyParagraphs,
} from "@/lib/disputes/letter";
import type { DisputeFacts, EvidenceFile } from "@/lib/disputes/types";
import { generateText, isLlmConfigured } from "@/lib/llm";
import { checkRateLimit } from "@/lib/rate-limit";
import { buildDisputeLetterPrompt, DISPUTE_LETTER_SYSTEM_PROMPT } from "@/prompts/dispute-letter";

export type WrittenTexts = {
  letter: string;
  summary: string;
  source: "ai" | "template";
};

/**
 * Writes the dispute letter and the evidence summary.
 *
 * The letter always contains the real transaction details and the bank's own
 * quote, inserted by composeLetter. When the AI is switched on it adds the
 * "what happened" paragraphs in the customer's own facts; otherwise the
 * customer's description is used as it is.
 */
export async function writeDisputeTexts(
  facts: DisputeFacts,
  evidence: Pick<EvidenceFile, "name" | "note">[],
  options?: { skipAi?: boolean },
): Promise<WrittenTexts> {
  const today = todayDateOnly();
  const fallback = (summary: string): WrittenTexts => ({
    letter: composeLetter(facts, {
      today,
      narrative: tidyParagraphs(facts.description),
      quoteIndex: facts.terms && facts.terms.quotes.length > 0 ? 0 : null,
    }),
    summary: tidyParagraphs(summary),
    source: "template",
  });

  if (options?.skipAi || !isLlmConfigured() || facts.description.length < 20) {
    return fallback(facts.description);
  }

  const quota = await checkRateLimit("llm:dispute-letter", {
    limit: DISPUTES.limits.aiLettersSitewidePerHour,
    windowSeconds: 3600,
  });
  if (quota !== "ok") return fallback(facts.description);

  try {
    const raw = await generateText({
      system: DISPUTE_LETTER_SYSTEM_PROMPT,
      prompt: buildDisputeLetterPrompt(facts, evidence),
    });
    const draft = parseLetterDraft(raw, facts.terms?.quotes.length ?? 0);
    if (!draft) {
      console.warn("The AI letter didn't follow the expected format, so the template was used.");
      return fallback(facts.description);
    }
    return {
      letter: composeLetter(facts, {
        today,
        narrative: draft.narrative,
        quoteIndex: draft.quoteIndex,
      }),
      summary: draft.summary,
      source: "ai",
    };
  } catch (error) {
    console.warn(
      `AI letter unavailable, so the template was used (${error instanceof Error ? error.message : "unknown error"}).`,
    );
    return fallback(facts.description);
  }
}

/** The evidence summary text exactly as shown, copied and exported. */
export function renderEvidenceSummary(
  facts: DisputeFacts,
  summary: string,
  evidence: Pick<EvidenceFile, "name" | "note" | "sha256">[],
): string {
  return composeEvidenceSummary(facts, { today: todayDateOnly(), summary, evidence });
}
