"use client";

import { ActionForm, FormMessage, SelectField, SubmitButton, TextField } from "@/components/form";
import type { ActionState } from "@/lib/action-state";

export function ManualTaskForm({ action, patientId, staff, today }: { action: (p: ActionState, fd: FormData) => Promise<ActionState>; patientId: string; staff: { id: string; name: string }[]; today: string }) {
  return (
    <ActionForm action={action} className="space-y-4">
      <input type="hidden" name="patientId" value={patientId} />
      <TextField name="reason" label="Razlog (bez medicinskih detalja)" required placeholder="npr. Pozvati radi zakazivanja sledeće posete" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <TextField name="dueDate" label="Rok" type="date" required defaultValue={today} />
        <SelectField name="priority" label="Prioritet" defaultValue="normal" options={[{ value: "high", label: "Visok" }, { value: "normal", label: "Normalan" }, { value: "low", label: "Nizak" }]} />
        <SelectField name="assignedToMembershipId" label="Dodeli" defaultValue="" placeholder="— nedodeljeno —" options={staff.map((s) => ({ value: s.id, label: s.name }))} />
      </div>
      <FormMessage />
      <SubmitButton>Napravi zadatak</SubmitButton>
    </ActionForm>
  );
}
