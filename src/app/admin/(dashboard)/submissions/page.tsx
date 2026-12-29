import Link from "next/link";
import { ExternalLink, Inbox } from "lucide-react";
import { setSubmissionStatus } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { requireAdmin } from "@/lib/auth";
import { formatDate } from "@/lib/labels";
import { createAdminClient } from "@/lib/supabase/admin";

const STATUS_LABELS = { pending: "Pending", approved: "Done", rejected: "Rejected" } as const;

export default async function SubmissionsPage() {
  await requireAdmin();

  const { data, error } = await createAdminClient()
    .from("submissions")
    .select("*, institution:institutions (id, name)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`Could not load submissions: ${error.message}`);

  const pending = data.filter((s) => s.status === "pending");
  const reviewed = data.filter((s) => s.status !== "pending");

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold">Submissions</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Corrections sent through &quot;Report an error&quot;. Check the source, update the policy
          yourself if it is right, then mark the report as done.
        </p>
      </div>

      <section className="space-y-3">
        <h2 className="text-xl font-bold">Waiting for review ({pending.length})</h2>
        {pending.length === 0 ? (
          <div className="rounded-2xl border border-dashed bg-card p-8 text-center">
            <Inbox className="mx-auto size-8 text-muted-foreground" aria-hidden />
            <p className="mt-2 text-sm text-muted-foreground">Nothing waiting. You&apos;re all caught up.</p>
          </div>
        ) : (
          pending.map((submission) => <SubmissionCard key={submission.id} submission={submission} />)
        )}
      </section>

      {reviewed.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-bold">Reviewed ({reviewed.length})</h2>
          {reviewed.map((submission) => (
            <SubmissionCard key={submission.id} submission={submission} />
          ))}
        </section>
      )}
    </div>
  );
}

type Submission = {
  id: string;
  field: string | null;
  message: string;
  source_url: string;
  contact_email: string | null;
  status: keyof typeof STATUS_LABELS;
  created_at: string;
  institution: { id: string; name: string } | null;
};

function SubmissionCard({ submission }: { submission: Submission }) {
  const isPending = submission.status === "pending";
  return (
    <article className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        <span className="font-heading text-lg font-bold">{submission.institution?.name}</span>
        {submission.field && (
          <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium">
            {submission.field}
          </span>
        )}
        <span className="text-xs text-muted-foreground">{formatDate(submission.created_at)}</span>
        {!isPending && (
          <span className="rounded-full border px-2.5 py-0.5 text-xs font-medium">
            {STATUS_LABELS[submission.status]}
          </span>
        )}
      </div>
      <p className="mt-3 text-sm leading-relaxed whitespace-pre-wrap">{submission.message}</p>
      <p className="mt-3 flex flex-col gap-1 text-sm break-all">
        <a
          href={submission.source_url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="inline-flex items-center gap-1.5 font-medium underline underline-offset-4"
        >
          <ExternalLink className="size-3.5 shrink-0" aria-hidden />
          {submission.source_url}
        </a>
        {submission.contact_email && (
          <a href={`mailto:${submission.contact_email}`} className="text-muted-foreground underline underline-offset-4">
            {submission.contact_email}
          </a>
        )}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {submission.institution && (
          <Link
            href={`/admin/policies/${submission.institution.id}`}
            className="inline-flex h-9 items-center rounded-lg bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/85"
          >
            Open policy editor
          </Link>
        )}
        {isPending ? (
          <>
            <form action={setSubmissionStatus.bind(null, submission.id, "approved")}>
              <Button type="submit" variant="outline" size="lg">
                Mark as done
              </Button>
            </form>
            <form action={setSubmissionStatus.bind(null, submission.id, "rejected")}>
              <Button type="submit" variant="ghost" size="lg">
                Reject
              </Button>
            </form>
          </>
        ) : (
          <form action={setSubmissionStatus.bind(null, submission.id, "pending")}>
            <Button type="submit" variant="ghost" size="lg">
              Move back to waiting
            </Button>
          </form>
        )}
      </div>
    </article>
  );
}
