"use client";

import { ActionForm, FormMessage, SelectField, SubmitButton, TextField } from "@/components/form";
import { t } from "@/i18n";
import type { ActionState } from "@/lib/action-state";
import { PAYMENT_METHODS } from "@/lib/validation";

export function PaymentForm({ action, today, suggested }: { action: (p: ActionState, fd: FormData) => Promise<ActionState>; today: string; suggested?: string }) {
  return (
    <ActionForm action={action} resetOnSuccess className="space-y-4">
      <TextField name="amount" label="Iznos (RSD)" required inputMode="decimal" placeholder="npr. 4.500,00" defaultValue={suggested} />
      <SelectField name="method" label="Način plaćanja" defaultValue="cash" options={PAYMENT_METHODS.map((m) => ({ value: m, label: t.paymentMethod[m] }))} />
      <TextField name="paidAt" label="Datum" type="date" required defaultValue={today} max={today} />
      <TextField name="note" label="Napomena" />
      <FormMessage />
      <SubmitButton>Evidentiraj uplatu</SubmitButton>
      <p className="text-xs text-slate-500">Ovo je interna evidencija uplata, nije fiskalni račun.</p>
    </ActionForm>
  );
}
