/**
 * COVERAGE CHECK CONFIG: settings for the "Check my coverage" tool.
 *
 * The rules that turn a policy into "Likely covered / Partially / Unlikely /
 * Unclear" live in src/lib/coverage-check.ts.
 */
export const COVERAGE_CHECK = {
  /** The deadline is shown as urgent when this many days or fewer are left. */
  urgentWhenDaysLeft: 7,

  /** Currencies offered in the wizard. The first one is the fallback. */
  currencies: ["USD", "EUR", "GBP", "INR", "CAD", "AUD", "SEK", "CHF", "SGD", "AED", "JPY"],

  /** Currency pre-selected from the institution's country. */
  currencyByCountry: {
    US: "USD",
    GB: "GBP",
    IN: "INR",
    SE: "SEK",
    CA: "CAD",
    AU: "AUD",
    CH: "CHF",
    SG: "SGD",
    AE: "AED",
    JP: "JPY",
    DE: "EUR",
    NL: "EUR",
    FR: "EUR",
    ES: "EUR",
    IT: "EUR",
    IE: "EUR",
    AT: "EUR",
    BE: "EUR",
    PT: "EUR",
    FI: "EUR",
  } as Record<string, string>,

  /**
   * Limits on the AI explanation so a free-tier LLM key is not drained.
   * Explanations are also saved and reused, so the same bank and situation
   * is only sent to the LLM once.
   */
  aiExplanation: {
    perVisitorPerHour: 20,
    sitewidePerHour: 60,
  },
} as const;

export type CheckCurrency = (typeof COVERAGE_CHECK.currencies)[number];
