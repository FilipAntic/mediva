"use client";

import { useState } from "react";
import { ActionForm, FormMessage, SelectField, SubmitButton, TextField, useFormCtx } from "@/components/form";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";
import type { ActionState } from "@/lib/action-state";
import { PAYMENT_METHODS } from "@/lib/validation";

export function PaymentForm({ action, today, suggested, labProtocolId }: {
  action: (p: ActionState, fd: FormData) => Promise<ActionState>;
  today: string;
  suggested?: string;
  /** Links the payment to a laboratory protocol. */
  labProtocolId?: string;
}) {
  return (
    <ActionForm action={action} resetOnSuccess className="space-y-4">
      {labProtocolId && <input type="hidden" name="labProtocolId" value={labProtocolId} />}
      <TextField name="amount" label="Iznos (RSD)" required inputMode="decimal" placeholder="npr. 4.500,00" defaultValue={suggested} />
      <SelectField name="method" label="Način plaćanja" defaultValue="cash" options={PAYMENT_METHODS.map((m) => ({ value: m, label: t.paymentMethod[m] }))} />
      <TextField name="paidAt" label="Datum" type="date" required defaultValue={today} max={today} />
      <TextField name="note" label="Napomena" />
      <TextField name="fiscalReceiptNo" label="Broj fiskalnog računa" maxLength={80} hint="Sa fiskalnog računa izdatog na kasi/ESIR-u (PFR broj). Može se dodati i kasnije." />
      <FormMessage />
      <SubmitButton>Evidentiraj uplatu</SubmitButton>
      <p className="text-xs text-slate-500">Ovo je interna evidencija uplata. Fiskalni račun izdaje fiskalna kasa / ESIR ordinacije.</p>
    </ActionForm>
  );
}

function InlineError() {
  const { state } = useFormCtx();
  return state.status === "error" ? <span className="w-full text-xs text-red-600">{state.fieldErrors?.fiscalReceiptNo ?? state.message}</span> : null;
}

/** Add (or correct) the fiscal receipt number of an existing payment. */
export function FiscalNumberButton({ action, current }: { action: (p: ActionState, fd: FormData) => Promise<ActionState>; current: string | null }) {
  const [open, setOpen] = useState(false);
  if (!open) {
    return current
      ? <button type="button" onClick={() => setOpen(true)} className="text-xs text-slate-500 hover:underline">Fisk. račun: {current}</button>
      : <Button variant="ghost" size="sm" className="h-6 px-1.5 text-xs text-amber-700" onClick={() => setOpen(true)}>+ broj fiskalnog računa</Button>;
  }
  return (
    <ActionForm action={action} className="mt-1 flex flex-wrap items-center gap-2" onSuccess={() => setOpen(false)}>
      <input name="fiscalReceiptNo" required defaultValue={current ?? ""} placeholder="PFR broj" aria-label="Broj fiskalnog računa" className="h-8 w-56 rounded-md border border-slate-300 px-2 text-xs" />
      <SubmitButton size="sm" className="h-8 text-xs" pendingText="…">Sačuvaj</SubmitButton>
      <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setOpen(false)}>Odustani</Button>
      <InlineError />
    </ActionForm>
  );
}
