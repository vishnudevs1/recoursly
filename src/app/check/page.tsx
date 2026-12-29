import { Suspense } from "react";
import type { Metadata } from "next";
import { CheckWizard } from "@/components/check/check-wizard";
import { Disclaimer } from "@/components/disclaimer";
import { SetupNotice } from "@/components/setup-notice";
import { Skeleton } from "@/components/ui/skeleton";
import { getScorecard } from "@/lib/data/scorecard";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: "Check my coverage",
  description:
    "Three quick questions: your bank or card, what went wrong and when. Get a plain answer on whether an AI agent's purchase is likely covered, and your dispute deadline.",
};

export default async function CheckPage() {
  if (!isSupabaseConfigured()) return <SetupNotice />;

  const entries = await getScorecard();
  const institutions = entries.map(({ institution, policy }) => ({
    slug: institution.slug,
    name: institution.name,
    type: institution.type,
    country: institution.country,
    logoUrl: institution.logo_url,
    verified: Boolean(policy),
    requiresRegistration: policy?.requires_agent_registration === true,
  }));

  return (
    <div className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="text-4xl font-extrabold sm:text-5xl">Check my coverage</h1>
      <p className="mt-3 text-base leading-relaxed text-muted-foreground sm:text-lg">
        Three quick questions. You&apos;ll get a plain answer and your dispute deadline. Nothing you
        enter is saved.
      </p>

      <div className="mt-6">
        {institutions.length === 0 ? (
          <div className="rounded-2xl border border-dashed bg-card p-8 text-center">
            <p className="font-heading text-lg font-bold">No institutions yet</p>
            <p className="mt-1 text-sm text-muted-foreground">
              The database is empty. Run the seed step from the README to load the starter list.
            </p>
          </div>
        ) : (
          // The wizard reads the page address (for pre-filled answers), which only exists in the browser.
          <Suspense fallback={<Skeleton className="h-[34rem] rounded-2xl" />}>
            <CheckWizard institutions={institutions} />
          </Suspense>
        )}
      </div>

      <Disclaimer className="mt-6" />
    </div>
  );
}
