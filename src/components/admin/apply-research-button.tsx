"use client";

import { CircleCheck } from "lucide-react";
import { applyResearchedPolicies } from "@/app/admin/actions";
import { Button } from "@/components/ui/button";
import { useServerForm } from "@/hooks/use-server-form";

export function ApplyResearchButton() {
  const { state, pending, onSubmit } = useServerForm(applyResearchedPolicies);
  return (
    <form onSubmit={onSubmit} className="grid gap-3">
      <Button type="submit" size="lg" disabled={pending} className="h-11 justify-self-start px-5">
        {pending ? "Loading the researched policies…" : "Load all 20 researched policies"}
      </Button>
      {state.status !== "idle" && state.message ? (
        <p
          role="status"
          className={
            state.status === "success"
              ? "flex items-start gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-950"
              : "rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
          }
        >
          {state.status === "success" ? (
            <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          ) : null}
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
