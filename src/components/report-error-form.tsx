"use client";

import { CircleCheck } from "lucide-react";
import { submitCorrection } from "@/app/bank/[slug]/actions";
import { FieldError } from "@/components/field-error";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { REPORT_FIELDS } from "@/config/report-fields";
import { useServerForm } from "@/hooks/use-server-form";

export function ReportErrorForm({ slug }: { slug: string }) {
  const { state, pending, onSubmit } = useServerForm(submitCorrection, { resetOnSuccess: true });
  const errors = state.fieldErrors ?? {};

  return (
    <form onSubmit={onSubmit} className="mt-5 grid gap-4" noValidate>
      <input type="hidden" name="slug" value={slug} />
      <div className="hidden" aria-hidden>
        <label>
          Company
          <input type="text" name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="report-field">What needs fixing?</Label>
        <NativeSelect id="report-field" name="field" defaultValue={REPORT_FIELDS[0]}>
          {REPORT_FIELDS.map((field) => (
            <option key={field} value={field}>
              {field}
            </option>
          ))}
        </NativeSelect>
        <FieldError messages={errors.field} />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor="report-message">What should it say instead?</Label>
        <Textarea
          id="report-message"
          name="message"
          rows={4}
          maxLength={2000}
          required
          aria-invalid={Boolean(errors.message)}
          placeholder="For example: the dispute window changed from 60 to 120 days in the latest terms."
          className="min-h-24 bg-card"
        />
        <FieldError messages={errors.message} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="grid gap-1.5">
          <Label htmlFor="report-source">Link to the source</Label>
          <Input
            id="report-source"
            name="source_url"
            type="url"
            inputMode="url"
            required
            aria-invalid={Boolean(errors.source_url)}
            placeholder="https://"
            className="h-10 bg-card"
          />
          <FieldError messages={errors.source_url} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="report-email">
            Your email <span className="font-normal text-muted-foreground">(optional)</span>
          </Label>
          <Input
            id="report-email"
            name="contact_email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.contact_email)}
            placeholder="you@example.com"
            className="h-10 bg-card"
          />
          <FieldError messages={errors.contact_email} />
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <Button type="submit" size="lg" className="h-11 px-5" disabled={pending}>
          {pending ? "Sending…" : "Send report"}
        </Button>
        <p aria-live="polite" className="text-sm">
          {state.status === "success" && (
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
              <CircleCheck className="size-4" aria-hidden />
              {state.message}
            </span>
          )}
          {state.status === "error" && (
            <span className="font-medium text-destructive">{state.message}</span>
          )}
        </p>
      </div>
    </form>
  );
}
