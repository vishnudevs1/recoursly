import Link from "next/link";
import { Download } from "lucide-react";
import { ApplyResearchButton } from "@/components/admin/apply-research-button";
import { requireAdmin } from "@/lib/auth";
import { RESEARCH_POLICIES } from "@/lib/data/research-policies";
import { COVERAGE_LABELS, formatDate } from "@/lib/labels";
import type { CoverageLevel } from "@/lib/types";

const ANSWERS: Record<string, string> = {
  yes: COVERAGE_LABELS.yes,
  partial: COVERAGE_LABELS.partial,
  no: COVERAGE_LABELS.no,
  unclear: COVERAGE_LABELS.unclear,
};

export default async function ResearchPage() {
  await requireAdmin();
  const first = RESEARCH_POLICIES[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">Researched policies</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
          Every policy below was read from the institution&apos;s own published terms on{" "}
          {formatDate(`${first.verifiedOn}T00:00:00Z`)}. Each quote is copied word for word and each
          institution has a link to the exact document. Pressing the button writes all 20 to your
          database and marks them verified. You can still edit any of them afterwards in{" "}
          <Link href="/admin" className="font-semibold underline underline-offset-4">
            Policies
          </Link>
          .
        </p>
      </div>

      <div className="rounded-2xl border bg-card p-5 sm:p-6">
        <ApplyResearchButton />
        <p className="mt-3 text-sm text-muted-foreground">
          Prefer SQL? Download{" "}
          <a
            href="/downloads/recoursly-policies.sql"
            className="inline-flex items-center gap-1 font-semibold underline underline-offset-4"
            download
          >
            recoursly-policies.sql <Download className="size-3.5" aria-hidden />
          </a>{" "}
          and run it in Supabase → SQL Editor. It does the same thing.
        </p>
      </div>

      <div className="overflow-x-auto rounded-2xl border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="border-b text-xs tracking-wide text-muted-foreground uppercase">
            <tr>
              <th className="px-4 py-3 font-semibold">Institution</th>
              <th className="px-4 py-3 font-semibold">Agent mistakes</th>
              <th className="px-4 py-3 font-semibold">Didn&apos;t authorize</th>
              <th className="px-4 py-3 font-semibold">Merchant</th>
              <th className="px-4 py-3 font-semibold">Window</th>
              <th className="px-4 py-3 font-semibold">Quotes</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {RESEARCH_POLICIES.map((policy) => (
              <tr key={policy.slug} className="align-top">
                <td className="px-4 py-3">
                  <Link href={`/bank/${policy.slug}`} className="font-semibold hover:underline">
                    {policy.slug}
                  </Link>
                  <p className="mt-0.5 max-w-xs text-xs text-muted-foreground">
                    {policy.sourceTitle}
                  </p>
                  <p className="mt-0.5 max-w-xs text-xs text-muted-foreground">
                    {policy.appliesTo}
                  </p>
                </td>
                <td className="px-4 py-3">{ANSWERS[policy.coversAgentErrors as CoverageLevel]}</td>
                <td className="px-4 py-3">
                  {ANSWERS[policy.coversUnauthorizedAgent as CoverageLevel]}
                </td>
                <td className="px-4 py-3">
                  {ANSWERS[policy.coversMerchantDisputes as CoverageLevel]}
                </td>
                <td className="px-4 py-3">
                  {policy.disputeWindowDays === null
                    ? "not stated"
                    : `${policy.disputeWindowDays} days`}
                </td>
                <td className="px-4 py-3">{policy.keyQuotes.length}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
