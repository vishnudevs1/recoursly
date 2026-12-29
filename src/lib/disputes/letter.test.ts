import { describe, expect, it } from "vitest";
import {
  composeEvidenceSummary,
  composeLetter,
  extractSummaryParagraph,
  formatLongDate,
  letterWithEnclosures,
  parseLetterDraft,
  tidyParagraphs,
} from "./letter";
import type { DisputeFacts } from "./types";

const facts: DisputeFacts = {
  institutionName: "Test Bank",
  purchaseDate: "2026-12-01",
  amount: "120.50",
  currency: "USD",
  merchant: "Example Shop",
  agentUsed: "ChatGPT",
  reason: "wrong_item",
  description: "I asked my agent to buy black shoes in size 10 and it bought red shoes in size 7.",
  details: {
    resolution: "full_refund",
    resolutionNote: null,
    orderReference: "ORD-1",
    senderName: "Sam Tester",
    accountLast4: "1234",
    timeline: [{ date: "2026-12-03", text: "Emailed the seller, no reply." }],
    letterSource: null,
  },
  terms: {
    sourceTitle: "Test Terms",
    quotes: ["We cover mistakes made by your agent.", "Other quote."],
  },
};

describe("composeLetter", () => {
  it("puts the real transaction details, the chosen quote and the request in the letter", () => {
    const letter = composeLetter(facts, {
      today: "2026-12-29",
      narrative: "I asked my agent for shoes and it bought the wrong ones.",
      quoteIndex: 0,
    });
    expect(letter).toContain("Dear Test Bank disputes team");
    expect(letter).toContain("$120.50");
    expect(letter).toContain("1 December 2026");
    expect(letter).toContain("29 December 2026");
    expect(letter).toContain("ORD-1");
    expect(letter).toContain("ending 1234");
    expect(letter).toContain('Your published terms ("Test Terms") state:');
    expect(letter).toContain('"We cover mistakes made by your agent."');
    expect(letter).toContain("I am asking you to refund the full amount of $120.50.");
    expect(letter).toContain("Sam Tester");
    expect(letter).not.toContain('Test Terms")\n\n');
  });

  it("writes a letter without a quote when the terms are unverified", () => {
    const letter = composeLetter(
      { ...facts, terms: null },
      { today: "2026-12-29", narrative: "My agent messed up.", quoteIndex: null },
    );
    expect(letter).not.toContain("Your published terms");
    expect(letter).toContain("under the terms of my account");
  });

  it("uses the placeholder name when no name was given", () => {
    const letter = composeLetter(
      { ...facts, details: { ...facts.details, senderName: null } },
      { today: "2026-12-29", narrative: "My agent messed up.", quoteIndex: null },
    );
    expect(letter).toContain("[Your full name]");
  });

  it("describes an unauthorized purchase as unauthorized", () => {
    const letter = composeLetter(
      { ...facts, reason: "unauthorized_by_me", agentUsed: null },
      { today: "2026-12-29", narrative: "I never asked for this.", quoteIndex: null },
    );
    expect(letter).toContain("without my authorization");
    expect(letter).toContain("an AI shopping agent without my authorization");
  });
});

describe("parseLetterDraft", () => {
  const good = `QUOTE: 1

NARRATIVE:
I asked my shopping agent to buy a pair of black shoes. It ordered red shoes instead and I could not cancel the order.

SUMMARY:
The customer asked an agent to buy black shoes. The agent ordered red shoes and the order could not be cancelled.`;

  it("reads the quote number, narrative and summary", () => {
    const draft = parseLetterDraft(good, 2);
    expect(draft).not.toBeNull();
    expect(draft!.quoteIndex).toBe(0);
    expect(draft!.narrative).toContain("black shoes");
    expect(draft!.summary).toContain("The customer");
  });

  it("treats quote 0 or an out-of-range number as no quote", () => {
    expect(parseLetterDraft(good.replace("QUOTE: 1", "QUOTE: 0"), 2)!.quoteIndex).toBeNull();
    expect(parseLetterDraft(good.replace("QUOTE: 1", "QUOTE: 9"), 2)!.quoteIndex).toBeNull();
    expect(parseLetterDraft(good.replace("QUOTE: 1", "QUOTE: 1"), 0)!.quoteIndex).toBeNull();
  });

  it("rejects answers that break the format or promise an outcome", () => {
    expect(parseLetterDraft("Here is your letter...", 2)).toBeNull();
    expect(
      parseLetterDraft(
        good.replace("black shoes.", "black shoes and you are guaranteed a refund."),
        2,
      ),
    ).toBeNull();
    expect(
      parseLetterDraft(
        good.replace(/NARRATIVE:[\s\S]*?SUMMARY:/, "NARRATIVE:\ntoo short\n\nSUMMARY:"),
        2,
      ),
    ).toBeNull();
  });
});

describe("evidence summary", () => {
  it("lists the transaction, the timeline and the attachments", () => {
    const summary = composeEvidenceSummary(facts, {
      today: "2026-12-29",
      summary: "The agent ordered the wrong item.",
      evidence: [{ name: "chat.png", note: "Chat log", sha256: "a".repeat(64) }],
    });
    expect(summary).toContain("EVIDENCE SUMMARY");
    expect(summary).toContain("Seller: Example Shop");
    expect(summary).toContain("- 1 December 2026: Purchase of $120.50 from Example Shop");
    expect(summary).toContain("- 3 December 2026: Emailed the seller, no reply.");
    expect(summary).toContain("- 29 December 2026: Dispute pack prepared.");
    expect(summary).toContain("1. chat.png - Chat log (fingerprint aaaaaaaaaaaaaaaa...)");
    expect(summary).toContain("not legal or financial advice");
  });

  it("round-trips the what-happened paragraph", () => {
    const summary = composeEvidenceSummary(facts, {
      today: "2026-12-29",
      summary: "The agent ordered the wrong item.",
      evidence: [],
    });
    expect(extractSummaryParagraph(summary, "fallback")).toBe("The agent ordered the wrong item.");
    expect(extractSummaryParagraph(null, "fallback")).toBe("fallback");
  });

  it("adds the enclosures to the end of the letter only when there are files", () => {
    expect(letterWithEnclosures("Letter text.", [])).toBe("Letter text.");
    expect(letterWithEnclosures("Letter text.", [{ name: "a.png", note: "" }])).toBe(
      "Letter text.\n\nEnclosures:\n1. a.png",
    );
  });
});

describe("helpers", () => {
  it("formats long dates and tidies paragraphs", () => {
    expect(formatLongDate("2026-12-01")).toBe("1 December 2026");
    expect(tidyParagraphs("  one   two \n\n\n three  ")).toBe("one two\n\nthree");
  });
});
