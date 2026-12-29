import { describe, expect, it } from "vitest";
import { parseCheckParams } from "./check-params";
import {
  asksAboutRegistration,
  buildCheckQuery,
  calculateDeadline,
  evaluateCoverage,
  findCheckReason,
  isPlausiblePurchaseDate,
  normalizeAmount,
  type CheckPolicy,
  type CoverageCheckInput,
} from "./coverage-check";

const policy: CheckPolicy = {
  covers_agent_errors: "yes",
  covers_unauthorized_agent: "partial",
  covers_merchant_disputes_for_agent_buys: "no",
  dispute_window_days: 60,
  requires_agent_registration: false,
};

function check(overrides: Partial<CoverageCheckInput> = {}) {
  return evaluateCoverage({
    institutionName: "Test Bank",
    policy,
    reason: "wrong_item",
    purchaseDate: "2026-12-01",
    today: "2026-12-29",
    ...overrides,
  });
}

describe("calculateDeadline", () => {
  it("counts the window from the purchase date", () => {
    expect(calculateDeadline("2026-12-01", 60, "2026-12-29")).toEqual({
      status: "open",
      date: "2027-01-30",
      daysLeft: 32,
      windowDays: 60,
      urgent: false,
    });
  });

  it("handles month ends and leap years", () => {
    expect(calculateDeadline("2028-01-31", 30, "2028-02-01")).toMatchObject({ date: "2028-03-01" });
    expect(calculateDeadline("2027-01-31", 30, "2027-02-01")).toMatchObject({ date: "2027-03-02" });
  });

  it("marks the last week as urgent and the final day as the last day", () => {
    expect(calculateDeadline("2026-12-01", 30, "2026-12-24")).toMatchObject({
      status: "open",
      daysLeft: 7,
      urgent: true,
    });
    expect(calculateDeadline("2026-12-01", 30, "2026-12-31")).toMatchObject({
      status: "last_day",
      daysLeft: 0,
      urgent: true,
    });
  });

  it("reports a passed deadline with negative days left", () => {
    expect(calculateDeadline("2026-10-01", 60, "2026-12-29")).toMatchObject({
      status: "passed",
      date: "2026-11-30",
      daysLeft: -29,
      urgent: false,
    });
  });

  it("is unknown when the terms state no window or a date is invalid", () => {
    expect(calculateDeadline("2026-12-01", null, "2026-12-29")).toEqual({ status: "unknown" });
    expect(calculateDeadline("2026-02-30", 60, "2026-12-29")).toEqual({ status: "unknown" });
  });
});

describe("evaluateCoverage", () => {
  it("is always unclear for an unverified institution, with no deadline", () => {
    const result = check({ policy: null });
    expect(result.verdict).toBe("unclear");
    expect(result.coverage).toBeNull();
    expect(result.deadline).toEqual({ status: "unknown" });
    expect(result.reasons[0]).toContain("haven't verified Test Bank's terms");
    expect(result.reasons[0]).toContain("check with your bank");
  });

  it("maps each kind of problem to the policy answer that decides it", () => {
    expect(check({ reason: "wrong_item" }).verdict).toBe("likely");
    expect(check({ reason: "overpaid" }).verdict).toBe("likely");
    expect(check({ reason: "duplicate" }).verdict).toBe("likely");
    expect(check({ reason: "unauthorized_by_me" }).verdict).toBe("partial");
    expect(check({ reason: "scam_merchant" }).verdict).toBe("unlikely");
    expect(check({ reason: "subscription_trap" }).verdict).toBe("unlikely");
  });

  it("is unclear when the terms are unclear or the problem isn't one we assess", () => {
    expect(check({ policy: { ...policy, covers_agent_errors: "unclear" } }).verdict).toBe(
      "unclear",
    );
    const other = check({ reason: "other" });
    expect(other.verdict).toBe("unclear");
    expect(other.coverage).toBeNull();
  });

  it("turns a missed dispute window into unlikely and says so first", () => {
    const result = check({ purchaseDate: "2026-10-01" });
    expect(result.verdict).toBe("unlikely");
    expect(result.coverage).toBe("yes");
    expect(result.reasons[0]).toContain("60 days");
    expect(result.reasons[0]).toContain("30 Nov 2026");
  });

  it("keeps the verdict on the last day of the window", () => {
    expect(check({ purchaseDate: "2026-10-30" }).verdict).toBe("likely");
  });

  describe("when the terms require registering the agent", () => {
    const registrationPolicy = { ...policy, requires_agent_registration: true };

    it("is unlikely when the visitor says the agent was not registered", () => {
      const result = check({ policy: registrationPolicy, agentRegistered: "no" });
      expect(result.verdict).toBe("unlikely");
      expect(result.reasons[0]).toContain("wasn't registered");
    });

    it("keeps the verdict and adds a note when registered or unsure", () => {
      const registered = check({ policy: registrationPolicy, agentRegistered: "yes" });
      expect(registered.verdict).toBe("likely");
      expect(registered.reasons.at(-1)).toContain("was registered");

      const unsure = check({ policy: registrationPolicy, agentRegistered: "unsure" });
      expect(unsure.verdict).toBe("likely");
      expect(unsure.reasons.at(-1)).toContain("register your agent first");
    });

    it("never downgrades a purchase the visitor didn't authorize", () => {
      const result = check({
        policy: registrationPolicy,
        reason: "unauthorized_by_me",
        agentRegistered: "no",
      });
      expect(result.verdict).toBe("partial");
      expect(result.reasons.at(-1)).toContain("how that applies");
    });
  });

  it("ignores the registration answer when the terms don't require it", () => {
    expect(check({ agentRegistered: "no" }).verdict).toBe("likely");
    expect(check({ agentRegistered: "no" }).reasons).toHaveLength(1);
  });
});

describe("asksAboutRegistration", () => {
  it("only asks when the terms require registration and the agent caused the problem", () => {
    expect(asksAboutRegistration(true, findCheckReason("duplicate"))).toBe(true);
    expect(asksAboutRegistration(true, findCheckReason("scam_merchant"))).toBe(true);
    expect(asksAboutRegistration(true, findCheckReason("unauthorized_by_me"))).toBe(false);
    expect(asksAboutRegistration(true, findCheckReason("other"))).toBe(false);
    expect(asksAboutRegistration(false, findCheckReason("duplicate"))).toBe(false);
    expect(asksAboutRegistration(null, findCheckReason("duplicate"))).toBe(false);
    expect(asksAboutRegistration(true, undefined)).toBe(false);
  });
});

describe("isPlausiblePurchaseDate", () => {
  it("accepts past dates and up to one day ahead, but nothing further", () => {
    expect(isPlausiblePurchaseDate("2026-12-29", "2026-12-29")).toBe(true);
    expect(isPlausiblePurchaseDate("2026-12-30", "2026-12-29")).toBe(true);
    expect(isPlausiblePurchaseDate("2026-12-31", "2026-12-29")).toBe(false);
    expect(isPlausiblePurchaseDate("1999-12-31", "2026-12-29")).toBe(false);
    expect(isPlausiblePurchaseDate("not-a-date", "2026-12-29")).toBe(false);
  });
});

describe("normalizeAmount", () => {
  it("accepts the ways people type money", () => {
    expect(normalizeAmount("120")).toBe("120");
    expect(normalizeAmount(" 120.5 ")).toBe("120.5");
    expect(normalizeAmount("1,200.50")).toBe("1200.50");
    expect(normalizeAmount("120,50")).toBe("120.50");
    expect(normalizeAmount("1 200")).toBe("1200");
  });

  it("rejects zero, negatives, words and too many decimals", () => {
    for (const bad of ["", "0", "-5", "abc", "12.345", "1.2.3"]) {
      expect(normalizeAmount(bad)).toBeNull();
    }
  });
});

describe("check parameters", () => {
  const valid = {
    bank: "test-bank",
    issue: "overpaid",
    date: "2026-12-01",
    amount: "120.50",
    currency: "USD",
  };

  it("round-trips through the page address", () => {
    const query = buildCheckQuery({
      ...valid,
      issue: "overpaid",
      currency: "USD",
      registered: "no",
    });
    const parsed = parseCheckParams(Object.fromEntries(new URLSearchParams(query)));
    expect(parsed).toEqual({ ...valid, registered: "no" });
  });

  it("uses the first value when a parameter is repeated", () => {
    expect(parseCheckParams({ ...valid, bank: ["test-bank", "other"] })?.bank).toBe("test-bank");
  });

  it("rejects missing or malformed values", () => {
    expect(parseCheckParams({})).toBeNull();
    expect(parseCheckParams({ ...valid, issue: "made_up" })).toBeNull();
    expect(parseCheckParams({ ...valid, date: "2026-02-30" })).toBeNull();
    expect(parseCheckParams({ ...valid, amount: "0" })).toBeNull();
    expect(parseCheckParams({ ...valid, amount: "12.345" })).toBeNull();
    expect(parseCheckParams({ ...valid, amount: "-5" })).toBeNull();
    expect(parseCheckParams({ ...valid, currency: "XXX" })).toBeNull();
    expect(parseCheckParams({ ...valid, bank: "Bad Slug!" })).toBeNull();
    expect(parseCheckParams({ ...valid, registered: "maybe" })).toBeNull();
  });
});
