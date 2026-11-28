"use client";

import { ActionForm, FormMessage, SubmitButton, TextAreaField, TextField } from "@/components/form";
import type { ActionState } from "@/lib/action-state";

type Action = (p: ActionState, fd: FormData) => Promise<ActionState>;

export function PlanForm({ action, plan, children }: { action: Action; plan: string; children: React.ReactNode }) {
  return (
    <ActionForm action={action} className="space-y-4">
      <TextField name="plan" label="Paket (opis)" defaultValue={plan} maxLength={40} placeholder="npr. Pilot, Osnovni, Pro" className="max-w-xs" />
      {children}
      <FormMessage />
      <SubmitButton size="sm">Sačuvaj paket i module</SubmitButton>
    </ActionForm>
  );
}

export function StatusForm({ action, status }: { action: Action; status: "active" | "suspended" }) {
  if (status === "suspended") {
    return (
      <ActionForm action={action} className="space-y-3">
        <input type="hidden" name="status" value="active" />
        <p className="text-sm text-slate-600">Zaposleni ponovo dobijaju pristup. Podaci su sve vreme sačuvani.</p>
        <FormMessage />
        <SubmitButton size="sm">Aktiviraj ordinaciju</SubmitButton>
      </ActionForm>
    );
  }
  return (
    <ActionForm action={action} className="space-y-3">
      <input type="hidden" name="status" value="suspended" />
      <p className="text-sm text-slate-600">Niko iz ordinacije neće moći da se prijavi dok je ne aktivirate ponovo. Podaci se ne brišu.</p>
      <TextAreaField name="reason" label="Razlog" required rows={2} maxLength={300} placeholder="npr. neplaćena pretplata, zahtev ordinacije" />
      <FormMessage />
      <SubmitButton size="sm" variant="danger">Suspenduj ordinaciju</SubmitButton>
    </ActionForm>
  );
}
