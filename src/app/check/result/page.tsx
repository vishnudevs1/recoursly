import { Suspense } from "react";
import type { Metadata } from "next";
import { io } from "next/cache";
import Link from "next/link";
import {
  ArrowRight,
  CalendarClock,
  Pencil,
  ShieldAlert,
  ShieldCheck,
  ShieldQuestion,
  ShieldX,
  Sparkles,
} from "lucide-react";
import { Disclaimer } from "@/components/disclaimer";
import { SetupNotice } from "@/components/setup-notice";
import { SourceLine } from "@/components/source-line";
import { Skeleton } from "@/components/ui/skeleton";
import { parseCheckParams } from "@/lib/check-params";
import {
  AGENT_REGISTERED_LABELS,
  asksAboutRegistration,
  buildCheckQuery,
  evaluateCoverage,
  findCheckReason,
  formatMoney,
  isPlausiblePurchaseDate,
  todayDateOnly,
  VERDICT_LABELS,
  type Deadline,
  type Verdict,
} from "@/lib/coverage-check";
import { getCoverageExplanation, type ExplanationInput } from "@/lib/coverage-explanation";
import { getScorecardEntry } from "@/lib/data/scorecard";
import { isSupabaseConfigured } from "@/lib/env";
import { COVERAGE_LABELS, formatDate, UNCLEAR_ADVICE } from "@/lib/labels";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Your coverage check",
  // Results are personal to one purchase, so keep them out of search engines.
  robots: { index: false, follow: false },
};

type Props = PageProps<"/check/result">;

const VERDICT_STYLES: Record<Verdict, { Icon: typeof ShieldCheck; className: string }> = {
  likely: { Icon: ShieldCheck, className: "bg-emerald-600 text-white" },
  partial: { Icon: ShieldAlert, className: "bg-amber-400 text-amber-950" },
  unlikely: { Icon: ShieldX, className: "bg-red-600 text-white" },
  unclear: {
    Icon: ShieldQuestion,
    className: "border-2 border-dashed border-input bg-muted text-foreground",
  },
};

export default function CheckResultPage({ searchParams }: Props) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6 sm:py-10">
      <Suspense fallback={<ResultSkeleton />}>
        <CheckResult searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

function ResultSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Checking your coverage">
      <Skeleton className="h-44 rounded-2xl" />
      <Skeleton className="h-24 rounded-2xl" />
      <Skeleton className="h-40 rounded-2xl" />
      <Skeleton className="h-56 rounded-2xl" />
    </div>
  );
}

async function CheckResult({ searchParams }: Pick<Props, "searchParams">) {
  if (!isSupabaseConfigured()) return <SetupNotice />;

  const params = parseCheckParams(await searchParams);
  await io();
  const today = todayDateOnly();
  if (!params || !isPlausiblePurchaseDate(params.date, today)) return <StartAgain />;

  const entry = await getScorecardEntry(params.bank);
  if (!entry) return <StartAgain />;

  const { institution, policy } = entry;
  const reason = findCheckReason(params.issue);
  const result = evaluateCoverage({
    institutionName: institution.name,
    policy,
    reason: params.issue,
    purchaseDate: params.date,
    today,
    agentRegistered: params.registered,
  });
  const { Icon, className: verdictClassName } = VERDICT_STYLES[result.verdict];
  const query = buildCheckQuery(params);
  const [mainReason, ...otherReasons] = result.reasons;

  const explanationInput: ExplanationInput | null =
    policy && result.coverage
      ? {
          institutionName: institution.name,
          sourceTitle: policy.source_title,
          quotes: policy.key_quotes,
          situation: `${reason.label}: ${reason.description}`,
          reviewerReading: COVERAGE_LABELS[result.coverage],
        }
      : null;

  return (
    <div className="space-y-5">
      <header className={cn("rounded-2xl p-5 sm:p-7", verdictClassName)}>
        <p className="text-sm font-medium opacity-80">
          Your coverage check · {institution.name} · {reason.label}
        </p>
        <div className="mt-3 flex items-center gap-3 sm:gap-4">
          <Icon className="size-11 shrink-0 sm:size-14" strokeWidth={1.75} aria-hidden />
          <h1 className="text-3xl leading-tight font-extrabold sm:text-5xl">
            {VERDICT_LABELS[result.verdict]}
          </h1>
        </div>
        <p className="mt-4 text-base leading-relaxed sm:text-lg">{mainReason}</p>
      </header>

      <section
        aria-label="Your answers"
        className="flex flex-col gap-4 rounded-2xl border bg-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
      >
        <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:flex sm:flex-wrap">
          <Answer label="Bank or card">{institution.name}</Answer>
          <Answer label="What went wrong">{reason.label}</Answer>
          <Answer label="Purchase date">{formatDate(params.date)}</Answer>
          <Answer label="Amount">{formatMoney(params.amount, params.currency)}</Answer>
          {params.registered &&
          asksAboutRegistration(policy?.requires_agent_registration, reason) ? (
            <Answer label="Agent registered">{AGENT_REGISTERED_LABELS[params.registered]}</Answer>
          ) : null}
        </dl>
        <Link
          href={`/check?${query}`}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-semibold transition-colors hover:bg-muted"
        >
          <Pencil className="size-3.5" aria-hidden />
          Edit answers
        </Link>
      </section>

      <DeadlineCard
        deadline={result.deadline}
        name={institution.name}
        purchaseDate={params.date}
        verified={Boolean(policy)}
      />

      <section className="rounded-2xl border bg-card p-5 sm:p-6">
        <h2 className="text-2xl font-bold">
          {policy ? "Why we say this" : `Help us verify ${institution.name}`}
        </h2>

        {otherReasons.length > 0 && (
          <ul className="mt-3 space-y-2 leading-relaxed">
            {otherReasons.map((line, index) => (
              <li key={index} className="flex gap-2.5">
                <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-ink" aria-hidden />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        )}

        {explanationInput && (
          <Suspense fallback={<Skeleton className="mt-4 h-24 rounded-xl" />}>
            <AiExplanation input={explanationInput} />
          </Suspense>
        )}

        {policy ? (
          <>
            <h3 className="mt-5 text-lg font-bold">What {institution.name}&apos;s terms say</h3>
            <ul className="mt-3 space-y-4">
              {policy.key_quotes.map((quote, index) => (
                <li key={index}>
                  <blockquote className="border-l-4 border-brand pl-4 leading-relaxed">
                    &ldquo;{quote}&rdquo;
                  </blockquote>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-muted-foreground">
              <SourceLine policy={policy} />
            </p>
            <p className="mt-4 text-sm">
              <Link
                href={`/bank/${institution.slug}`}
                className="font-semibold underline underline-offset-4"
              >
                See everything we know about {institution.name}
              </Link>
            </p>
          </>
        ) : (
          <p className="mt-3 leading-relaxed text-muted-foreground">
            Know where {institution.name} publishes its terms on AI-agent purchases?{" "}
            <Link
              href={`/bank/${institution.slug}#report`}
              className="font-semibold text-foreground underline underline-offset-4"
            >
              Send us the link
            </Link>{" "}
            so we can check them and give you a real answer.
          </p>
        )}
      </section>

      <section className="rounded-2xl bg-ink p-5 text-white sm:p-6">
        <h2 className="text-2xl font-bold">What you can do now</h2>
        <ol className="mt-4 space-y-3 text-white/85">
          <NextStep number={1}>
            Contact {institution.name} and ask to dispute this charge.
            {result.deadline.status === "open" || result.deadline.status === "last_day"
              ? ` Do it by ${formatDate(result.deadline.date)}.`
              : " Do it as soon as you can."}
          </NextStep>
          <NextStep number={2}>
            Gather your evidence: the order confirmation, your agent&apos;s chat log, screenshots
            and any messages with the seller.
          </NextStep>
          <NextStep number={3}>
            Put it together in a dispute pack with a letter you can send to {institution.name}.
          </NextStep>
        </ol>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <Link
            href={`/dispute/new?${query}`}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand px-5 font-semibold text-brand-foreground transition-colors hover:bg-brand/85"
          >
            Start a dispute pack
            <ArrowRight className="size-4" aria-hidden />
          </Link>
          <Link
            href="/check"
            className="inline-flex h-12 items-center justify-center rounded-xl border border-white/20 px-5 font-semibold transition-colors hover:bg-white/10"
          >
            Check another purchase
          </Link>
        </div>
      </section>

      <Disclaimer />
    </div>
  );
}

function Answer({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 truncate font-semibold">{children}</dd>
    </div>
  );
}

function NextStep({ number, children }: { number: number; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-white/15 text-xs font-bold text-white">
        {number}
      </span>
      <span className="leading-relaxed">{children}</span>
    </li>
  );
}

function days(count: number): string {
  return `${count} ${count === 1 ? "day" : "days"}`;
}

function DeadlineCard({
  deadline,
  name,
  purchaseDate,
  verified,
}: {
  deadline: Deadline;
  name: string;
  purchaseDate: string;
  verified: boolean;
}) {
  let tone = "border bg-card";
  let title: string;
  let body: string;
  let countdown: string | null = null;

  if (deadline.status === "unknown") {
    title = "Your deadline: unclear";
    body = verified
      ? `The terms we verified for ${name} don't say how long you have to raise a dispute. ${UNCLEAR_ADVICE} Ask ${name} how long you have, and do it soon.`
      : `We can't work out your deadline until ${name}'s terms are verified. Ask ${name} how long you have, and do it soon.`;
  } else {
    const window = `${name}'s terms give ${days(deadline.windowDays)} from the purchase date (${formatDate(purchaseDate)}).`;
    if (deadline.status === "passed") {
      tone = "border border-red-200 bg-red-50";
      title = `The dispute window ended on ${formatDate(deadline.date)}`;
      body = `${window} That was ${days(-deadline.daysLeft)} ago. Ask ${name} whether anything can still be done.`;
    } else if (deadline.status === "last_day") {
      tone = "border border-amber-300 bg-amber-50";
      title = "Today is the last day to raise your dispute";
      body = `${window} Contact ${name} today.`;
    } else {
      if (deadline.urgent) tone = "border border-amber-300 bg-amber-50";
      title = `Raise your dispute by ${formatDate(deadline.date)}`;
      countdown = `${days(deadline.daysLeft)} left`;
      body = deadline.urgent ? `${window} Don't leave it to the last day.` : window;
    }
  }

  return (
    <section className={cn("rounded-2xl p-5 sm:p-6", tone)}>
      <div className="flex items-start gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-ink text-brand">
          <CalendarClock className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            Dispute deadline
          </p>
          <h2 className="mt-1 text-xl font-bold sm:text-2xl">{title}</h2>
          {countdown && (
            <p className="mt-1 font-heading text-lg font-bold text-muted-foreground">{countdown}</p>
          )}
          <p className="mt-2 text-sm leading-relaxed">{body}</p>
          {deadline.status !== "unknown" && (
            <p className="mt-2 text-xs text-muted-foreground">
              Counted in calendar days from the purchase date you entered.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

/** Streams in after the rest of the page. Shows nothing when the AI text isn't available. */
async function AiExplanation({ input }: { input: ExplanationInput }) {
  const explanation = await getCoverageExplanation(input);
  if (!explanation) return null;

  return (
    <div className="mt-4 rounded-xl bg-muted p-4">
      <p className="leading-relaxed">{explanation}</p>
      <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
        <Sparkles className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span>
          Written by AI using only the quotes from {input.institutionName}&apos;s terms shown below.
          It does not decide the answer above.
        </span>
      </p>
    </div>
  );
}

function StartAgain() {
  return (
    <div className="rounded-2xl border bg-card p-6 text-center sm:p-10">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-ink text-brand">
        <ShieldQuestion className="size-6" aria-hidden />
      </span>
      <h1 className="mt-5 text-3xl font-extrabold">We need a few details first</h1>
      <p className="mx-auto mt-3 max-w-md text-muted-foreground">
        This link is missing part of your check, or something in it isn&apos;t valid. Answer the
        three questions again to see your result.
      </p>
      <Link
        href="/check"
        className="mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-5 font-semibold text-primary-foreground hover:bg-primary/85"
      >
        Check my coverage
        <ArrowRight className="size-4" aria-hidden />
      </Link>
    </div>
  );
}
