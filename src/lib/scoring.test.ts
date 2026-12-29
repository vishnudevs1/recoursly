import { describe, expect, it } from "vitest";
import { SCORING } from "@/config/scoring";
import { gradeForScore, scorePolicy, type ScoreInput } from "@/lib/scoring";

const best: ScoreInput = {
  covers_agent_errors: "yes",
  covers_unauthorized_agent: "yes",
  covers_merchant_disputes_for_agent_buys: "yes",
  dispute_window_days: SCORING.disputeWindow.fullMarksAtDays,
  requires_agent_registration: false,
};

const worst: ScoreInput = {
  covers_agent_errors: "no",
  covers_unauthorized_agent: "no",
  covers_merchant_disputes_for_agent_buys: "no",
  dispute_window_days: 0,
  requires_agent_registration: true,
};

describe("scorePolicy", () => {
  it("gives 100 and the top grade to the best possible policy", () => {
    const result = scorePolicy(best);
    expect(result.score).toBe(100);
    expect(result.grade).toBe(SCORING.grades[0].grade);
  });

  it("gives 0 and the bottom grade to the worst possible policy", () => {
    const result = scorePolicy(worst);
    expect(result.score).toBe(0);
    expect(result.grade).toBe(SCORING.grades.at(-1)!.grade);
  });

  it("scores a policy where everything is unclear as a low grade, never as covered", () => {
    const result = scorePolicy({
      covers_agent_errors: "unclear",
      covers_unauthorized_agent: "unclear",
      covers_merchant_disputes_for_agent_buys: "unclear",
      dispute_window_days: null,
      requires_agent_registration: null,
    });
    expect(result.score).toBeLessThan(40);
    expect(result.grade).toBe("F");
  });

  it("does not reward dispute windows beyond the full-marks length", () => {
    const longer = scorePolicy({ ...best, dispute_window_days: 2000 });
    expect(longer.score).toBe(100);
  });

  it("scores a shorter dispute window lower than a longer one", () => {
    const short = scorePolicy({ ...best, dispute_window_days: 30 });
    const long = scorePolicy({ ...best, dispute_window_days: 90 });
    expect(short.score).toBeLessThan(long.score);
  });

  it("ranks partial cover between no cover and full cover", () => {
    const partial = scorePolicy({ ...best, covers_agent_errors: "partial" });
    const none = scorePolicy({ ...best, covers_agent_errors: "no" });
    expect(partial.score).toBeLessThan(100);
    expect(partial.score).toBeGreaterThan(none.score);
  });

  it("returns a breakdown whose parts add up to the score", () => {
    const result = scorePolicy({ ...best, covers_unauthorized_agent: "partial", dispute_window_days: 60 });
    const earned = result.parts.reduce((sum, part) => sum + part.earned, 0);
    const max = result.parts.reduce((sum, part) => sum + part.max, 0);
    expect(Math.round(earned)).toBe(result.score);
    expect(Math.round(max)).toBe(100);
  });
});

describe("gradeForScore", () => {
  it("uses each grade's minimum score as the boundary", () => {
    for (const { grade, minScore } of SCORING.grades) {
      expect(gradeForScore(minScore)).toBe(grade);
    }
    expect(gradeForScore(100)).toBe("A");
    expect(gradeForScore(0)).toBe("F");
  });

  it("drops to the next grade just below a boundary", () => {
    const [top, second] = SCORING.grades;
    expect(gradeForScore(top.minScore - 1)).toBe(second.grade);
  });
});
