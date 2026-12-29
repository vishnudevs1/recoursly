import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Hammer } from "lucide-react";
import { Disclaimer } from "@/components/disclaimer";

export const metadata: Metadata = {
  title: "Check my coverage",
};

/** Placeholder until the coverage-check wizard is built in Phase 2. */
export default function CheckPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <div className="rounded-2xl border bg-card p-6 text-center sm:p-10">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-ink text-brand">
          <Hammer className="size-6" aria-hidden />
        </span>
        <h1 className="mt-5 text-3xl font-extrabold">The coverage check is coming next</h1>
        <p className="mx-auto mt-3 max-w-md text-muted-foreground">
          Soon you&apos;ll be able to pick your bank, say what went wrong and get a plain answer
          with your dispute deadline. Until then, look your bank up on the scorecard.
        </p>
        <Link
          href="/scorecard"
          className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary/85"
        >
          Open the scorecard
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </div>
      <Disclaimer className="mt-6" />
    </div>
  );
}
