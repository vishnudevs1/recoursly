import Link from "next/link";
import { ArrowRight, FileText, ListChecks, ShieldQuestion } from "lucide-react";
import { BankSearch } from "@/components/bank-search";
import { GradeBadge } from "@/components/grade-badge";
import { InstitutionAvatar } from "@/components/institution-avatar";
import { SetupNotice } from "@/components/setup-notice";
import { getScorecard, type ScorecardEntry } from "@/lib/data/scorecard";
import { isSupabaseConfigured } from "@/lib/env";
import { countryName, TYPE_LABELS } from "@/lib/labels";

const LIST_SIZE = 5;

export default async function HomePage() {
  if (!isSupabaseConfigured()) return <SetupNotice />;

  const entries = await getScorecard();
  const verified = entries
    .filter((entry) => entry.score)
    .sort((a, b) => b.score!.score - a.score!.score);

  // With fewer than 10 verified institutions, split them so nobody appears in both lists.
  const safest = verified.slice(0, Math.min(LIST_SIZE, Math.ceil(verified.length / 2)));
  const riskiestCount = Math.min(LIST_SIZE, Math.floor(verified.length / 2));
  const riskiest = riskiestCount ? verified.slice(-riskiestCount).reverse() : [];

  return (
    <>
      <section className="relative bg-ink text-white">
        <div
          aria-hidden
          className="absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.045)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:linear-gradient(to_bottom,black,transparent)]"
        />
        <div className="relative mx-auto max-w-6xl px-4 pt-10 pb-14 sm:px-6 sm:pt-20 sm:pb-24">
          <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-xs font-medium text-white/80">
            <span className="size-1.5 rounded-full bg-brand" aria-hidden />
            Agent Cover scorecard
          </p>
          <h1 className="mt-5 max-w-4xl text-[2.6rem] leading-[1.02] font-extrabold sm:text-6xl lg:text-7xl">
            Does your bank cover you when your <span className="text-brand">AI agent</span> messes
            up?
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-relaxed text-white/70 sm:text-lg">
            AI shopping agents now buy things for you. When one orders the wrong item, overpays or
            gets scammed, it is often unclear who pays. Recoursly reads the published terms and
            grades banks, cards and wallets from A to F.
          </p>
          <div className="mt-8 max-w-xl">
            <BankSearch
              items={entries.map(({ institution }) => ({
                slug: institution.slug,
                name: institution.name,
                type: institution.type,
                country: institution.country,
              }))}
            />
          </div>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/check"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-base font-semibold text-brand-foreground transition-colors hover:bg-brand/85"
            >
              Check my coverage
              <ArrowRight className="size-4" aria-hidden />
            </Link>
            <Link
              href="/scorecard"
              className="inline-flex h-12 items-center justify-center rounded-xl border border-white/20 px-5 text-base font-semibold text-white transition-colors hover:bg-white/10"
            >
              See the full scorecard
            </Link>
          </div>
        </div>
      </section>

      <section className="border-b bg-card">
        <dl className="mx-auto grid max-w-6xl grid-cols-3 divide-x px-4 sm:px-6">
          <Stat label="Tracked" value={entries.length} />
          <Stat label="Verified" value={verified.length} />
          <Stat label="Awaiting review" value={entries.length - verified.length} />
        </dl>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
        <h2 className="text-3xl font-extrabold sm:text-4xl">Who protects you, and who doesn&apos;t</h2>
        <p className="mt-2 max-w-2xl text-muted-foreground">
          Rankings only include institutions whose terms we have checked against a published
          source.
        </p>

        {verified.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed bg-card p-8 text-center">
            <ShieldQuestion className="mx-auto size-9 text-muted-foreground" aria-hidden />
            <p className="mt-3 font-heading text-xl font-bold">No verified institutions yet</p>
            <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
              We never guess a bank&apos;s policy. Rankings appear here as soon as the first set of
              terms has been checked and sourced.
            </p>
            <Link
              href="/scorecard"
              className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/85"
            >
              See who we&apos;re tracking
              <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 lg:grid-cols-2">
            <RankList
              title={`Top ${safest.length} safest`}
              tone="safe"
              entries={safest}
              emptyText=""
            />
            <RankList
              title={riskiest.length ? `${riskiest.length} riskiest` : "Riskiest"}
              tone="risky"
              entries={riskiest}
              emptyText="Not enough verified institutions yet to show a riskiest list."
            />
          </div>
        )}
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-4 sm:px-6">
        <h2 className="text-3xl font-extrabold sm:text-4xl">How Recoursly helps</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <Step
            icon={<ListChecks className="size-5" aria-hidden />}
            title="1. Compare"
            text="See how banks, cards and wallets treat purchases made by AI agents, with the exact wording and a source link."
            href="/scorecard"
            cta="Open the scorecard"
          />
          <Step
            icon={<ShieldQuestion className="size-5" aria-hidden />}
            title="2. Check"
            text="Tell us your bank and what went wrong. Get a plain answer and your dispute deadline."
            href="/check"
            cta="Check my coverage"
          />
          <Step
            icon={<FileText className="size-5" aria-hidden />}
            title="3. Dispute"
            text="Turn your evidence into a ready-to-send dispute letter that cites your bank's own terms."
            href="/dispute/new"
            cta="Start a dispute pack"
          />
        </div>
      </section>
    </>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="px-2 py-5 text-center sm:py-6">
      <dd className="font-heading text-3xl font-extrabold sm:text-4xl">{value}</dd>
      <dt className="mt-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {label}
      </dt>
    </div>
  );
}

function RankList({
  title,
  tone,
  entries,
  emptyText,
}: {
  title: string;
  tone: "safe" | "risky";
  entries: ScorecardEntry[];
  emptyText: string;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border bg-card">
      <h3
        className={
          tone === "safe"
            ? "border-b border-emerald-200 bg-emerald-50 px-4 py-3 text-lg font-bold text-emerald-950"
            : "border-b border-red-200 bg-red-50 px-4 py-3 text-lg font-bold text-red-950"
        }
      >
        {title}
      </h3>
      {entries.length === 0 ? (
        <p className="p-4 text-sm text-muted-foreground">{emptyText}</p>
      ) : (
        <ol className="divide-y">
          {entries.map(({ institution, score }, index) => (
            <li key={institution.id}>
              <Link
                href={`/bank/${institution.slug}`}
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60"
              >
                <span className="w-5 font-mono text-sm text-muted-foreground">{index + 1}</span>
                <InstitutionAvatar name={institution.name} logoUrl={institution.logo_url} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{institution.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {TYPE_LABELS[institution.type]} · {countryName(institution.country)}
                  </span>
                </span>
                <span className="font-mono text-sm text-muted-foreground">{score!.score}</span>
                <GradeBadge grade={score!.grade} size="sm" />
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Step({
  icon,
  title,
  text,
  href,
  cta,
  badge,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  href?: string;
  cta?: string;
  badge?: string;
}) {
  return (
    <div className="flex flex-col rounded-2xl border bg-card p-5">
      <div className="flex items-center justify-between">
        <span className="grid size-10 place-items-center rounded-xl bg-ink text-brand">{icon}</span>
        {badge && (
          <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
            {badge}
          </span>
        )}
      </div>
      <h3 className="mt-4 text-xl font-bold">{title}</h3>
      <p className="mt-1 flex-1 text-sm leading-relaxed text-muted-foreground">{text}</p>
      {href && cta && (
        <Link
          href={href}
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-4 hover:underline"
        >
          {cta}
          <ArrowRight className="size-4" aria-hidden />
        </Link>
      )}
    </div>
  );
}
