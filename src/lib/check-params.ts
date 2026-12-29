import { z } from "zod";
import { COVERAGE_CHECK } from "@/config/coverage-check";
import { CHECK_REASONS } from "@/config/scenarios";
import { AGENT_REGISTERED, isDateOnly, type CheckParams } from "@/lib/coverage-check";
import type { DisputeReason } from "@/lib/types";

const reasonIds = CHECK_REASONS.map((reason) => reason.id) as [DisputeReason, ...DisputeReason[]];

const checkParamsSchema = z.object({
  bank: z
    .string()
    .max(80)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  issue: z.enum(reasonIds),
  date: z.string().refine(isDateOnly),
  amount: z
    .string()
    .regex(/^\d{1,9}(\.\d{1,2})?$/)
    .refine((value) => Number(value) > 0),
  currency: z.enum(COVERAGE_CHECK.currencies),
  registered: z.enum(AGENT_REGISTERED).optional(),
});

type RawParams = Record<string, string | string[] | undefined>;

/**
 * Reads the check's inputs from the page address (never trust it as-is).
 * Returns null when anything is missing or invalid.
 */
export function parseCheckParams(raw: RawParams): CheckParams | null {
  const firstValues = Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  );
  const parsed = checkParamsSchema.safeParse(firstValues);
  return parsed.success ? parsed.data : null;
}
