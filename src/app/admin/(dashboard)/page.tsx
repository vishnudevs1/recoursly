import Link from "next/link";
import { Inbox, Pencil } from "lucide-react";
import { GradeBadge, UnverifiedBadge } from "@/components/grade-badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireAdmin } from "@/lib/auth";
import { countryName, formatDate, TYPE_LABELS } from "@/lib/labels";
import { scorePolicy } from "@/lib/scoring";
import { createAdminClient } from "@/lib/supabase/admin";

export default async function AdminPage() {
  await requireAdmin();
  const supabase = createAdminClient();

  const [institutionsResult, pendingResult] = await Promise.all([
    supabase
      .from("institutions")
      .select(
        `id, name, type, country,
        policy:policies (
          verified, last_verified_at, covers_agent_errors, covers_unauthorized_agent,
          covers_merchant_disputes_for_agent_buys, dispute_window_days, requires_agent_registration
        )`,
      )
      .order("name"),
    supabase.from("submissions").select("id", { count: "exact", head: true }).eq("status", "pending"),
  ]);

  if (institutionsResult.error) {
    throw new Error(`Could not load institutions: ${institutionsResult.error.message}`);
  }
  const institutions = institutionsResult.data;
  const verifiedCount = institutions.filter((i) => i.policy?.verified).length;
  const pendingCount = pendingResult.count ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-extrabold">Policies</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {verifiedCount} of {institutions.length} verified. Open an institution, paste the quotes
          and source link from its published terms, then mark it verified.
        </p>
      </div>

      {pendingCount > 0 && (
        <Link
          href="/admin/submissions"
          className="flex items-center gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm font-medium text-amber-950 hover:bg-amber-100"
        >
          <Inbox className="size-5 shrink-0" aria-hidden />
          {pendingCount} reader {pendingCount === 1 ? "report is" : "reports are"} waiting for review
        </Link>
      )}

      {institutions.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
          No institutions yet. Run the seed step from the README to load the starter list.
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Institution</TableHead>
                <TableHead className="hidden sm:table-cell">Type</TableHead>
                <TableHead className="hidden sm:table-cell">Country</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-12">
                  <span className="sr-only">Edit</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {institutions.map((institution) => {
                const policy = institution.policy;
                const score = policy?.verified ? scorePolicy(policy) : null;
                return (
                  <TableRow key={institution.id}>
                    <TableCell className="py-3 pl-4 font-semibold whitespace-normal">
                      <Link href={`/admin/policies/${institution.id}`} className="hover:underline">
                        {institution.name}
                      </Link>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">
                      {TYPE_LABELS[institution.type]}
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground sm:table-cell">
                      {countryName(institution.country)}
                    </TableCell>
                    <TableCell>
                      {score ? (
                        <span className="flex items-center gap-2">
                          <GradeBadge grade={score.grade} size="sm" />
                          <span className="text-xs text-muted-foreground">
                            {score.score}/100 · {formatDate(policy!.last_verified_at)}
                          </span>
                        </span>
                      ) : (
                        <UnverifiedBadge />
                      )}
                    </TableCell>
                    <TableCell className="pr-4">
                      <Link
                        href={`/admin/policies/${institution.id}`}
                        aria-label={`Edit ${institution.name}`}
                        className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                      >
                        <Pencil className="size-4" aria-hidden />
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
