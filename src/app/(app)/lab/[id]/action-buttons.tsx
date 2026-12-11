"use client";

import { ActionForm, FormMessage, SubmitButton, TextField } from "@/components/form";
import type { ActionState } from "@/lib/action-state";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/** One-click action (finish, reopen) with its own error message. */
export function ActionButton({ action, label, variant = "secondary" }: { action: Action; label: string; variant?: "primary" | "secondary" | "danger-outline" }) {
  return (
    <ActionForm action={action} className="inline-flex flex-col items-start gap-1">
      <SubmitButton variant={variant} size="sm" pendingText="…">{label}</SubmitButton>
      <FormMessage />
    </ActionForm>
  );
}

/** Action that needs a short reason (cancel a protocol, remove an analysis). */
export function ReasonForm({ action, label, reasonLabel, required }: { action: Action; label: string; reasonLabel: string; required?: boolean }) {
  return (
    <ActionForm action={action} className="space-y-2">
      <TextField name="reason" label={reasonLabel} required={required} maxLength={300} />
      <FormMessage />
      <SubmitButton variant="danger-outline" size="sm">{label}</SubmitButton>
    </ActionForm>
  );
}
