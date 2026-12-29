import type { Database } from "@/lib/database.types";

export type CoverageLevel = Database["public"]["Enums"]["coverage_level"];
export type InstitutionType = Database["public"]["Enums"]["institution_type"];
export type SubmissionStatus = Database["public"]["Enums"]["submission_status"];
export type DisputeReason = Database["public"]["Enums"]["dispute_reason"];

export type InstitutionRow = Database["public"]["Tables"]["institutions"]["Row"];
export type PolicyRow = Database["public"]["Tables"]["policies"]["Row"];
export type SubmissionRow = Database["public"]["Tables"]["submissions"]["Row"];

export const COVERAGE_LEVELS = ["yes", "partial", "no", "unclear"] as const satisfies readonly CoverageLevel[];

export const INSTITUTION_TYPES = [
  "bank",
  "card_network",
  "card",
  "wallet",
  "bnpl",
] as const satisfies readonly InstitutionType[];
