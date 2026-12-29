import { Info } from "lucide-react";
import { cn } from "@/lib/utils";

export const DISCLAIMER_TEXT =
  "Recoursly gives general information, not legal or financial advice, and does not sell insurance. Terms change and every case is different, so confirm the details with your bank or card issuer. Nothing here guarantees a refund.";

/** Shown in the footer and next to every result and letter. */
export function Disclaimer({ className }: { className?: string }) {
  return (
    <p
      className={cn(
        "flex gap-2 rounded-xl border bg-muted/60 p-3 text-xs leading-relaxed text-muted-foreground",
        className,
      )}
    >
      <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span>{DISCLAIMER_TEXT}</span>
    </p>
  );
}
