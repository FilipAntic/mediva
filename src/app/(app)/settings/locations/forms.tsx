"use client";

import { ActionForm, FormMessage, SubmitButton, TextField } from "@/components/form";
import { WorkingHoursFields } from "@/components/scheduling/working-hours-fields";
import type { ActionState } from "@/lib/action-state";
import type { WorkingHours } from "@/lib/validation";

type Action = (p: ActionState, fd: FormData) => Promise<ActionState>;

export function LocationForm({ action, initial }: {
  action: Action;
  initial: { name: string; address: string | null; phone: string | null; workingHours: WorkingHours };
}) {
  return (
    <ActionForm action={action} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField name="name" label="Naziv" required maxLength={80} defaultValue={initial.name} placeholder="npr. Centar, Liman" />
        <TextField name="phone" label="Telefon" type="tel" defaultValue={initial.phone ?? ""} />
        <TextField name="address" label="Adresa" maxLength={200} defaultValue={initial.address ?? ""} className="sm:col-span-2" />
      </div>
      <div>
        <p className="mb-1 text-sm font-medium text-slate-700">Radno vreme</p>
        <WorkingHoursFields value={initial.workingHours} />
      </div>
      <FormMessage />
      <SubmitButton size="sm">Sačuvaj lokaciju</SubmitButton>
    </ActionForm>
  );
}

export function LocationActions({ makePrimary, toggle, active }: { makePrimary?: (p: ActionState) => Promise<ActionState>; toggle?: (p: ActionState) => Promise<ActionState>; active: boolean }) {
  return (
    <div className="flex flex-wrap items-start gap-2">
      {makePrimary && (
        <ActionForm action={makePrimary}>
          <SubmitButton size="sm" variant="secondary">Označi kao glavnu</SubmitButton>
          <FormMessage />
        </ActionForm>
      )}
      {toggle && (
        <ActionForm action={toggle} className="max-w-xs">
          <SubmitButton size="sm" variant={active ? "danger-outline" : "secondary"}>{active ? "Deaktiviraj" : "Aktiviraj"}</SubmitButton>
          <FormMessage />
        </ActionForm>
      )}
    </div>
  );
}
