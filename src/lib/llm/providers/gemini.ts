import {
  LLM_TIMEOUT_MS,
  LlmError,
  readErrorMessage,
  type LlmProviderConfig,
  type LlmRequest,
} from "@/lib/llm/types";

const DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";

type GeminiResponse = {
  candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[];
};

export async function callGemini(request: LlmRequest, config: LlmProviderConfig): Promise<string> {
  const baseUrl = (config.baseUrl ?? DEFAULT_BASE_URL).replace(/\/$/, "");
  const response = await fetch(
    `${baseUrl}/models/${encodeURIComponent(config.model)}:generateContent`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": config.apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: request.system }] },
        contents: [{ role: "user", parts: [{ text: request.prompt }] }],
      }),
      signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
    },
  );

  if (!response.ok) {
    throw new LlmError(`Gemini error ${response.status}: ${await readErrorMessage(response)}`, response.status);
  }

  const data = (await response.json()) as GeminiResponse;
  const parts = data.candidates?.[0]?.content?.parts ?? [];
  return parts
    .filter((part) => !part.thought)
    .map((part) => part.text ?? "")
    .join("");
}
