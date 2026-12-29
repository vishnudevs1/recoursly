import { COVERAGE_CHECK, type CheckCurrency } from "@/config/coverage-check";
import { CHECK_REASONS, type CheckReason } from "@/config/scenarios";
import { formatDate, UNCLEAR_ADVICE } from "@/lib/labels";
import type { CoverageLevel, DisputeReason, PolicyRow } from "@/lib/types";

/**
 * The logic behind "Check my coverage". No AI is involved here: the answer
 * comes only from the verified policy and what the visitor entered.
 */

export type Verdict = "likely" | "partial" | "unlikely" | "unclear";

export const VERDICT_LABELS: Record<Verdict, string> = {
  likely: "Likely covered",
  partial: "Partially covered",
  unlikely: "Unlikely to be covered",
  unclear: "Unclear",
};

export const AGENT_REGISTERED = ["yes", "no", "unsure"] as const;
export type AgentRegistered = (typeof AGENT_REGISTERED)[number];
export const AGENT_REGISTERED_LABELS: Record<AgentRegistered, string> = {
  yes: "Yes",
  no: "No",
  unsure: "Not sure",
};

export type CheckPolicy = Pick<
  PolicyRow,
  | "covers_agent_errors"
  | "covers_unauthorized_agent"
  | "covers_merchant_disputes_for_agent_buys"
  | "dispute_window_days"
  | "requires_agent_registration"
>;

// ---------------------------------------------------------------------------
// Dates. Everything is a plain calendar date ("2026-12-29"), never a time.
// ---------------------------------------------------------------------------

const DAY_MS = 86_400_000;
const EARLIEST_PURCHASE = "2000-01-01";

/** Turns "2026-12-29" into a day number, or null when it is not a real date. */
function toDayNumber(value: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const ms = Date.UTC(year, month - 1, day);
  const date = new Date(ms);
  const real =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return real ? ms / DAY_MS : null;
}

function fromDayNumber(dayNumber: number): string {
  return new Date(dayNumber * DAY_MS).toISOString().slice(0, 10);
}

export function isDateOnly(value: string): boolean {
  return toDayNumber(value) !== null;
}

/** Today's date in UTC, as "2026-12-29". */
export function todayDateOnly(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

/**
 * A purchase date is accepted from the year 2000 up to tomorrow. Tomorrow is
 * allowed because the visitor's local date can be a day ahead of the server's.
 */
export function isPlausiblePurchaseDate(purchaseDate: string, today: string): boolean {
  const purchase = toDayNumber(purchaseDate);
  const now = toDayNumber(today);
  const earliest = toDayNumber(EARLIEST_PURCHASE)!;
  return purchase !== null && now !== null && purchase >= earliest && purchase <= now + 1;
}

// ---------------------------------------------------------------------------
// Deadline calculator
// ---------------------------------------------------------------------------

export type Deadline =
  /** The terms are unverified or do not state a dispute window. */
  | { status: "unknown" }
  | {
      status: "open" | "last_day" | "passed";
      /** Last day to raise the dispute, counted from the purchase date. */
      date: string;
      /** Negative once the deadline has passed. */
      daysLeft: number;
      windowDays: number;
      urgent: boolean;
    };

export function calculateDeadline(
  purchaseDate: string,
  windowDays: number | null,
  today: string,
): Deadline {
  const purchase = toDayNumber(purchaseDate);
  const now = toDayNumber(today);
  if (windowDays === null || purchase === null || now === null) return { status: "unknown" };

  const deadline = purchase + windowDays;
  const daysLeft = deadline - now;
  return {
    status: daysLeft < 0 ? "passed" : daysLeft === 0 ? "last_day" : "open",
    date: fromDayNumber(deadline),
    daysLeft,
    windowDays,
    urgent: daysLeft >= 0 && daysLeft <= COVERAGE_CHECK.urgentWhenDaysLeft,
  };
}

// ---------------------------------------------------------------------------
// Verdict
// ---------------------------------------------------------------------------

const VERDICT_FOR_COVERAGE: Record<CoverageLevel, Verdict> = {
  yes: "likely",
  partial: "partial",
  no: "unlikely",
  unclear: "unclear",
};

/** How each policy answer is described in a sentence. */
const TOPICS: Record<NonNullable<CheckReason["policyField"]>, string> = {
  covers_agent_errors:
    "mistakes made by your own AI agent, such as a wrong item, an overpayment or a duplicate order",
  covers_unauthorized_agent: "agent purchases you didn't authorize",
  covers_merchant_disputes_for_agent_buys:
    "merchant problems on agent purchases, such as scam sellers and unwanted subscriptions",
};

export type CoverageCheckInput = {
  institutionName: string;
  /** null means the institution's terms are not verified yet. */
  policy: CheckPolicy | null;
  reason: DisputeReason;
  purchaseDate: string;
  today: string;
  agentRegistered?: AgentRegistered;
};

export type CoverageCheckResult = {
  verdict: Verdict;
  /** The policy answer the verdict started from. null when unverified or no answer applies. */
  coverage: CoverageLevel | null;
  /** Plain-English reasons, the deciding one first. */
  reasons: string[];
  deadline: Deadline;
};

export function findCheckReason(id: DisputeReason): CheckReason {
  return (
    CHECK_REASONS.find((reason) => reason.id === id) ?? CHECK_REASONS[CHECK_REASONS.length - 1]
  );
}

/** Registration only matters when the verified terms require it and the agent caused the problem. */
export function asksAboutRegistration(
  requiresRegistration: boolean | null | undefined,
  reason: CheckReason | undefined,
): boolean {
  return Boolean(
    requiresRegistration &&
    reason?.policyField &&
    reason.policyField !== "covers_unauthorized_agent",
  );
}

export function evaluateCoverage(input: CoverageCheckInput): CoverageCheckResult {
  const { institutionName: name, policy, purchaseDate, today, agentRegistered } = input;

  // Rule 1: never guess. Unverified terms always give "Unclear".
  if (!policy) {
    return {
      verdict: "unclear",
      coverage: null,
      reasons: [
        `We haven't verified ${name}'s terms yet, so we can't say what they cover. ${UNCLEAR_ADVICE}`,
      ],
      deadline: { status: "unknown" },
    };
  }

  const deadline = calculateDeadline(purchaseDate, policy.dispute_window_days, today);
  const field = findCheckReason(input.reason).policyField;
  const coverage = field ? policy[field] : null;

  // Rule 2: start from the verified answer for this kind of problem.
  let verdict: Verdict = coverage ? VERDICT_FOR_COVERAGE[coverage] : "unclear";
  const baseReason = !field
    ? `We can only assess the situations listed in the check, and this one isn't among them. ${UNCLEAR_ADVICE}`
    : coverage === "yes"
      ? `${name}'s terms cover ${TOPICS[field]}.`
      : coverage === "partial"
        ? `${name}'s terms give only partial or conditional cover for ${TOPICS[field]}. The quotes below show the limits.`
        : coverage === "no"
          ? `${name}'s terms do not cover ${TOPICS[field]}.`
          : `${name}'s terms don't clearly say whether they cover ${TOPICS[field]}. ${UNCLEAR_ADVICE}`;

  const deciding: string[] = [];
  const notes: string[] = [];

  // Rule 3: a missed dispute window makes cover unlikely, whatever the terms say.
  if (deadline.status === "passed") {
    verdict = "unlikely";
    deciding.push(
      `${name}'s terms give ${deadline.windowDays} days from the purchase to raise a dispute, and that window ended on ${formatDate(deadline.date)}.`,
    );
  }

  // Rule 4: some terms only protect agents that were registered first.
  if (policy.requires_agent_registration && field) {
    if (field === "covers_unauthorized_agent") {
      // We can't tell how registration applies to a purchase nobody authorized, so it stays a note.
      notes.push(
        `${name}'s terms require agents to be registered. Ask ${name} how that applies to a purchase you didn't authorize.`,
      );
    } else if (agentRegistered === "no") {
      const line = `${name}'s terms require you to register your agent first, and you told us this agent wasn't registered.`;
      if (verdict === "likely" || verdict === "partial") {
        verdict = "unlikely";
        deciding.push(line);
      } else {
        notes.push(line);
      }
    } else if (agentRegistered === "yes") {
      notes.push(`You told us the agent was registered with ${name}, which its terms require.`);
    } else {
      notes.push(
        `${name}'s terms require you to register your agent first. If this agent wasn't registered before the purchase, cover is unlikely.`,
      );
    }
  }

  return { verdict, coverage, reasons: [...deciding, baseReason, ...notes], deadline };
}

// ---------------------------------------------------------------------------
// The check's inputs travel in the page address, so a result can be reloaded,
// edited or carried into a dispute pack. Nothing is saved on the server.
// ---------------------------------------------------------------------------

export type CheckParams = {
  bank: string;
  issue: DisputeReason;
  date: string;
  /** A plain number with up to two decimals, such as "120.50". */
  amount: string;
  currency: CheckCurrency;
  registered?: AgentRegistered;
};

/** Accepts "120", "120.5", "1,200.50" or "120,50" and returns a plain number such as "1200.50", or null. */
export function normalizeAmount(input: string): string | null {
  let value = input.trim().replace(/\s/g, "");
  if (/^\d+,\d{1,2}$/.test(value)) value = value.replace(",", ".");
  else value = value.replace(/,/g, "");
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(value) || Number(value) <= 0) return null;
  return value;
}

export function buildCheckQuery(params: Partial<CheckParams>): string {
  const query = new URLSearchParams();
  for (const key of ["bank", "issue", "date", "amount", "currency", "registered"] as const) {
    const value = params[key];
    if (value) query.set(key, value);
  }
  return query.toString();
}

export function formatMoney(amount: string, currency: string): string {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).format(Number(amount));
  } catch {
    return `${amount} ${currency}`;
  }
}
