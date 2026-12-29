"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { createDisputePack } from "@/app/dispute/actions";
import { FieldError } from "@/components/field-error";
import { InstitutionAvatar } from "@/components/institution-avatar";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { COVERAGE_CHECK } from "@/config/coverage-check";
import { DISPUTES } from "@/config/disputes";
import { CHECK_REASONS } from "@/config/scenarios";
import { isDateOnly, normalizeAmount } from "@/lib/coverage-check";

type InstitutionOption = { slug: string; name: string; country: string; logoUrl: string | null };

export type DisputePrefill = {
  bank: string;
  issue: string;
  date: string;
  amount: string;
  currency: string;
  registered: string;
};

const REASON_IDS = new Set<string>(CHECK_REASONS.map((reason) => reason.id));
const CURRENCIES = COVERAGE_CHECK.currencies as readonly string[];

function localToday(): string {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

export function DisputeForm({
  institutions,
  prefill,
}: {
  institutions: InstitutionOption[];
  prefill: DisputePrefill;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [message, setMessage] = useState<string | null>(null);

  const bank = institutions.find((item) => item.slug === prefill.bank) ?? null;
  const [issue, setIssue] = useState(REASON_IDS.has(prefill.issue) ? prefill.issue : "");
  const [resolution, setResolution] = useState<string>(DISPUTES.resolutions[0].id);
  const [rows, setRows] = useState<{ id: number }[]>([{ id: 0 }]);
  const nextRowId = useRef(1);
  const [currency, setCurrency] = useState(
    CURRENCIES.includes(prefill.currency)
      ? prefill.currency
      : (COVERAGE_CHECK.currencyByCountry[bank?.country ?? ""] ?? "USD"),
  );

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);
    const form = event.currentTarget;
    const formData = new FormData(form);

    // Quick checks in the browser so the first error is visible straight away.
    const nextErrors: Record<string, string[]> = {};
    if (!prefill.bank && !String(formData.get("bank") ?? "")) {
      nextErrors.bank = ["Choose your bank or card."];
    }
    if (!issue) nextErrors.issue = ["Choose what went wrong."];
    const date = String(formData.get("date") ?? "");
    if (!isDateOnly(date)) nextErrors.date = ["Pick the date of the purchase."];
    else if (date > localToday()) nextErrors.date = ["The purchase date can't be in the future."];
    if (!normalizeAmount(String(formData.get("amount") ?? ""))) {
      nextErrors.amount = ["Enter the amount charged, for example 120.50."];
    }
    if (String(formData.get("description") ?? "").trim().length < 20) {
      nextErrors.description = ["Tell us what happened in at least a sentence."];
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    startTransition(async () => {
      const result = await createDisputePack(formData);
      if (result.status === "success" && result.redirectTo) {
        router.push(result.redirectTo);
        return;
      }
      if (result.fieldErrors) setErrors(result.fieldErrors);
      if (result.status === "error") setMessage(result.message ?? "Please check the form.");
    });
  }

  const bankField = bank ? (
    <input type="hidden" name="bank" value={bank.slug} />
  ) : (
    <div className="grid gap-1.5">
      <Label htmlFor="dispute-bank">Bank or card</Label>
      <NativeSelect id="dispute-bank" name="bank" defaultValue="">
        <option value="" disabled>
          Choose your bank or card
        </option>
        {institutions.map((item) => (
          <option key={item.slug} value={item.slug}>
            {item.name}
          </option>
        ))}
      </NativeSelect>
      <FieldError messages={errors.bank} />
    </div>
  );

  return (
    <form onSubmit={onSubmit} className="grid gap-6" noValidate>
      <input type="hidden" name="currency" value={currency} />
      <input type="hidden" name="issue" value={issue} />
      <div className="hidden" aria-hidden>
        <label>
          Company
          <input type="text" name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <section className="grid gap-4 rounded-2xl border bg-card p-5 sm:p-6">
        <h2 className="font-heading text-lg font-bold">1. The purchase</h2>
        {bank ? (
          <>
            <input type="hidden" name="bank" value={bank.slug} />
            <div className="flex items-center gap-3 rounded-xl border bg-muted/50 p-3">
              <InstitutionAvatar name={bank.name} logoUrl={bank.logoUrl} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{bank.name}</p>
                <p className="text-xs text-muted-foreground">Paid with this bank or card</p>
              </div>
              <Link href="/check" className="text-xs font-semibold underline underline-offset-4">
                Change
              </Link>
            </div>
          </>
        ) : (
          bankField
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="dispute-date">Purchase date</Label>
            <Input
              id="dispute-date"
              name="date"
              type="date"
              defaultValue={isDateOnly(prefill.date) ? prefill.date : ""}
              max={localToday()}
              min="2000-01-01"
              aria-invalid={Boolean(errors.date)}
              className="h-10 bg-card"
            />
            <FieldError messages={errors.date} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="dispute-amount">Amount charged</Label>
            <div className="flex gap-2">
              <NativeSelect
                aria-label="Currency"
                value={currency}
                onChange={(event) => setCurrency(event.target.value)}
                className="w-24 shrink-0"
              >
                {CURRENCIES.map((code) => (
                  <option key={code} value={code}>
                    {code}
                  </option>
                ))}
              </NativeSelect>
              <Input
                id="dispute-amount"
                name="amount"
                inputMode="decimal"
                defaultValue={normalizeAmount(prefill.amount) ?? ""}
                placeholder="0.00"
                autoComplete="off"
                aria-invalid={Boolean(errors.amount)}
                className="h-10 flex-1 bg-card"
              />
            </div>
            <FieldError messages={errors.amount} />
          </div>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="dispute-merchant">Who did you buy from?</Label>
          <Input
            id="dispute-merchant"
            name="merchant"
            maxLength={120}
            placeholder="Seller or website name"
            aria-invalid={Boolean(errors.merchant)}
            className="h-10 bg-card"
          />
          <FieldError messages={errors.merchant} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="dispute-agent">
            Which AI agent did it?{" "}
            <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="dispute-agent"
            name="agent"
            maxLength={80}
            placeholder="For example: ChatGPT, Perplexity, an in-app assistant"
            className="h-10 bg-card"
          />
          <FieldError messages={errors.agent} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="dispute-issue">What went wrong?</Label>
          <NativeSelect
            id="dispute-issue"
            value={issue}
            onChange={(event) => setIssue(event.target.value)}
            aria-invalid={Boolean(errors.issue)}
          >
            <option value="" disabled>
              Choose what went wrong
            </option>
            {CHECK_REASONS.map((reason) => (
              <option key={reason.id} value={reason.id}>
                {reason.label}
              </option>
            ))}
          </NativeSelect>
          <FieldError messages={errors.issue} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="dispute-description">What happened, in your own words?</Label>
          <Textarea
            id="dispute-description"
            name="description"
            rows={5}
            maxLength={2000}
            placeholder="What you asked the agent to do, what it did instead, and anything you've already tried."
            aria-invalid={Boolean(errors.description)}
            className="bg-card"
          />
          <FieldError messages={errors.description} />
        </div>
      </section>

      <section className="grid gap-4 rounded-2xl border bg-card p-5 sm:p-6">
        <h2 className="font-heading text-lg font-bold">2. What do you want your bank to do?</h2>
        <div className="grid gap-1.5">
          <NativeSelect
            aria-label="What you want"
            value={resolution}
            onChange={(event) => setResolution(event.target.value)}
          >
            {DISPUTES.resolutions.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </NativeSelect>
          <input type="hidden" name="resolution" value={resolution} />
          <FieldError messages={errors.resolution} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="dispute-resolution-note">
            Anything to add about what you want?{" "}
            <span className="font-normal text-muted-foreground">
              {resolution === "other" ? "(required)" : "(optional)"}
            </span>
          </Label>
          <Textarea
            id="dispute-resolution-note"
            name="resolution_note"
            rows={2}
            maxLength={300}
            aria-invalid={Boolean(errors.resolution_note)}
            className="bg-card"
          />
          <FieldError messages={errors.resolution_note} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="dispute-order">
              Order reference <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="dispute-order"
              name="order_reference"
              maxLength={80}
              className="h-10 bg-card"
            />
            <FieldError messages={errors.order_reference} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="dispute-last4">
              Last 4 digits of the card or account{" "}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <Input
              id="dispute-last4"
              name="account_last4"
              inputMode="numeric"
              maxLength={4}
              aria-invalid={Boolean(errors.account_last4)}
              className="h-10 bg-card"
            />
            <FieldError messages={errors.account_last4} />
          </div>
        </div>
      </section>

      <section className="grid gap-4 rounded-2xl border bg-card p-5 sm:p-6">
        <div>
          <h2 className="font-heading text-lg font-bold">3. Your name for the letter</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Used at the bottom of the letter. Leave it blank to fill in by hand later.
          </p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="dispute-name">
            Your full name <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input id="dispute-name" name="sender_name" maxLength={100} className="h-10 bg-card" />
          <FieldError messages={errors.sender_name} />
        </div>
      </section>

      <section className="grid gap-4 rounded-2xl border bg-card p-5 sm:p-6">
        <div>
          <h2 className="font-heading text-lg font-bold">4. Dates that matter</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Add anything with a date: when you contacted the seller, when they replied, when your
            agent made the purchase. These become the timeline on the evidence summary.
          </p>
        </div>
        <div className="grid gap-3">
          {rows.map((row) => (
            <div key={row.id} className="flex flex-col gap-2 sm:flex-row">
              <Input
                type="date"
                name="timeline_date"
                aria-label="Event date"
                min="2000-01-01"
                max={localToday()}
                className="h-10 bg-card sm:w-44"
              />
              <Input
                name="timeline_text"
                maxLength={200}
                aria-label="What happened"
                placeholder="What happened on this date"
                className="h-10 flex-1 bg-card"
              />
              {rows.length > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Remove this row"
                  onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}
                >
                  <Trash2 className="size-4" aria-hidden />
                </Button>
              ) : null}
            </div>
          ))}
          <FieldError messages={errors.timeline} />
          {rows.length < DISPUTES.maxTimelineEvents ? (
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  const id = nextRowId.current;
                  nextRowId.current += 1;
                  setRows((current) => [...current, { id }]);
                }}
              >
                <Plus className="size-4" aria-hidden />
                Add another date
              </Button>
            </div>
          ) : null}
        </div>
      </section>

      {message ? (
        <p
          className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
          role="alert"
        >
          {message}
        </p>
      ) : null}

      <div className="grid gap-3">
        <Button type="submit" size="lg" disabled={pending} className="h-12 w-full text-base">
          {pending ? "Writing your dispute pack…" : "Create my dispute pack"}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          You&apos;ll be able to attach screenshots and chat logs on the next screen.
        </p>
      </div>
    </form>
  );
}
