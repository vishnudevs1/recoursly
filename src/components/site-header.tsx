import Link from "next/link";
import { ShieldCheck } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-ink text-white">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 font-heading text-lg font-bold tracking-tight"
        >
          <span className="grid size-7 place-items-center rounded-lg bg-brand text-brand-foreground">
            <ShieldCheck className="size-4" strokeWidth={2.5} aria-hidden />
          </span>
          Recoursly
        </Link>
        <nav className="flex items-center gap-1 text-sm" aria-label="Main">
          <Link
            href="/scorecard"
            className="rounded-lg px-3 py-2 font-medium text-white/80 transition-colors hover:bg-white/10 hover:text-white"
          >
            Scorecard
          </Link>
          <Link
            href="/check"
            className="rounded-lg bg-brand px-3 py-2 font-semibold text-brand-foreground transition-colors hover:bg-brand/85"
          >
            <span className="sm:hidden">Check cover</span>
            <span className="hidden sm:inline">Check my coverage</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
