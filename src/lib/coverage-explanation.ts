import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { COVERAGE_CHECK } from "@/config/coverage-check";
import { SCORECARD_TAG } from "@/lib/data/scorecard";
import { getSecretKey } from "@/lib/env";
import { generateText, isLlmConfigured } from "@/lib/llm";
import { checkRateLimit, getClientFingerprint } from "@/lib/rate-limit";
import { buildCoverageCheckPrompt, COVERAGE_CHECK_SYSTEM_PROMPT } from "@/prompts/coverage-check";

const MAX_EXPLANATION_LENGTH = 700;

export type ExplanationInput = Parameters<typeof buildCoverageCheckPrompt>[0];

/**
 * Asks the LLM once per bank + situation + set of quotes, then reuses the
 * answer for a week (or until an admin saves a policy). Nothing about the
 * visitor is sent: only the institution's name, the quotes and the situation.
 */
async function generateExplanation(input: ExplanationInput): Promise<string> {
  "use cache: remote";
  cacheLife("weeks");
  cacheTag(SCORECARD_TAG);

  // Only real LLM calls reach this line, so the sitewide limit counts those and nothing else.
  const quota = await checkRateLimit("llm:coverage-check", {
    limit: COVERAGE_CHECK.aiExplanation.sitewidePerHour,
    windowSeconds: 3600,
  });
  if (quota !== "ok") throw new Error(`AI explanation skipped (rate limit: ${quota}).`);

  const text = await generateText({
    system: COVERAGE_CHECK_SYSTEM_PROMPT,
    prompt: buildCoverageCheckPrompt(input),
  });
  return text.slice(0, MAX_EXPLANATION_LENGTH);
}

/**
 * The AI explanation for a result page, or null when it isn't available
 * (no LLM key, a limit was hit, or the LLM failed). The result page is
 * complete without it.
 */
export async function getCoverageExplanation(input: ExplanationInput): Promise<string | null> {
  if (!isLlmConfigured() || !getSecretKey() || input.quotes.length === 0) return null;

  const fingerprint = await getClientFingerprint();
  const allowed = await checkRateLimit(`check-ai:${fingerprint}`, {
    limit: COVERAGE_CHECK.aiExplanation.perVisitorPerHour,
    windowSeconds: 3600,
  });
  if (allowed !== "ok") return null;

  try {
    return await generateExplanation(input);
  } catch {
    // Next.js has already logged the real cause. The page carries on without the AI text.
    console.warn("AI explanation unavailable, so the result page is shown without it.");
    return null;
  }
}
