import "server-only";
import { generateText } from "@/lib/llm";
import { buildSummaryPrompt, SUMMARY_SYSTEM_PROMPT } from "@/prompts/summary";

const MAX_SUMMARY_LENGTH = 1500;

/** Asks the LLM for a summary built only from the verified quotes. */
export async function generatePolicySummary(input: {
  institutionName: string;
  sourceTitle: string | null;
  quotes: string[];
}): Promise<string> {
  const text = await generateText({
    system: SUMMARY_SYSTEM_PROMPT,
    prompt: buildSummaryPrompt(input),
  });
  return text.slice(0, MAX_SUMMARY_LENGTH);
}
