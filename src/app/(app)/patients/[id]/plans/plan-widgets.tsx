"use client";

import { ActionForm, FormMessage, SelectField, SubmitButton, TextAreaField, TextField, useFormCtx } from "@/components/form";
import type { ActionState } from "@/lib/action-state";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

export function PlanMetaForm({
  action, providers, initial, submitLabel,
}: {
  action: Action;
  providers: { id: string; displayName: string }[];
  initial?: { title: string; providerId: string | null; notes: string | null; patientNote: string | null };
  submitLabel: string;
}) {
  return (
    <ActionForm action={action} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField name="title" label="Naziv plana" required defaultValue={initial?.title ?? ""} placeholder="npr. Sanacija gornje vilice" />
        <SelectField name="providerId" label="Odgovorni doktor" defaultValue={initial?.providerId ?? ""} placeholder="—" options={providers.map((p) => ({ value: p.id, label: p.displayName }))} />
        <TextAreaField name="patientNote" label="Objašnjenje za pacijenta" rows={2} defaultValue={initial?.patientNote ?? ""} hint="Prikazuje se na verziji plana za pacijenta. Jednostavnim jezikom." className="sm:col-span-2" />
        <TextAreaField name="notes" label="Interna klinička napomena" rows={2} defaultValue={initial?.notes ?? ""} hint="Ne prikazuje se pacijentu." className="sm:col-span-2" />
      </div>
      <FormMessage />
      <SubmitButton size="sm">{submitLabel}</SubmitButton>
    </ActionForm>
  );
}

function ErrorLine() {
  const { state } = useFormCtx();
  return state.status === "error" ? <span className="block text-xs text-red-600">{state.message}</span> : null;
}

/** Small inline status buttons for a plan item or plan. */
export function StatusButtons({ options }: { options: { label: string; action: Action; status?: string; danger?: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-1">
      {options.map((o) => (
        <ActionForm key={o.label} action={o.action}>
          {o.status && <input type="hidden" name="status" value={o.status} />}
          <SubmitButton variant={o.danger ? "danger-outline" : "secondary"} size="sm" pendingText="…" className="h-7 px-2 text-xs">{o.label}</SubmitButton>
          <ErrorLine />
        </ActionForm>
      ))}
    </div>
  );
}
