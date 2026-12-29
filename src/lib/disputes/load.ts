import "server-only";
import { z } from "zod";
import { todayDateOnly } from "@/lib/coverage-check";
import { hasPackAccess } from "@/lib/disputes/access";
import { readDetails, readEvidence } from "@/lib/disputes/schema";
import type { DisputeFacts, EvidenceFile } from "@/lib/disputes/types";
import { createAdminClient } from "@/lib/supabase/admin";

/** A saved dispute pack, its facts and its evidence list. Server-side only. */
export type PackRow = {
  id: string;
  user_id: string | null;
  institution_id: string | null;
  agent_used: string | null;
  merchant: string | null;
  amount: number | string | null;
  currency: string | null;
  purchase_date: string | null;
  what_went_wrong: DisputeFacts["reason"];
  description: string | null;
  details: unknown;
  evidence_files: unknown;
  generated_letter: string | null;
  evidence_summary: string | null;
  created_at: string;
  updated_at: string;
};

export type LoadedPack = {
  pack: PackRow;
  facts: DisputeFacts;
  evidence: EvidenceFile[];
};

const uuid = z.uuid();

/** Loads a dispute pack if the visitor is allowed to see it, otherwise null. */
export async function loadPack(id: string): Promise<LoadedPack | null> {
  if (!uuid.safeParse(id).success) return null;
  const supabase = createAdminClient();
  const { data: pack } = await supabase
    .from("disputes")
    .select(
      "id, user_id, institution_id, agent_used, merchant, amount, currency, purchase_date, what_went_wrong, description, details, evidence_files, generated_letter, evidence_summary, created_at, updated_at",
    )
    .eq("id", id)
    .maybeSingle();
  if (!pack) return null;
  if (!(await hasPackAccess(id, pack.user_id))) return null;

  const { data: institution } = pack.institution_id
    ? await supabase
        .from("institutions")
        .select("name, policy:policies (verified, source_title, key_quotes)")
        .eq("id", pack.institution_id)
        .maybeSingle()
    : { data: null };

  const policy = institution?.policy?.verified ? institution.policy : null;
  const facts: DisputeFacts = {
    institutionName: institution?.name ?? "Your bank",
    purchaseDate: pack.purchase_date ?? todayDateOnly(),
    amount: Number(pack.amount ?? 0).toFixed(2),
    currency: pack.currency ?? "USD",
    merchant: pack.merchant ?? "the seller",
    agentUsed: pack.agent_used,
    reason: pack.what_went_wrong,
    description: pack.description ?? "",
    details: readDetails(pack.details),
    terms:
      policy && policy.key_quotes.length > 0
        ? { sourceTitle: policy.source_title ?? "Published terms", quotes: policy.key_quotes }
        : null,
  };
  return { pack: pack as PackRow, facts, evidence: readEvidence(pack.evidence_files) };
}
