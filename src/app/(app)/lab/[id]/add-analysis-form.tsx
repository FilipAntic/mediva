"use client";

import { ActionForm, FormMessage, SelectField, SubmitButton } from "@/components/form";
import type { ActionState } from "@/lib/action-state";

export function AddAnalysisForm({ action, testTypes }: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  testTypes: { id: string; label: string }[];
}) {
  return (
    <ActionForm action={action} className="flex flex-wrap items-end gap-3">
      <SelectField name="testTypeId" label="Analiza" placeholder="Izaberite…" options={testTypes.map((t) => ({ value: t.id, label: t.label }))} className="min-w-80 flex-1" />
      <SubmitButton variant="secondary">Dodaj</SubmitButton>
      <div className="w-full"><FormMessage /></div>
    </ActionForm>
  );
}
