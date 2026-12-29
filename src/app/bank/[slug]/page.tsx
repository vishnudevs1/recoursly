import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ExternalLink, Sparkles } from "lucide-react";
import { CoveragePill } from "@/components/coverage-pill";
import { Disclaimer } from "@/components/disclaimer";
import { GradeBadge, UnverifiedBadge } from "@/components/grade-badge";
import { InstitutionAvatar } from "@/components/institution-avatar";
import { ReportErrorForm } from "@/components/report-error-form";
import { SetupNotice } from "@/components/setup-notice";
import { Skeleton } from "@/components/ui/skeleton";
import { SCENARIOS } from "@/config/scenarios";
import { getScorecard, getScorecardEntry, type VerifiedPolicy } from "@/lib/data/scorecard";
import { isSupabaseConfigured } from "@/lib/env";
import { countryName, formatDate, TYPE_LABELS, UNCLEAR_ADVICE } from "@/lib/labels";

type Props = PageProps<"/bank/[slug]">;

/** Next.js needs at least one page to check at build time, even when the database is empty. */
const PLACEHOLDER_SLUG = "__placeholder__";

export async function generateStaticParams() {
  if (!isSupabaseConfigured()) return [{ slug: PLACEHOLDER_SLUG }];
  const entries = await getScorecard();
  if (entries.length === 0) return [{ slug: PLACEHOLDER_SLUG }];
  return entries.map((entry) => ({ slug: entry.institution.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  "use cache";
  const { slug } = await params;
  if (slug === PLACEHOLDER_SLUG || !isSupabaseConfigured()) return {};
  const entry = await getScorecardEntry(slug);
  if (!entry) return { title: "Not found" };

  const { institution, score } = entry;
  return {
    title: score ? `${institution.name}: Grade ${score.grade}` : institution.name,
    description: score
      ? `${institution.name} scores ${score.score}/100 (grade ${score.grade}) for protecting you when an AI agent gets a purchase wrong. See the exact terms and sources.`
      : `We haven't verified how ${institution.name} treats purchases made by AI agents yet.`,
  };
}

export default function BankPage({ params }: Props) {
  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
      <Link
        href="/scorecard"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Scorecard
      </Link>
      <Suspense fallback={<BankSkeleton />}>
        <BankDetails params={params} />
      </Suspense>
    </div>
  );
}

function BankSkeleton() {
  return (
    <div className="mt-4 space-y-4" aria-busy="true" aria-label="Loading">
      <Skeleton className="h-36 rounded-2xl" />
      <Skeleton className="h-40 rounded-2xl" />
      <Skeleton className="h-72 rounded-2xl" />
    </div>
  );
}

async function BankDetails({ params }: Pick<Props, "params">) {
  const { slug } = await params;
  if (!isSupabaseConfigured()) return <SetupNotice />;
  if (slug === PLACEHOLDER_SLUG) notFound();

  const entry = await getScorecardEntry(slug);
  if (!entry) notFound();
  const { institution, policy, score } = entry;

  return (
    <div className="mt-4 space-y-5">
      <header className="flex flex-col gap-5 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-4">
          <InstitutionAvatar name={institution.name} logoUrl={institution.logo_url} size="lg" />
          <div className="min-w-0">
            <h1 className="text-3xl font-extrabold sm:text-4xl">{institution.name}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
              <span>{TYPE_LABELS[institution.type]}</span>
              <span aria-hidden>·</span>
              <span>{countryName(institution.country)}</span>
              {institution.website && (
                <>
                  <span aria-hidden>·</span>
                  <a
                    href={institution.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 underline underline-offset-4 hover:text-foreground"
                  >
                    Website
                    <ExternalLink className="size-3" aria-hidden />
                  </a>
                </>
              )}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 sm:flex-row-reverse">
          <GradeBadge grade={score?.grade ?? null} size="xl" />
          {score ? (
            <div className="sm:text-right">
              <p className="font-heading text-3xl font-extrabold">
                {score.score}
                <span className="text-lg font-semibold text-muted-foreground">/100</span>
              </p>
              <p className="text-xs text-muted-foreground">
                Last verified {formatDate(policy!.last_verified_at)}
              </p>
            </div>
          ) : (
            <div className="space-y-1 sm:text-right">
              <UnverifiedBadge />
              <p className="max-w-48 text-xs text-muted-foreground">
                No grade until we have checked the published terms.
              </p>
            </div>
          )}
        </div>
      </header>

      <section className="rounded-2xl border bg-card p-5 sm:p-6">
        <h2 className="text-2xl font-bold">In plain English</h2>
        {policy?.summary ? (
          <>
            <div className="mt-3 space-y-3 leading-relaxed">
              {policy.summary
                .split(/\n+/)
                .filter(Boolean)
                .map((paragraph, index) => (
                  <p key={index}>{paragraph}</p>
                ))}
            </div>
            <p className="mt-4 flex items-start gap-2 text-xs text-muted-foreground">
              <Sparkles className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              <span>
                Written by AI using only the quotes from {institution.name}&apos;s terms shown
                below. <SourceLine policy={policy} />
              </span>
            </p>
          </>
        ) : policy ? (
          <p className="mt-3 leading-relaxed text-muted-foreground">
            A plain-English summary hasn&apos;t been written for {institution.name} yet. The
            breakdown and exact quotes are below.
          </p>
        ) : (
          <p className="mt-3 leading-relaxed text-muted-foreground">
            We haven&apos;t verified {institution.name}&apos;s terms yet, so we can&apos;t say how
            it treats purchases made by an AI agent. {UNCLEAR_ADVICE}
          </p>
        )}
      </section>

      <section className="rounded-2xl border bg-card p-5 sm:p-6">
        <h2 className="text-2xl font-bold">If your AI agent gets it wrong</h2>
        <ul className="mt-4 divide-y">
          {SCENARIOS.map((scenario) => (
            <li
              key={scenario.id}
              className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
            >
              <div className="min-w-0">
                <p className="font-semibold">{scenario.label}</p>
                <p className="text-sm text-muted-foreground">{scenario.description}</p>
              </div>
              <CoveragePill level={policy ? policy[scenario.policyField] : "unclear"} />
            </li>
          ))}
        </ul>

        <dl className="mt-5 grid gap-3 sm:grid-cols-3">
          <Fact label="Purchases you didn't authorize">
            <CoveragePill level={policy?.covers_unauthorized_agent ?? "unclear"} />
          </Fact>
          <Fact label="Time to raise a dispute">
            {policy?.dispute_window_days != null ? (
              <span className="font-semibold">{policy.dispute_window_days} days</span>
            ) : (
              <CoveragePill level="unclear" />
            )}
          </Fact>
          <Fact label="Register your agent first?">
            {policy?.requires_agent_registration != null ? (
              <span className="font-semibold">
                {policy.requires_agent_registration ? "Required" : "Not required"}
              </span>
            ) : (
              <CoveragePill level="unclear" />
            )}
          </Fact>
        </dl>

        <p className="mt-4 text-xs text-muted-foreground">
          {policy ? (
            <SourceLine policy={policy} />
          ) : (
            <>Not yet verified, so every answer shows as unclear. Check with your bank.</>
          )}
        </p>
      </section>

      {score && (
        <section className="rounded-2xl border bg-card p-5 sm:p-6">
          <h2 className="text-2xl font-bold">How the score adds up</h2>
          <ul className="mt-4 space-y-3">
            {score.parts.map((part) => (
              <li key={part.key}>
                <div className="flex items-baseline justify-between gap-4 text-sm">
                  <span>{part.label}</span>
                  <span className="font-mono font-semibold whitespace-nowrap">
                    {part.earned} / {part.max}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <div
                    className="h-full rounded-full bg-ink"
                    style={{ width: `${part.max ? (part.earned / part.max) * 100 : 0}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-muted-foreground">
            <Link href="/scorecard#how-we-grade" className="underline underline-offset-4">
              How we grade
            </Link>
          </p>
        </section>
      )}

      <section className="rounded-2xl border bg-card p-5 sm:p-6">
        <h2 className="text-2xl font-bold">What the terms say</h2>
        {policy ? (
          <>
            <ul className="mt-4 space-y-4">
              {policy.key_quotes.map((quote, index) => (
                <li key={index}>
                  <blockquote className="border-l-4 border-brand pl-4 leading-relaxed">
                    &ldquo;{quote}&rdquo;
                  </blockquote>
                </li>
              ))}
            </ul>
            {policy.notes && (
              <p className="mt-4 rounded-xl bg-muted p-3 text-sm leading-relaxed">
                <span className="font-semibold">Note: </span>
                {policy.notes}
              </p>
            )}
            <p className="mt-4 text-xs text-muted-foreground">
              <SourceLine policy={policy} />
            </p>
          </>
        ) : (
          <p className="mt-3 leading-relaxed text-muted-foreground">
            No verified quotes yet. If you know where {institution.name} publishes its terms on
            AI-agent purchases, send us the link using the form below.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-4 rounded-2xl bg-ink p-5 text-white sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <h2 className="text-2xl font-bold">Agent purchase gone wrong?</h2>
          <p className="mt-1 text-sm text-white/70">
            Check what {institution.name} is likely to cover and how long you have to act.
          </p>
        </div>
        <Link
          href="/check"
          className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl bg-brand px-5 font-semibold text-brand-foreground transition-colors hover:bg-brand/85"
        >
          Check my coverage
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      </section>

      <section className="rounded-2xl border bg-card p-5 sm:p-6" id="report">
        <h2 className="text-2xl font-bold">Report an error</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Spotted something wrong or out of date? Send a correction with a link to the source. We
          review every suggestion before anything changes.
        </p>
        <ReportErrorForm slug={institution.slug} />
      </section>

      <Disclaimer />
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-muted/70 p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-1.5">{children}</dd>
    </div>
  );
}

/** Every public policy claim carries its source link and "last verified" date. */
function SourceLine({ policy }: { policy: VerifiedPolicy }) {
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
