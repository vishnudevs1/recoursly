import {
  LLM_TIMEOUT_MS,
  LlmError,
  readErrorMessage,
  type LlmProviderConfig,
  type LlmRequest,
} from "@/lib/llm/types";

const DEFAULT_BASE_URL = "https://api.openai.com/v1";

type ChatCompletionResponse = {
  choices?: { message?: { content?: string | null } }[];
};

/** Works with any API that follows OpenAI's /chat/completions format. */
export async function callOpenAiCompatible(
  request: LlmRequest,
  config: LlmProviderConfig,
): Promise<string> {
  const baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${config.apiKey}` },
    body: JSON.stringify({
      model: config.model,
      messages: [
        { role: "system", content: request.system },
        { role: "user", content: request.prompt },
      ],
    }),
    signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new LlmError(`LLM error ${response.status}: ${await readErrorMessage(response)}`, response.status);
  }

  const data = (await response.json()) as ChatCompletionResponse;
  return data.choices?.[0]?.message?.content ?? "";
}
