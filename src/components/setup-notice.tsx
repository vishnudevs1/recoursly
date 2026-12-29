import { Wrench } from "lucide-react";

/** Friendly message shown instead of a crash when the Supabase keys are not set yet. */
export function SetupNotice() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-16 sm:px-6">
      <div className="rounded-2xl border bg-card p-6">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-brand text-brand-foreground">
            <Wrench className="size-5" aria-hidden />
          </span>
          <h1 className="text-2xl font-bold">Almost there: connect your database</h1>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
          Recoursly can&apos;t find your Supabase keys yet. Copy <code>.env.example</code> to{" "}
          <code>.env.local</code>, fill in <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
          <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code>, then restart <code>npm run dev</code>.
          The README walks through every step.
        </p>
      </div>
    </div>
  );
}
