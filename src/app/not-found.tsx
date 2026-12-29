import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
      <p className="font-mono text-sm text-muted-foreground">404</p>
      <h1 className="mt-2 text-4xl font-extrabold">We couldn&apos;t find that page</h1>
      <p className="mt-3 text-muted-foreground">
        The bank or page you&apos;re looking for isn&apos;t here. It may not be on the scorecard
        yet.
      </p>
      <Link
        href="/scorecard"
        className="mt-6 inline-flex h-11 items-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary/85"
      >
        Browse the scorecard
      </Link>
    </div>
  );
}
