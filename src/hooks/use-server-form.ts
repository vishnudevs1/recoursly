"use client";

import { useState, useTransition, type FormEvent } from "react";

export type FormState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
};

export const IDLE: FormState = { status: "idle" };

/**
 * Sends a form to a server action and keeps what the user typed when the
 * server reports a problem (a plain <form action> would clear the fields).
 */
export function useServerForm(
  action: (formData: FormData) => Promise<FormState>,
  options?: { resetOnSuccess?: boolean },
) {
  const [state, setState] = useState<FormState>(IDLE);
  const [pending, startTransition] = useTransition();

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    startTransition(async () => {
      const result = await action(formData);
      if (!result) return;
      setState(result);
      if (result.status === "success" && options?.resetOnSuccess) form.reset();
    });
  }

  return { state, pending, onSubmit };
}
