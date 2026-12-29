import { SCORING } from "@/config/scoring";
import type { CoverageLevel } from "@/lib/types";

export type Grade = (typeof SCORING.grades)[number]["grade"];

export type ScoreInput = {
  covers_agent_errors: CoverageLevel;
  covers_unauthorized_agent: CoverageLevel;
  covers_merchant_disputes_for_agent_buys: CoverageLevel;
  dispute_window_days: number | null;
  requires_agent_registration: boolean | null;
};

export type ScorePart = {
  key: keyof typeof SCORING.weights;
  label: string;
  earned: number;
  max: number;
};

export type ScoreResult = {
  score: number;
  grade: Grade;
  parts: ScorePart[];
};

export function gradeForScore(score: number): Grade {
  const match = SCORING.grades.find((g) => score >= g.minScore);
  return (match ?? SCORING.grades[SCORING.grades.length - 1]).grade;
}

function disputeWindowShare(days: number | null): number {
  if (days === null) return SCORING.disputeWindow.unknownPoints;
  return Math.min(Math.max(days, 0) / SCORING.disputeWindow.fullMarksAtDays, 1);
}

function registrationShare(required: boolean | null): number {
  if (required === null) return SCORING.agentRegistration.unknown;
  return required ? SCORING.agentRegistration.required : SCORING.agentRegistration.notRequired;
}

export function scorePolicy(policy: ScoreInput): ScoreResult {
  const { weights, coveragePoints } = SCORING;
  const totalWeight = Object.values(weights).reduce((sum, w) => sum + w, 0);
  const scale = totalWeight > 0 ? 100 / totalWeight : 0;

  const shares: { key: ScorePart["key"]; label: string; share: number }[] = [
    {
      key: "coversAgentErrors",
      label: "Covers your agent's mistakes",
      share: coveragePoints[policy.covers_agent_errors],
    },
    {
      key: "coversUnauthorizedAgent",
      label: "Covers agent purchases you didn't authorize",
      share: coveragePoints[policy.covers_unauthorized_agent],
    },
    {
      key: "coversMerchantDisputes",
      label: "Covers merchant disputes on agent purchases",
      share: coveragePoints[policy.covers_merchant_disputes_for_agent_buys],
    },
    {
      key: "disputeWindow",
      label: "Length of the dispute window",
      share: disputeWindowShare(policy.dispute_window_days),
    },
    {
      key: "noAgentRegistration",
      label: "No need to register your agent first",
      share: registrationShare(policy.requires_agent_registration),
    },
  ];

  const parts = shares.map(({ key, label, share }) => ({
    key,
    label,
    earned: Math.round(weights[key] * share * scale * 10) / 10,
    max: Math.round(weights[key] * scale * 10) / 10,
  }));

  const exact = shares.reduce((sum, { key, share }) => sum + weights[key] * share * scale, 0);
  const score = Math.round(exact);

  return { score, grade: gradeForScore(score), parts };
}
