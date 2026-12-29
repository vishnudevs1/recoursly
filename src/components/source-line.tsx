import { ExternalLink } from "lucide-react";
import type { VerifiedPolicy } from "@/lib/data/scorecard";
import { formatDate } from "@/lib/labels";

/** Every public policy claim carries its source link and "last verified" date. */
export function SourceLine({
  policy,
}: {
  policy: Pick<VerifiedPolicy, "source_url" | "source_title" | "last_verified_at">;
}) {
  return (
    <>
      Source:{" "}
      <a
        href={policy.source_url ?? undefined}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4"
      >
        {policy.source_title}
        <ExternalLink className="size-3" aria-hidden />
      </a>
      . Last verified {formatDate(policy.last_verified_at)}.
    </>
  );
}
