/**
 * DISPUTE PACK CONFIG: settings for the dispute letter and evidence uploads.
 *
 * The wording of the letter lives in src/lib/disputes/letter.ts and the AI's
 * instructions in src/prompts/dispute-letter.ts.
 */
export const DISPUTES = {
  evidence: {
    /** Name of the private Supabase Storage folder ("bucket"). The site creates it on first use. */
    bucket: "evidence",
    maxFiles: 6,
    maxFileBytes: 5 * 1024 * 1024,
    /** File endings people may attach, and the type each is stored as. */
    types: {
      png: "image/png",
      jpg: "image/jpeg",
      jpeg: "image/jpeg",
      webp: "image/webp",
      gif: "image/gif",
      pdf: "application/pdf",
      txt: "text/plain",
      log: "text/plain",
      md: "text/plain",
      json: "text/plain",
      csv: "text/plain",
    } as Record<string, string>,
    /** How long a "View" link to an evidence file works. */
    linkLifetimeSeconds: 3600,
  },

  /** Most dated events a person can add to their timeline. */
  maxTimelineEvents: 8,

  /** Limits that keep the free tiers from being drained. */
  limits: {
    newPacksPerVisitorPerHour: 5,
    rewritesPerVisitorPerHour: 10,
    uploadsPerVisitorPerHour: 40,
    aiLettersSitewidePerHour: 60,
  },

  /**
   * What the customer can ask the bank to do. "request" finishes the sentence
   * "I am asking you to ...". {amount} is replaced with the amount charged.
   */
  resolutions: [
    { id: "full_refund", label: "A full refund", request: "refund the full amount of {amount}" },
    {
      id: "partial_refund",
      label: "A partial refund",
      request: "refund the part of this charge that I am disputing",
    },
    {
      id: "reverse_duplicate",
      label: "Reverse the duplicate charge",
      request: "reverse the duplicate charge of {amount}",
    },
    {
      id: "cancel_and_refund",
      label: "Stop the recurring charge and refund it",
      request: "stop any further charges from this merchant and refund {amount}",
    },
    { id: "other", label: "Something else", request: "" },
  ],
} as const;

export type ResolutionId = (typeof DISPUTES.resolutions)[number]["id"];
export const RESOLUTION_IDS = DISPUTES.resolutions.map((item) => item.id) as [
  ResolutionId,
  ...ResolutionId[],
];
