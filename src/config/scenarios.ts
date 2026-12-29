import type { DisputeReason, PolicyRow } from "@/lib/types";

type CoverageField = keyof Pick<
  PolicyRow,
  "covers_agent_errors" | "covers_unauthorized_agent" | "covers_merchant_disputes_for_agent_buys"
>;

export type Scenario = {
  id: DisputeReason;
  label: string;
  description: string;
  /** Which answer on the policy decides this scenario. */
  policyField: CoverageField;
};

/** A "what went wrong" choice in the coverage check. No policy answer decides "Something else". */
export type CheckReason = Omit<Scenario, "policyField"> & { policyField: CoverageField | null };

/**
 * The "what went wrong" scenarios shown on each bank page, and the policy
 * answer that decides each one. Edit the wording here.
 */
export const SCENARIOS: Scenario[] = [
  {
    id: "wrong_item",
    label: "Wrong item",
    description: "Your agent ordered something different from what you asked for.",
    policyField: "covers_agent_errors",
  },
  {
    id: "overpaid",
    label: "Overpaid",
    description: "Your agent paid more than the price you expected or agreed to.",
    policyField: "covers_agent_errors",
  },
  {
    id: "duplicate",
    label: "Duplicate purchase",
    description: "Your agent bought the same thing more than once.",
    policyField: "covers_agent_errors",
  },
  {
    id: "scam_merchant",
    label: "Scam merchant",
    description: "Your agent paid a seller that turned out to be fake or never delivered.",
    policyField: "covers_merchant_disputes_for_agent_buys",
  },
  {
    id: "subscription_trap",
    label: "Subscription trap",
    description: "Your agent signed you up for a recurring charge you didn't want.",
    policyField: "covers_merchant_disputes_for_agent_buys",
  },
];

/** Every choice in step 2 of "Check my coverage", in the order shown. */
export const CHECK_REASONS: CheckReason[] = [
  ...SCENARIOS,
  {
    id: "unauthorized_by_me",
    label: "I didn't authorize it",
    description:
      "An agent bought something without your permission, or went beyond what you allowed.",
    policyField: "covers_unauthorized_agent",
  },
  {
    id: "other",
    label: "Something else",
    description: "A different problem with a purchase an agent made.",
    policyField: null,
  },
];
