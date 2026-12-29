"use client";

import { useState, useTransition } from "react";
import { CircleAlert, CircleCheck, Plus, Sparkles, Trash2 } from "lucide-react";
import { regenerateSummary, savePolicy } from "@/app/admin/actions";
import { FieldError } from "@/components/field-error";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { IDLE, useServerForm, type FormState } from "@/hooks/use-server-form";
import { COVERAGE_LABELS, formatDate, TYPE_LABELS } from "@/lib/labels";
import {
  COVERAGE_LEVELS,
  INSTITUTION_TYPES,
  type InstitutionRow,
  type PolicyRow,
} from "@/lib/types";

type Props = {
  institution: Pick<InstitutionRow, "id" | "slug" | "name" | "type" | "country" | "website" | "logo_url">;
  policy: PolicyRow | null;
  llmConfigured: boolean;
};

const COVERAGE_FIELDS = [
  {
    name: "covers_agent_errors",
    label: "Covers the customer's own agent making a mistake?",
    help: "The agent the customer set up buys the wrong item, overpays or buys twice.",
  },
  {
    name: "covers_unauthorized_agent",
    label: "Covers agent purchases the customer didn't authorize?",
    help: "An agent acts without permission, or beyond what the customer allowed.",
  },
  {
    name: "covers_merchant_disputes_for_agent_buys",
    label: "Covers merchant disputes on agent purchases?",
    help: "Scam sellers, items that never arrive, subscription traps.",
  },
] as const;

function today(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

export function PolicyForm({ institution, policy, llmConfigured }: Props) {
  const { state, pending, onSubmit } = useServerForm(savePolicy);
  const errors = state.fieldErrors ?? {};

  const [quotes, setQuotes] = useState<string[]>(
    policy?.key_quotes.length ? policy.key_quotes : [""],
  );
  const [verified, setVerified] = useState(policy?.verified ?? false);
  const [verifiedDate, setVerifiedDate] = useState(policy?.last_verified_at?.slice(0, 10) ?? "");

  const [summaryState, setSummaryState] = useState<FormState>(IDLE);
  const [summaryPending, startSummary] = useTransition();

  function updateQuote(index: number, value: string) {
    setQuotes((current) => current.map((quote, i) => (i === index ? value : quote)));
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <input type="hidden" name="institution_id" value={institution.id} />

      <Section
        title="1. What do the terms cover?"
        description="Answer from the institution's published terms only. If the terms don't say, choose Unclear."
      >
        <div className="grid gap-5">
          {COVERAGE_FIELDS.map((field) => (
            <div key={field.name} className="grid gap-1.5">
              <Label htmlFor={field.name}>{field.label}</Label>
              <p className="text-xs text-muted-foreground">{field.help}</p>
              <NativeSelect
                id={field.name}
                name={field.name}
                defaultValue={policy?.[field.name] ?? "unclear"}
                className="sm:max-w-xs"
              >
                {COVERAGE_LEVELS.map((level) => (
                  <option key={level} value={level}>
                    {COVERAGE_LABELS[level]}
                  </option>
                ))}
              </NativeSelect>
              <FieldError messages={errors[field.name]} />
            </div>
          ))}

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="dispute_window_days">Dispute window (days)</Label>
              <p className="text-xs text-muted-foreground">
                Days from the purchase to raise a dispute. Leave blank if the terms don&apos;t say.
              </p>
              <Input
                id="dispute_window_days"
                name="dispute_window_days"
                type="number"
                inputMode="numeric"
                min={0}
                max={3650}
                defaultValue={policy?.dispute_window_days ?? ""}
                aria-invalid={Boolean(errors.dispute_window_days)}
                className="h-10 bg-card"
              />
              <FieldError messages={errors.dispute_window_days} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="requires_agent_registration">Must the agent be registered first?</Label>
              <p className="text-xs text-muted-foreground">
                Some institutions only protect purchases from agents you have registered with them.
              </p>
              <NativeSelect
                id="requires_agent_registration"
                name="requires_agent_registration"
                defaultValue={
                  policy?.requires_agent_registration == null
                    ? "unknown"
                    : policy.requires_agent_registration
                      ? "yes"
                      : "no"
                }
              >
                <option value="unknown">Unclear</option>
                <option value="yes">Yes, registration required</option>
                <option value="no">No, not required</option>
              </NativeSelect>
            </div>
          </div>
        </div>
      </Section>

      <Section
        title="2. Evidence from the terms"
        description="Paste the exact wording. These quotes are shown publicly and are the only thing the AI summary may use."
      >
        <div className="grid gap-4">
          {quotes.map((quote, index) => (
            <div key={index} className="grid gap-1.5">
              <div className="flex items-center justify-between">
                <Label htmlFor={`quote-${index}`}>Quote {index + 1}</Label>
                {quotes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setQuotes((current) => current.filter((_, i) => i !== index))}
                    className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-muted hover:text-destructive"
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                    Remove
                  </button>
                )}
              </div>
              <Textarea
                id={`quote-${index}`}
                name="key_quotes"
                rows={3}
                maxLength={2000}
                value={quote}
                onChange={(event) => updateQuote(index, event.target.value)}
                placeholder="Paste one passage from the terms, word for word."
                className="min-h-20 bg-card"
              />
            </div>
          ))}
          <FieldError messages={errors.key_quotes} />
          <div>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => setQuotes((current) => [...current, ""])}
            >
              <Plus aria-hidden />
              Add another quote
            </Button>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div className="grid gap-1.5">
              <Label htmlFor="source_title">Source title</Label>
              <Input
                id="source_title"
                name="source_title"
                maxLength={200}
                defaultValue={policy?.source_title ?? ""}
                aria-invalid={Boolean(errors.source_title)}
                placeholder="e.g. Cardholder Agreement, November 2026"
                className="h-10 bg-card"
              />
              <FieldError messages={errors.source_title} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="source_url">Source link</Label>
              <Input
                id="source_url"
                name="source_url"
                type="url"
                inputMode="url"
                maxLength={500}
                defaultValue={policy?.source_url ?? ""}
                aria-invalid={Boolean(errors.source_url)}
                placeholder="https://"
                className="h-10 bg-card"
              />
              <FieldError messages={errors.source_url} />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="notes">
              Public note <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <p className="text-xs text-muted-foreground">
              Shown on the public page once verified. Don&apos;t put private notes here.
            </p>
            <Textarea
              id="notes"
              name="notes"
              rows={2}
              maxLength={1000}
              defaultValue={policy?.notes ?? ""}
              className="bg-card"
            />
            <FieldError messages={errors.notes} />
          </div>
        </div>
      </Section>

      <Section
        title="3. Publish"
        description="Unverified policies stay hidden: the public page shows &quot;Not yet verified&quot; and no grade."
      >
        <div className="grid gap-4">
          <label className="flex items-start gap-3 rounded-xl border bg-muted/50 p-4">
            <input
              type="checkbox"
              name="verified"
              checked={verified}
              onChange={(event) => {
                setVerified(event.target.checked);
                if (event.target.checked && !verifiedDate) setVerifiedDate(today());
              }}
              className="mt-0.5 size-5 accent-emerald-600"
            />
            <span>
              <span className="block font-semibold">Mark as verified</span>
              <span className="block text-sm text-muted-foreground">
                I checked these answers against the linked source. Needs a source link, a title and
                at least one quote.
              </span>
            </span>
          </label>
          <div className="grid gap-1.5 sm:max-w-xs">
            <Label htmlFor="last_verified_at">Date you checked the terms</Label>
            <Input
              id="last_verified_at"
              name="last_verified_at"
              type="date"
              value={verifiedDate}
              onChange={(event) => setVerifiedDate(event.target.value)}
              aria-invalid={Boolean(errors.last_verified_at)}
              className="h-10 bg-card"
            />
            <FieldError messages={errors.last_verified_at} />
          </div>
        </div>
      </Section>

      <Section title="Institution details" description="Shown on the scorecard and the bank page.">
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="grid gap-1.5">
            <Label htmlFor="name">Name</Label>
            <Input
              id="name"
              name="name"
              maxLength={120}
              required
              defaultValue={institution.name}
              aria-invalid={Boolean(errors.name)}
              className="h-10 bg-card"
            />
            <FieldError messages={errors.name} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="type">Type</Label>
            <NativeSelect id="type" name="type" defaultValue={institution.type}>
              {INSTITUTION_TYPES.map((type) => (
                <option key={type} value={type}>
                  {TYPE_LABELS[type]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="country">Country code</Label>
            <Input
              id="country"
              name="country"
              maxLength={2}
              required
              defaultValue={institution.country}
              aria-invalid={Boolean(errors.country)}
              placeholder="US"
              className="h-10 bg-card uppercase"
            />
            <FieldError messages={errors.country} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="website">Website</Label>
            <Input
              id="website"
              name="website"
              type="url"
              inputMode="url"
              maxLength={500}
              defaultValue={institution.website ?? ""}
              aria-invalid={Boolean(errors.website)}
              placeholder="https://"
              className="h-10 bg-card"
            />
            <FieldError messages={errors.website} />
          </div>
          <div className="grid gap-1.5 sm:col-span-2">
            <Label htmlFor="logo_url">
              Logo image link <span className="font-normal text-muted-foreground">(optional)</span>
            </Label>
            <p className="text-xs text-muted-foreground">
              Leave blank to use the built-in logo, if there is one for this institution.
            </p>
            <Input
              id="logo_url"
              name="logo_url"
              type="url"
              inputMode="url"
              maxLength={500}
              defaultValue={institution.logo_url ?? ""}
              aria-invalid={Boolean(errors.logo_url)}
              placeholder="https://"
              className="h-10 bg-card"
            />
            <FieldError messages={errors.logo_url} />
          </div>
        </div>
      </Section>

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-col gap-3 border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:flex-row sm:items-center sm:rounded-2xl sm:border sm:px-5">
        <Button type="submit" size="lg" className="h-11 px-6" disabled={pending}>
          {pending ? "Saving…" : "Save policy"}
        </Button>
        <StatusMessage state={state} />
      </div>

      <Section
        title="AI summary"
        description="Written from the quotes above when you save a verified policy. Shown on the public page."
      >
        {policy?.summary ? (
          <div className="space-y-2">
            <p className="rounded-xl bg-muted p-4 text-sm leading-relaxed whitespace-pre-wrap">
              {policy.summary}
            </p>
            <p className="text-xs text-muted-foreground">
              Generated {formatDate(policy.summary_generated_at)}
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            {llmConfigured
              ? "No summary yet. Save this policy as verified and one will be written automatically."
              : "No summary yet. Add LLM_API_KEY to your environment to switch on AI summaries (see README)."}
          </p>
        )}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button
            type="button"
            variant="outline"
            size="lg"
            disabled={summaryPending || !policy?.verified || !llmConfigured}
            onClick={() =>
              startSummary(async () => {
                const result = await regenerateSummary(institution.id);
                if (result) setSummaryState(result);
              })
            }
          >
            <Sparkles aria-hidden />
            {summaryPending ? "Writing…" : "Regenerate summary"}
          </Button>
          <StatusMessage state={summaryState} />
        </div>
      </Section>
    </form>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border bg-card p-4 sm:p-6">
      <h2 className="text-xl font-bold">{title}</h2>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function StatusMessage({ state }: { state: FormState }) {
  return (
    <p aria-live="polite" className="text-sm">
      {state.status === "success" && (
        <span className="inline-flex items-start gap-1.5 font-medium text-emerald-700">
          <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          {state.message}
        </span>
      )}
      {state.status === "error" && (
        <span className="inline-flex items-start gap-1.5 font-medium text-destructive">
          <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          {state.message}
        </span>
      )}
    </p>
  );
}
