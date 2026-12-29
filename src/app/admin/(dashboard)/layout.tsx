import type { Metadata } from "next";
import Link from "next/link";
import { signOut } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Admin",
  robots: { index: false, follow: false },
};

const linkClass =
  "rounded-lg px-3 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-muted hover:text-foreground";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <nav className="-ml-3 flex items-center gap-1" aria-label="Admin">
          <Link href="/admin" className={linkClass}>
            Policies
          </Link>
          <Link href="/admin/submissions" className={linkClass}>
            Submissions
          </Link>
          <Link href="/admin/research" className={linkClass}>
            Research
          </Link>
        </nav>
        <form action={signOut}>
          <Button type="submit" variant="outline" size="lg">
            Sign out
          </Button>
        </form>
      </div>
      <div className="pt-6">{children}</div>
    </div>
  );
}
