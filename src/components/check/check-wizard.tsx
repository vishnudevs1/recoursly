"use client";

import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, ChevronRight, Search } from "lucide-react";
import { FieldError } from "@/components/field-error";
import { InstitutionAvatar } from "@/components/institution-avatar";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { COVERAGE_CHECK, type CheckCurrency } from "@/config/coverage-check";
import { CHECK_REASONS } from "@/config/scenarios";
import {
  AGENT_REGISTERED,
  AGENT_REGISTERED_LABELS,
  asksAboutRegistration,
  buildCheckQuery,
  isDateOnly,
  normalizeAmount,
  type AgentRegistered,
} from "@/lib/coverage-check";
import { countryName, TYPE_LABELS } from "@/lib/labels";
import type { DisputeReason, InstitutionType } from "@/lib/types";
import { cn } from "@/lib/utils";

export type WizardInstitution = {
  slug: string;
  name: string;
  type: InstitutionType;
  country: string;
  logoUrl: string | null;
  verified: boolean;
  requiresRegistration: boolean;
};

type Step = 1 | 2 | 3;

const STEP_TITLES: Record<Step, string> = {
  1: "Which bank or card paid for it?",
  2: "What went wrong?",
  3: "When was it, and how much?",
};

const EARLIEST_DATE = "2000-01-01";

/** Today's date where the visitor is, as "2026-12-29". */
function localToday(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

function isCurrency(value: string | null): value is CheckCurrency {
  return COVERAGE_CHECK.currencies.includes(value as CheckCurrency);
}

/** Lets "Edit answers" and bank pages open the wizard with answers already filled in. */
function readPrefill(params: URLSearchParams, institutions: WizardInstitution[]) {
  const bank = institutions.find((item) => item.slug === params.get("bank"))?.slug ?? "";
  const issue = CHECK_REASONS.find((reason) => reason.id === params.get("issue"))?.id ?? "";
  const date = params.get("date") ?? "";
  const currency = params.get("currency");
  const registered = params.get("registered") as AgentRegistered | null;
  const step: Step = !bank ? 1 : !issue ? 2 : 3;
  return {
    step,
    bank,
    issue,
    date: isDateOnly(date) ? date : "",
    amount: normalizeAmount(params.get("amount") ?? "") ?? "",
    currency: isCurrency(currency) ? currency : "",
    registered: registered && AGENT_REGISTERED.includes(registered) ? registered : "",
  } as const;
}

export function CheckWizard({ institutions }: { institutions: WizardInstitution[] }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [prefill] = useState(() => readPrefill(searchParams, institutions));

  const [step, setStep] = useState<Step>(prefill.step);
  const [bankSlug, setBankSlug] = useState<string>(prefill.bank);
  const [issue, setIssue] = useState<DisputeReason | "">(prefill.issue);
  const [date, setDate] = useState<string>(prefill.date);
  const [amount, setAmount] = useState<string>(prefill.amount);
  const [chosenCurrency, setChosenCurrency] = useState<CheckCurrency | "">(prefill.currency);
  const [registered, setRegistered] = useState<AgentRegistered | "">(prefill.registered);
  const [search, setSearch] = useState("");
  const [errors, setErrors] = useState<{ date?: string; amount?: string }>({});
  const [pending, startTransition] = useTransition();

  const headingRef = useRef<HTMLHeadingElement>(null);
  const isFirstRender = useRef(true);

  // Move keyboard and screen-reader focus to the new question when the step changes.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const bank = institutions.find((item) => item.slug === bankSlug);
  const reason = CHECK_REASONS.find((item) => item.id === issue);
  const currency: CheckCurrency =
    chosenCurrency ||
    (bank && isCurrency(COVERAGE_CHECK.currencyByCountry[bank.country] ?? null)
      ? (COVERAGE_CHECK.currencyByCountry[bank.country] as CheckCurrency)
      : COVERAGE_CHECK.currencies[0]);

  // Only ask about registration when the verified terms make it matter for this problem.
  const askRegistration = asksAboutRegistration(bank?.requiresRegistration, reason);

  const term = search.trim().toLowerCase();
  const matches = term
    ? institutions.filter((item) => item.name.toLowerCase().includes(term))
    : institutions;

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nextErrors: typeof errors = {};

    if (!isDateOnly(date)) nextErrors.date = "Pick the date of the purchase.";
    else if (date > localToday()) nextErrors.date = "The purchase date can't be in the future.";
    else if (date < EARLIEST_DATE) nextErrors.date = "Pick a date from the year 2000 onwards.";

    const cleanAmount = normalizeAmount(amount);
    if (!cleanAmount) nextErrors.amount = "Enter the amount charged, for example 120.50.";

    setErrors(nextErrors);
    if (!bank || !reason || !cleanAmount || Object.keys(nextErrors).length > 0) return;

    const query = buildCheckQuery({
      bank: bank.slug,
      issue: reason.id,
      date,
      amount: cleanAmount,
      currency,
      registered: askRegistration ? registered || "unsure" : undefined,
    });
    startTransition(() => router.push(`/check/result?${query}`));
  }

  return (
    <div className="rounded-2xl border bg-card">
      <div className="border-b p-5 sm:p-6">
        <ol className="flex gap-1.5" aria-label="Progress">
          {([1, 2, 3] as const).map((number) => (
            <li
              key={number}
              aria-current={number === step ? "step" : undefined}
              className={cn("h-1.5 flex-1 rounded-full", number <= step ? "bg-ink" : "bg-muted")}
            >
              <span className="sr-only">
                Step {number}: {STEP_TITLES[number]}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-4 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          Step {step} of 3
        </p>
        <h2 ref={headingRef} tabIndex={-1} className="mt-1 text-2xl font-bold outline-none">
          {STEP_TITLES[step]}
        </h2>
        {step > 1 && bank && (
          <div className="mt-4 flex flex-wrap gap-2">
            <AnswerChip label="Bank or card" value={bank.name} onChange={() => setStep(1)} />
            {step > 2 && reason && (
              <AnswerChip label="Problem" value={reason.label} onChange={() => setStep(2)} />
            )}
          </div>
        )}
      </div>

      <div className="p-5 sm:p-6">
        {step === 1 && (
          <div>
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search banks, cards and wallets"
                aria-label="Search banks, cards and wallets"
                autoComplete="off"
                className="h-11 bg-card pl-10"
              />
            </div>
            <ul className="mt-3 max-h-[26rem] divide-y overflow-y-auto rounded-xl border">
              {matches.map((item) => (
                <li key={item.slug}>
                  <button
                    type="button"
                    onClick={() => {
                      setBankSlug(item.slug);
                      setStep(2);
                    }}
                    className={cn(
                      "flex w-full items-center gap-3 px-3 py-3 text-left transition-colors outline-none hover:bg-muted focus-visible:bg-muted",
                      item.slug === bankSlug && "bg-muted",
                    )}
                  >
                    <InstitutionAvatar name={item.name} logoUrl={item.logoUrl} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{item.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {TYPE_LABELS[item.type]} · {countryName(item.country)}
                        {!item.verified && " · Not yet verified"}
                      </span>
                    </span>
                    {item.slug === bankSlug ? (
                      <Check className="size-4 shrink-0" aria-label="Selected" />
                    ) : (
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
                    )}
                  </button>
                </li>
              ))}
              {matches.length === 0 && (
                <li className="p-4 text-sm text-muted-foreground">
                  We don&apos;t track that one yet.{" "}
                  <Link
                    href="/scorecard"
                    className="font-semibold text-foreground underline underline-offset-4"
                  >
                    See everything we track
                  </Link>
                </li>
              )}
            </ul>
          </div>
        )}

        {step === 2 && (
          <div>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {CHECK_REASONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setIssue(item.id);
                    setStep(3);
                  }}
                  className={cn(
                    "rounded-xl border p-4 text-left transition-colors outline-none hover:border-ink hover:bg-muted/60 focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
                    item.id === issue && "border-ink bg-muted",
                  )}
                >
                  <span className="block font-semibold">{item.label}</span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {item.description}
                  </span>
                </button>
              ))}
            </div>
            <Button
              type="button"
              variant="outline"
              size="lg"
              className="mt-5 h-11 px-4"
              onClick={() => setStep(1)}
            >
              <ArrowLeft aria-hidden />
              Back
            </Button>
          </div>
        )}

        {step === 3 && (
          <form onSubmit={onSubmit} noValidate className="grid gap-5">
            <div className="grid gap-1.5">
              <Label htmlFor="check-date">Purchase date</Label>
              <Input
                id="check-date"
                type="date"
                value={date}
                min={EARLIEST_DATE}
                onFocus={(event) => {
                  event.currentTarget.max = localToday();
                }}
                onChange={(event) => setDate(event.target.value)}
                aria-invalid={Boolean(errors.date)}
                aria-describedby="check-date-help"
                className="h-11 bg-card sm:max-w-56"
              />
              <p id="check-date-help" className="text-xs text-muted-foreground">
                The day the agent made the purchase. Your deadline is counted from it.
              </p>
              <FieldError messages={errors.date ? [errors.date] : undefined} />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="check-amount">Amount charged</Label>
              <div className="flex gap-2 sm:max-w-sm">
                <NativeSelect
                  aria-label="Currency"
                  value={currency}
                  onChange={(event) => setChosenCurrency(event.target.value as CheckCurrency)}
                  className="w-28 shrink-0 [&_select]:h-11"
                >
                  {COVERAGE_CHECK.currencies.map((code) => (
                    <option key={code} value={code}>
                      {code}
                    </option>
                  ))}
                </NativeSelect>
                <Input
                  id="check-amount"
                  inputMode="decimal"
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  placeholder="0.00"
                  autoComplete="off"
                  aria-invalid={Boolean(errors.amount)}
                  className="h-11 flex-1 bg-card"
                />
              </div>
              <FieldError messages={errors.amount ? [errors.amount] : undefined} />
            </div>

            {askRegistration && bank && (
              <fieldset className="grid gap-2">
                <legend className="text-sm font-medium">
                  Was this agent registered with {bank.name} before the purchase?
                </legend>
                <p className="text-xs text-muted-foreground">
                  {bank.name}&apos;s terms require agents to be registered first.
                </p>
                <div className="flex flex-wrap gap-2">
                  {AGENT_REGISTERED.map((value) => (
                    <label
                      key={value}
                      className="inline-flex h-10 cursor-pointer items-center rounded-full border px-4 text-sm font-medium transition-colors has-checked:border-ink has-checked:bg-ink has-checked:text-white has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
                    >
                      <input
                        type="radio"
                        name="registered"
                        value={value}
                        checked={registered === value}
                        onChange={() => setRegistered(value)}
                        className="sr-only"
                      />
                      {AGENT_REGISTERED_LABELS[value]}
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
              <Button
                type="button"
                variant="outline"
                size="lg"
                className="h-12 px-4"
                onClick={() => setStep(2)}
              >
                <ArrowLeft aria-hidden />
                Back
              </Button>
              <Button type="submit" size="lg" className="h-12 px-6 text-base" disabled={pending}>
                {pending ? "Checking…" : "Check my coverage"}
                <ArrowRight aria-hidden />
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function AnswerChip({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border bg-muted/60 py-1 pr-1 pl-3 text-sm">
      <span className="sr-only">{label}: </span>
      <span className="font-medium">{value}</span>
      <button
        type="button"
        onClick={onChange}
        className="rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold underline-offset-2 hover:underline"
      >
        Change<span className="sr-only"> {label.toLowerCase()}</span>
      </button>
    </span>
  );
}
