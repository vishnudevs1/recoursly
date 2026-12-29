import type { Metadata } from "next";
import { Disclaimer } from "@/components/disclaimer";
import { ScorecardTable } from "@/components/scorecard-table";
import { SetupNotice } from "@/components/setup-notice";
import { SCORING } from "@/config/scoring";
import { getScorecard } from "@/lib/data/scorecard";
import { isSupabaseConfigured } from "@/lib/env";
import type { ScorecardRow } from "@/lib/scorecard-filter";

export const metadata: Metadata = {
  title: "Scorecard",
  description:
    "Banks, cards and wallets graded A to F on how well they protect you from AI-agent purchase mistakes. Every grade links to the source terms.",
};

const WEIGHT_LABELS: Record<keyof typeof SCORING.weights, string> = {
  coversAgentErrors: "Covers your agent's mistakes (wrong item, overpaid, duplicate)",
  coversUnauthorizedAgent: "Covers agent purchases you didn't authorize",
  coversMerchantDisputes: "Covers merchant disputes on agent purchases (scams, subscription traps)",
  disputeWindow: "How long you have to raise a dispute",
  noAgentRegistration: "No need to register your agent first",
};

export default async function ScorecardPage() {
  if (!isSupabaseConfigured()) return <SetupNotice />;

  const entries = await getScorecard();
  const rows: ScorecardRow[] = entries.map(({ institution, policy, score }) => ({
    slug: institution.slug,
    name: institution.name,
    type: institution.type,
    country: institution.country,
    logoUrl: institution.logo_url,
    grade: score?.grade ?? null,
    score: score?.score ?? null,
    lastVerifiedAt: policy?.last_verified_at ?? null,
  }));

  const totalWeight = Object.values(SCORING.weights).reduce((sum, weight) => sum + weight, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="text-4xl font-extrabold sm:text-5xl">The scorecard</h1>
      <p className="mt-3 max-w-2xl text-muted-foreground">
        How well does each bank, card and wallet protect you when an AI agent gets a purchase
        wrong? Grades only appear once we have checked the published terms. Everything else is
        marked &quot;Not yet verified&quot;.
      </p>

      <div className="mt-8">
        <ScorecardTable rows={rows} />
      </div>

      <section className="mt-12 rounded-2xl border bg-card p-5 sm:p-6" id="how-we-grade">
        <h2 className="text-2xl font-bold">How we grade</h2>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Each verified policy earns points out of 100 across five factors, then gets a letter.
        </p>
        <div className="mt-5 grid gap-6 md:grid-cols-[2fr_1fr]">
          <ul className="space-y-2 text-sm">
            {(Object.keys(SCORING.weights) as (keyof typeof SCORING.weights)[]).map((key) => (
              <li key={key} className="flex items-baseline justify-between gap-4 border-b pb-2">
                <span>{WEIGHT_LABELS[key]}</span>
                <span className="font-mono font-semibold">
                  {Math.round((SCORING.weights[key] / totalWeight) * 100)}%
                </span>
              </li>
            ))}
          </ul>
          <ul className="space-y-2 text-sm">
            {SCORING.grades.map((g, index) => (
              <li key={g.grade} className="flex items-baseline justify-between gap-4 border-b pb-2">
                <span className="font-heading text-base font-bold">Grade {g.grade}</span>
                <span className="font-mono text-muted-foreground">
                  {g.minScore} to {index === 0 ? 100 : SCORING.grades[index - 1].minScore - 1}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Disclaimer className="mt-6" />
    </div>
  );
}
