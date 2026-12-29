import "server-only";
import { callGemini } from "@/lib/llm/providers/gemini";
import { callOpenAiCompatible } from "@/lib/llm/providers/openai-compatible";
import { LlmError, type LlmProviderConfig, type LlmRequest } from "@/lib/llm/types";

export { LlmError } from "@/lib/llm/types";
export type { LlmRequest } from "@/lib/llm/types";

/**
 * Provider-agnostic LLM wrapper. The rest of the app only ever calls
 * generateText(), so switching provider is an environment-variable change:
 *
 *   LLM_API_KEY   your key (required)
 *   LLM_PROVIDER  "gemini" (default) or "openai" (any OpenAI-compatible API:
 *                 OpenAI, Groq, OpenRouter, Mistral, Together, ...)
 *   LLM_MODEL     model name (optional for gemini, required for openai)
 *   LLM_BASE_URL  only for "openai": the API base URL of your provider
 */
const PROVIDERS = {
  gemini: { call: callGemini, defaultModel: "gemini-3.5-flash-lite" },
  openai: { call: callOpenAiCompatible, defaultModel: undefined },
} as const;

type ProviderName = keyof typeof PROVIDERS;

export function isLlmConfigured(): boolean {
  return Boolean(process.env.LLM_API_KEY);
}

export async function generateText(request: LlmRequest): Promise<string> {
  const apiKey = process.env.LLM_API_KEY;
  if (!apiKey) throw new LlmError("LLM_API_KEY is not set.");

  const providerName = (process.env.LLM_PROVIDER || "gemini").toLowerCase();
  if (!(providerName in PROVIDERS)) {
    throw new LlmError(`Unknown LLM_PROVIDER "${providerName}". Use "gemini" or "openai".`);
  }
  const provider = PROVIDERS[providerName as ProviderName];

  const model = process.env.LLM_MODEL || provider.defaultModel;
  if (!model) throw new LlmError(`Set LLM_MODEL when LLM_PROVIDER is "${providerName}".`);

  const config: LlmProviderConfig = { apiKey, model, baseUrl: process.env.LLM_BASE_URL || undefined };

  const text = (await provider.call(request, config)).trim();
  if (!text) throw new LlmError("The LLM returned an empty answer.");
  return text;
}
