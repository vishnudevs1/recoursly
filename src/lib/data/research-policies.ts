import research from "@/data/policies-research.json";

export type ResearchedPolicy = {
  slug: string;
  verifiedOn: string;
  coversAgentErrors: string;
  coversUnauthorizedAgent: string;
  coversMerchantDisputes: string;
  requiresAgentRegistration: boolean | null;
  disputeWindowDays: number | null;
  sourceUrl: string;
  sourceTitle: string;
  appliesTo: string;
  documentDate: string | null;
  keyQuotes: string[];
  notes: string | null;
  agentSpecificSource: string | null;
  researchCaveats: string | null;
};

/** The 20 policies, each read from the institution's own published terms (see the README). */
export const RESEARCH_POLICIES: ResearchedPolicy[] = research as ResearchedPolicy[];

export const RESEARCH_VERIFIED_ON = RESEARCH_POLICIES[0]?.verifiedOn ?? "2026-12-29";
