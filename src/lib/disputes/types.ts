import type { ResolutionId } from "@/config/disputes";
import type { DisputeReason } from "@/lib/types";

/** One uploaded evidence file, as saved in the dispute's evidence_files column. */
export type EvidenceFile = {
  /** Where the file lives in the private storage bucket. */
  path: string;
  name: string;
  size: number;
  type: string;
  /** The customer's own one-line description of the file. */
  note: string;
  /** SHA-256 fingerprint of the file, worked out in the browser before upload. */
  sha256: string | null;
};

export type TimelineEvent = { date: string; text: string };

/** The extra answers from the dispute form, saved in the dispute's details column. */
export type DisputeDetails = {
  resolution: ResolutionId;
  resolutionNote: string | null;
  orderReference: string | null;
  senderName: string | null;
  accountLast4: string | null;
  timeline: TimelineEvent[];
  /** How the current letter was written. */
  letterSource: "ai" | "template" | null;
};

/** Everything the letter and evidence summary are built from. */
export type DisputeFacts = {
  institutionName: string;
  purchaseDate: string;
  amount: string;
  currency: string;
  merchant: string;
  agentUsed: string | null;
  reason: DisputeReason;
  description: string;
  details: DisputeDetails;
  /** Only set when the institution's terms are verified. */
  terms: { sourceTitle: string; quotes: string[] } | null;
};
