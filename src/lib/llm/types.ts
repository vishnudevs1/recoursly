export type LlmRequest = {
  /** The rules the model must follow (kept in src/prompts). */
  system: string;
  /** The facts for this one request. */
  prompt: string;
};

export type LlmProviderConfig = {
  apiKey: string;
  model: string;
  baseUrl?: string;
};

export class LlmError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "LlmError";
  }
}

export const LLM_TIMEOUT_MS = 30_000;

export async function readErrorMessage(response: Response): Promise<string> {
  const body = await response.text().catch(() => "");
  try {
    const parsed = JSON.parse(body);
    const message = parsed?.error?.message ?? parsed?.message;
    if (typeof message === "string" && message) return message;
  } catch {
    // Not JSON: fall through to the raw text.
  }
  return body.slice(0, 300) || response.statusText;
}
