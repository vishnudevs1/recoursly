/**
 * SCORING CONFIG: the one file to edit when you want to change how grades work.
 *
 * How a score is built (0 to 100):
 *   1. Each factor below earns between 0% and 100% of its weight.
 *   2. The earned weights are added up and scaled to 0-100.
 *   3. The total is turned into a letter grade using `grades`.
 *
 * Only VERIFIED policies get a score. Unverified institutions show
 * "Not yet verified" instead of a grade.
 */
export const SCORING = {
  /** How much each factor matters. They do not have to add up to 100. */
  weights: {
    coversAgentErrors: 35,
    coversUnauthorizedAgent: 30,
    coversMerchantDisputes: 20,
    disputeWindow: 10,
    noAgentRegistration: 5,
  },

  /** Share of the weight earned for each coverage answer (1 = all of it). */
  coveragePoints: {
    yes: 1,
    partial: 0.5,
    unclear: 0.25,
    no: 0,
  },

  disputeWindow: {
    /** A dispute window this long (or longer) earns full marks. Shorter windows earn proportionally less. */
    fullMarksAtDays: 120,
    /** Share earned when the terms do not state a window. */
    unknownPoints: 0.25,
  },

  /** Share earned depending on whether you must register your AI agent with the institution first. */
  agentRegistration: {
    notRequired: 1,
    unknown: 0.5,
    required: 0,
  },

  /** Lowest score for each grade, highest grade first. */
  grades: [
    { grade: "A", minScore: 85 },
    { grade: "B", minScore: 70 },
    { grade: "C", minScore: 55 },
    { grade: "D", minScore: 40 },
    { grade: "F", minScore: 0 },
  ],
} as const;
