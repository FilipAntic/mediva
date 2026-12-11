"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { ActionForm, CheckboxField, FormMessage, SubmitButton, TextField } from "@/components/form";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/action-state";

/** Correct diagnosis, who referred and pregnancy after the protocol was created. */
export function ProtocolDetailsForm({ action, initial }: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  initial: { diagnosis: string | null; referredBy: string | null; isPregnant: boolean };
}) {
  const [open, setOpen] = useState(false);
  if (!open) return <Button variant="secondary" onClick={() => setOpen(true)}><Pencil aria-hidden />Izmeni podatke</Button>;
  return (
    <ActionForm action={action} onSuccess={() => setOpen(false)} className="w-full space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <TextField name="diagnosis" label="Dijagnoza" defaultValue={initial.diagnosis ?? ""} maxLength={200} />
        <TextField name="referredBy" label="Ko šalje" defaultValue={initial.referredBy ?? ""} maxLength={200} hint="Prazno = po sopstvenom zahtevu." />
      </div>
      <CheckboxField name="isPregnant" label="Trudnica" defaultChecked={initial.isPregnant} hint="Važi za ovaj protokol (ovu posetu)." />
      <FormMessage />
      <div className="flex gap-2">
        <SubmitButton>Sačuvaj</SubmitButton>
        <Button variant="ghost" onClick={() => setOpen(false)}>Odustani</Button>
      </div>
    </ActionForm>
  );
}
