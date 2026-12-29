import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { DisputeForm } from "@/components/dispute/dispute-form";
import { Disclaimer } from "@/components/disclaimer";
import { SetupNotice } from "@/components/setup-notice";
import { Skeleton } from "@/components/ui/skeleton";
import { getScorecard } from "@/lib/data/scorecard";
import { isSupabaseConfigured } from "@/lib/env";

export const metadata: Metadata = {
  title: "Start a dispute pack",
  description:
    "Turn your AI agent purchase details and evidence into a ready-to-send dispute letter and a one-page evidence summary.",
  robots: { index: false, follow: false },
};

type Props = PageProps<"/dispute/new">;

export default function NewDisputePage({ searchParams }: Props) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      <Link
        href="/check"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Coverage check
      </Link>
      <h1 className="mt-3 text-4xl font-extrabold sm:text-5xl">Start a dispute pack</h1>
      <p className="mt-3 text-base leading-relaxed text-muted-foreground sm:text-lg">
        Answer a few questions about the purchase. We&apos;ll write a polite dispute letter to your
        bank and a one-page evidence summary you can attach. Nothing is sent to your bank by us.
      </p>
      <div className="mt-6">
        <Suspense fallback={<Skeleton className="h-[40rem] rounded-2xl" />}>
          <DisputeFormLoader searchParams={searchParams} />
        </Suspense>
      </div>
      <Disclaimer className="mt-6" />
    </div>
  );
}

async function DisputeFormLoader({ searchParams }: Pick<Props, "searchParams">) {
  if (!isSupabaseConfigured()) return <SetupNotice />;
  const [params, entries] = await Promise.all([searchParams, getScorecard()]);
  if (entries.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed bg-card p-8 text-center">
        <p className="font-heading text-lg font-bold">No institutions yet</p>
        <p className="mt-1 text-sm text-muted-foreground">
          The database is empty. Run the seed step from the README to load the starter list.
        </p>
      </div>
    );
  }

  const institutions = entries.map(({ institution }) => ({
    slug: institution.slug,
    name: institution.name,
    country: institution.country,
    logoUrl: institution.logo_url,
  }));
  const first = (name: string) => {
    const value = params[name];
    return (Array.isArray(value) ? value[0] : value) ?? "";
  };

  return (
    <DisputeForm
      institutions={institutions}
      prefill={{
        bank: first("bank"),
        issue: first("issue"),
        date: first("date"),
        amount: first("amount"),
        currency: first("currency"),
        registered: first("registered"),
      }}
    />
  );
}
