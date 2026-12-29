import { Check, CircleHelp, Minus, X } from "lucide-react";
import { COVERAGE_LABELS } from "@/lib/labels";
import type { CoverageLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

const STYLES: Record<CoverageLevel, { className: string; Icon: typeof Check }> = {
  yes: { className: "bg-emerald-100 text-emerald-900", Icon: Check },
  partial: { className: "bg-amber-100 text-amber-900", Icon: Minus },
  no: { className: "bg-red-100 text-red-900", Icon: X },
  unclear: { className: "bg-muted text-muted-foreground", Icon: CircleHelp },
};

export function CoveragePill({ level, className }: { level: CoverageLevel; className?: string }) {
  const { className: tone, Icon } = STYLES[level];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap",
        tone,
        className,
      )}
    >
      <Icon className="size-3.5" strokeWidth={2.5} aria-hidden />
      {COVERAGE_LABELS[level]}
    </span>
  );
}
