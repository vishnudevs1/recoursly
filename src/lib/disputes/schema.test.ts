import { describe, expect, it } from "vitest";
import {
  evidenceTypeFor,
  parseDisputeForm,
  parseEvidenceRequest,
  readDetails,
  readEvidence,
} from "./schema";

function formData(fields: Record<string, string>, timeline: [string, string][] = []): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  for (const [date, text] of timeline) {
    data.append("timeline_date", date);
    data.append("timeline_text", text);
  }
  return data;
}

const valid = {
  bank: "chase",
  issue: "wrong_item",
  date: "2026-12-01",
  amount: "1,249.99",
  currency: "USD",
  merchant: "Example Shop",
  description: "I asked my agent to buy black shoes and it bought red shoes instead.",
  resolution: "full_refund",
};

describe("parseDisputeForm", () => {
  it("accepts a filled form and cleans the values", () => {
    const result = parseDisputeForm(
      formData(valid, [
        ["2026-12-03", "Emailed the seller."],
        ["", ""],
      ]),
      "2026-12-29",
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.amount).toBe("1249.99");
    expect(result.data.agent).toBeNull();
    expect(result.data.details.timeline).toEqual([
      { date: "2026-12-03", text: "Emailed the seller." },
    ]);
  });

  it("reports each missing or wrong field", () => {
    const result = parseDisputeForm(
      formData({
        ...valid,
        date: "2027-01-01",
        amount: "abc",
        description: "too short",
        balance: "1",
      }),
      "2026-12-29",
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.fieldErrors.amount?.[0]).toMatch(/amount/i);
    expect(result.fieldErrors.date?.[0]).toMatch(/future/i);
    expect(result.fieldErrors.description?.[0]).toMatch(/20 characters|sentence/i);
  });

  it("needs a note when the request is Something else, and validates timeline rows", () => {
    const noNote = parseDisputeForm(formData({ ...valid, resolution: "other" }), "2026-12-29");
    expect(noNote.ok).toBe(false);
    if (!noNote.ok) expect(noNote.fieldErrors.resolution_note?.[0]).toMatch(/what you would like/i);

    const badTimeline = parseDisputeForm(
      formData(valid, [["", "something without a date"]]),
      "2026-12-29",
    );
    expect(badTimeline.ok).toBe(false);
    if (!badTimeline.ok) expect(badTimeline.fieldErrors.timeline?.[0]).toMatch(/valid date/i);

    const last4 = parseDisputeForm(formData({ ...valid, account_last4: "12" }), "2026-12-29");
    expect(last4.ok).toBe(false);
  });
});

describe("evidence parsing", () => {
  it("accepts known file types up to 5 MB", () => {
    const ok = parseEvidenceRequest({ name: "Chat.PNG", size: 1024, note: "", sha256: null });
    expect(ok?.type).toBe("image/png");
    expect(evidenceTypeFor("agent.log")).toBe("text/plain");
    expect(evidenceTypeFor("virus.exe")).toBeNull();
    expect(
      parseEvidenceRequest({ name: "big.png", size: 6 * 1024 * 1024, note: "", sha256: null }),
    ).toBeNull();
  });

  it("reads saved details and evidence tolerantly", () => {
    expect(readDetails(null)).toEqual({
      resolution: "full_refund",
      resolutionNote: null,
      orderReference: null,
      senderName: null,
      accountLast4: null,
      timeline: [],
      letterSource: null,
    });
    expect(
      readDetails({ resolution: "nope", timeline: [{ date: "bad", text: "x" }] }).timeline,
    ).toEqual([]);
    expect(readEvidence([{ path: "a/b.png", name: "b.png", size: 5 }, "junk"]).length).toBe(1);
  });
});
