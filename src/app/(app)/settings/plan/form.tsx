"use client";

import { ActionForm, FormMessage, SubmitButton, TextAreaField } from "@/components/form";
import type { ActionState } from "@/lib/action-state";

export function UpgradeRequestForm({ action, plan, trigger, label }: { action: (p: ActionState, fd: FormData) => Promise<ActionState>; plan: "pro" | "business"; trigger?: string; label: string }) {
  return (
    <ActionForm action={action} className="space-y-3">
      <input type="hidden" name="plan" value={plan} />
      {trigger && <input type="hidden" name="trigger" value={trigger} />}
      <TextAreaField name="message" label="Poruka (opciono)" rows={2} maxLength={1000} placeholder="Npr. broj stomatologa, kada biste želeli da pređete…" hint="Ne unosite podatke o pacijentima." />
      <FormMessage />
      <SubmitButton size="sm">{label}</SubmitButton>
    </ActionForm>
  );
}
