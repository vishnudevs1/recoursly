import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { FileQuestion } from "lucide-react";
import { DisputeView } from "@/components/dispute/dispute-view";
import { Disclaimer } from "@/components/disclaimer";
import { SetupNotice } from "@/components/setup-notice";
import { Skeleton } from "@/components/ui/skeleton";
import { findCheckReason, formatMoney, todayDateOnly } from "@/lib/coverage-check";
import { composeEvidenceSummary, extractSummaryParagraph } from "@/lib/disputes/letter";
import { writeDisputeTexts } from "@/lib/disputes/generate";
import { loadPack } from "@/lib/disputes/load";
import { isSupabaseConfigured } from "@/lib/env";
import { formatDate } from "@/lib/labels";

export const metadata: Metadata = {
  title: "Your dispute pack",
  robots: { index: false, follow: false },
};

type Props = PageProps<"/dispute/[id]">;

export default function DisputePage({ params }: Props) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<Skeleton className="h-[36rem] rounded-2xl" />}>
        <DisputeDetails params={params} />
      </Suspense>
    </div>
  );
}

async function DisputeDetails({ params }: Pick<Props, "params">) {
  if (!isSupabaseConfigured()) return <SetupNotice />;
  const { id } = await params;
  const loaded = await loadPack(id);
  if (!loaded) {
    return (
      <div className="rounded-2xl border bg-card p-6 text-center sm:p-10">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-muted text-muted-foreground">
          <FileQuestion className="size-6" aria-hidden />
        </span>
        <h1 className="mt-4 text-2xl font-extrabold">We can&apos;t open this dispute pack</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          Dispute packs open only in the browser that created them. If you made this one somewhere
          else, start a new pack on that device, or sign in with the same account.
        </p>
        <Link
          href="/dispute/new"
          className="mt-5 inline-flex h-11 items-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary/85"
        >
          Start a new dispute pack
        </Link>
      </div>
    );
  }

  const { pack, facts, evidence } = loaded;
  const reason = findCheckReason(facts.reason);

  // The letter is saved; the evidence summary is rebuilt each time so that the
  // attachments list and timeline are always current.
  let letter = pack.generated_letter;
  if (!letter) {
    const written = await writeDisputeTexts(facts, evidence);
    letter = written.letter;
  }
  const summary = composeEvidenceSummary(facts, {
    today: todayDateOnly(),
    summary: extractSummaryParagraph(pack.evidence_summary, facts.description),
    evidence,
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-3xl font-extrabold sm:text-4xl">Your dispute pack</h1>
        <p className="mt-2 text-sm text-muted-foreground sm:text-base">
          {facts.institutionName} · {reason.label} · {formatMoney(facts.amount, facts.currency)} ·{" "}
          {formatDate(facts.purchaseDate)}
        </p>
      </div>

      <DisputeView
        id={pack.id}
        institutionName={facts.institutionName}
        letter={letter}
        summary={summary}
        letterSource={facts.details.letterSource}
        evidence={evidence}
        termsSourceTitle={facts.terms?.sourceTitle ?? null}
      />

      <Disclaimer />
    </div>
  );
}
