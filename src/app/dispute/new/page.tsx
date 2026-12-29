import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Hammer } from "lucide-react";
import { Disclaimer } from "@/components/disclaimer";

export const metadata: Metadata = {
  title: "Start a dispute pack",
  robots: { index: false, follow: false },
};

/** Placeholder until the dispute-pack generator is built in Phase 3. */
export default function NewDisputePage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <div className="rounded-2xl border bg-card p-6 text-center sm:p-10">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-ink text-brand">
          <Hammer className="size-6" aria-hidden />
        </span>
        <h1 className="mt-5 text-3xl font-extrabold">Dispute packs are coming next</h1>
        <p className="mx-auto mt-3 max-w-md text-muted-foreground">
          Soon this page will turn your details and evidence into a ready-to-send dispute letter.
          Until then, contact your bank or card issuer directly and keep your order confirmation,
          agent chat log and screenshots together.
        </p>
        <Link
          href="/check"
          className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary/85"
        >
          <ArrowLeft className="size-4" aria-hidden />
          Back to the coverage check
        </Link>
      </div>
      <Disclaimer className="mt-6" />
    </div>
  );
}
