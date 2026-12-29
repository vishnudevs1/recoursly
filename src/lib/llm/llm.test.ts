import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { generateText, isLlmConfigured, LlmError } from "@/lib/llm";

const request = { system: "Follow the rules.", prompt: "Summarise this." };

function mockFetch(body: unknown, status = 200) {
  const fetchMock = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => {
  vi.stubEnv("LLM_API_KEY", "test-key");
  vi.stubEnv("LLM_PROVIDER", "");
  vi.stubEnv("LLM_MODEL", "");
  vi.stubEnv("LLM_BASE_URL", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("generateText", () => {
  it("defaults to Gemini and sends the system prompt separately from the user prompt", async () => {
    const fetchMock = mockFetch({
      candidates: [{ content: { parts: [{ text: "thinking", thought: true }, { text: " Hello. " }] } }],
    });

    await expect(generateText(request)).resolves.toBe("Hello.");

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
    );
    expect(new Headers(init?.headers).get("x-goog-api-key")).toBe("test-key");
    const body = JSON.parse(String(init?.body));
    expect(body.systemInstruction.parts[0].text).toBe(request.system);
    expect(body.contents).toEqual([{ role: "user", parts: [{ text: request.prompt }] }]);
  });

  it("talks to any OpenAI-compatible API when LLM_PROVIDER=openai", async () => {
    vi.stubEnv("LLM_PROVIDER", "openai");
    vi.stubEnv("LLM_MODEL", "some-model");
    vi.stubEnv("LLM_BASE_URL", "https://llm.example.com/v1/");
    const fetchMock = mockFetch({ choices: [{ message: { content: "Hi there" } }] });

    await expect(generateText(request)).resolves.toBe("Hi there");

    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://llm.example.com/v1/chat/completions");
    expect(new Headers(init?.headers).get("authorization")).toBe("Bearer test-key");
    const body = JSON.parse(String(init?.body));
    expect(body.model).toBe("some-model");
    expect(body.messages).toEqual([
      { role: "system", content: request.system },
      { role: "user", content: request.prompt },
    ]);
  });

  it("explains what is wrong instead of calling the API when it is misconfigured", async () => {
    const fetchMock = mockFetch({});

    vi.stubEnv("LLM_PROVIDER", "openai");
    await expect(generateText(request)).rejects.toThrow(/LLM_MODEL/);

    vi.stubEnv("LLM_PROVIDER", "nope");
    await expect(generateText(request)).rejects.toThrow(/Unknown LLM_PROVIDER/);

    vi.stubEnv("LLM_API_KEY", "");
    expect(isLlmConfigured()).toBe(false);
    await expect(generateText(request)).rejects.toThrow(/LLM_API_KEY/);

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("surfaces the provider's error message and status", async () => {
    mockFetch({ error: { message: "Quota exceeded" } }, 429);
    const error = await generateText(request).catch((e) => e);
    expect(error).toBeInstanceOf(LlmError);
    expect(error.status).toBe(429);
    expect(error.message).toContain("Quota exceeded");
  });

  it("treats an empty answer as an error", async () => {
    mockFetch({ candidates: [{ content: { parts: [{ text: "   " }] } }] });
    await expect(generateText(request)).rejects.toThrow(/empty/);
  });
});
