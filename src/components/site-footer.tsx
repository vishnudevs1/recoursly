import Link from "next/link";
import { DISCLAIMER_TEXT } from "@/components/disclaimer";

export function SiteFooter() {
  return (
    <footer className="mt-16 bg-ink text-white/70">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-[2fr_1fr]">
        <div className="space-y-3">
          <p className="font-heading text-lg font-bold text-white">Recoursly</p>
          <p className="max-w-xl text-sm leading-relaxed">
            <span className="font-semibold text-white">Important: </span>
            {DISCLAIMER_TEXT}
          </p>
          <p className="max-w-xl text-xs leading-relaxed text-white/50">
            Recoursly is independent and is not affiliated with or endorsed by any institution
            listed. Names and logos belong to their owners and are shown only to identify them.
          </p>
        </div>
        <nav className="flex flex-col gap-2 text-sm md:items-end" aria-label="Footer">
          <Link href="/scorecard" className="hover:text-white">
            Scorecard
          </Link>
          <Link href="/check" className="hover:text-white">
            Check my coverage
          </Link>
          <Link href="/admin" className="hover:text-white">
            Admin
          </Link>
        </nav>
      </div>
    </footer>
  );
}
