import { describe, expect, it } from "vitest";
import { buildTextPdf } from "./pdf";

function asText(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("latin1");
}

describe("buildTextPdf", () => {
  it("builds a valid single-page PDF with the text", () => {
    const pdf = buildTextPdf([
      { type: "title", text: "Dispute letter" },
      { type: "paragraph", text: "I am writing to dispute a charge of $120.50 (test)." },
      { type: "paragraph", text: "Café — “quoted” text" },
    ]);
    const text = asText(pdf);
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text).toContain("I am writing to dispute a charge of $120.50 \\(test\\).");
    expect(text).toContain("Caf");
    expect(text).toContain("/Count 1");
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
    expect(text).toContain("xref");
  });

  it("adds pages when the text is long and numbers the footers", () => {
    const long = Array.from({ length: 120 }, (_, i) => ({
      type: "paragraph" as const,
      text: `Paragraph number ${i} with some words in it.`,
    }));
    const text = asText(buildTextPdf(long, { footer: "Recoursly" }));
    const count = Number(text.match(/\/Count (\d+)/)?.[1]);
    expect(count).toBeGreaterThan(1);
    expect(text).toContain(`Page 1 of ${count}`);
    expect(text).toContain(`Page ${count} of ${count}`);
  });
});
