import type { Grade } from "@/lib/scoring";
import { cn } from "@/lib/utils";

const GRADE_STYLES: Record<Grade, string> = {
  A: "bg-emerald-600 text-white",
  B: "bg-lime-500 text-lime-950",
  C: "bg-amber-400 text-amber-950",
  D: "bg-orange-500 text-white",
  F: "bg-red-600 text-white",
};

const SIZES = {
  sm: "size-8 rounded-lg text-base",
  md: "size-11 rounded-xl text-2xl",
  xl: "size-24 rounded-3xl text-6xl",
};

/** The letter grade. Pass null for institutions that are not verified yet. */
export function GradeBadge({
  grade,
  size = "md",
  className,
}: {
  grade: Grade | null;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  return (
    <span
      role="img"
      aria-label={grade ? `Grade ${grade}` : "Not yet verified"}
      className={cn(
        "inline-grid shrink-0 place-items-center font-heading leading-none font-extrabold",
        SIZES[size],
        grade
          ? GRADE_STYLES[grade]
          : "border-2 border-dashed border-input bg-muted text-muted-foreground",
        className,
      )}
    >
      {grade ?? "?"}
    </span>
  );
}

export function UnverifiedBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border border-dashed border-input bg-muted px-2.5 py-1 text-xs font-medium whitespace-nowrap text-muted-foreground",
        className,
      )}
    >
      Not yet verified
    </span>
  );
}
