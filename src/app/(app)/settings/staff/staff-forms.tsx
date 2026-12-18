"use client";

import { ActionForm, CheckboxField, FormMessage, SubmitButton, TextField, useFormCtx } from "@/components/form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import type { ActionState } from "@/lib/action-state";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;
type RoleOption = { id: string; name: string; description: string | null };

function RoleCheckboxes({ roles, selected }: { roles: RoleOption[]; selected: string[] }) {
  const { state } = useFormCtx();
  const error = state.status === "error" ? state.fieldErrors?.roleIds : undefined;
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-sm font-medium text-slate-700">Uloge<span className="ml-0.5 text-red-600">*</span></legend>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {roles.map((r) => (
          <label key={r.id} className="flex items-start gap-2 rounded-lg border border-slate-200 px-3 py-2 hover:bg-slate-50">
            <input type="checkbox" name="roleIds[]" value={r.id} defaultChecked={selected.includes(r.id)} className="mt-0.5 size-4 rounded border-slate-300" />
            <span>
              <span className="block text-sm font-medium text-slate-800">{r.name}</span>
              {r.description && <span className="block text-xs text-slate-500">{r.description}</span>}
            </span>
          </label>
        ))}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
    </fieldset>
  );
}

// autoComplete="off": these fields describe another person, so the browser must not offer the signed-in user's own
// saved name and e-mail (phones otherwise fill them in on focus).
export function InviteForm({ action, roles }: { action: Action; roles: RoleOption[] }) {
  return (
    <Card>
      <CardHeader title="Pozovi zaposlenog" description="Zaposleni dobija e-mail sa linkom za postavljanje lozinke." />
      <CardBody>
        <ActionForm action={action} resetOnSuccess className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TextField name="fullName" label="Ime i prezime" required autoComplete="off" />
            <TextField name="email" label="E-mail" type="email" required autoComplete="off" />
            <TextField name="title" label="Titula" placeholder="npr. dr stom." autoComplete="off" />
          </div>
          <RoleCheckboxes roles={roles} selected={[]} />
          <CheckboxField name="isProvider" label="Prima pacijente (prikazuje se kao doktor u kalendaru)" />
          <FormMessage />
          <div className="flex justify-end"><SubmitButton pendingText="Slanje…">Pošalji pozivnicu</SubmitButton></div>
        </ActionForm>
      </CardBody>
    </Card>
  );
}

export function EditStaffForm({
  action, roles, initial,
}: {
  action: Action;
  roles: RoleOption[];
  initial: { fullName: string; title: string | null; roleIds: string[]; isProvider: boolean; email: string };
}) {
  return (
    <ActionForm action={action} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField name="fullName" label="Ime i prezime" required defaultValue={initial.fullName} autoComplete="off" />
        <TextField name="title" label="Titula" defaultValue={initial.title ?? ""} autoComplete="off" />
      </div>
      <p className="text-sm text-slate-500">E-mail: {initial.email}</p>
      <RoleCheckboxes roles={roles} selected={initial.roleIds} />
      <CheckboxField name="isProvider" defaultChecked={initial.isProvider} label="Prima pacijente (prikazuje se kao doktor u kalendaru)" />
      <FormMessage />
      <div className="flex justify-end"><SubmitButton>Sačuvaj</SubmitButton></div>
    </ActionForm>
  );
}

export function StatusToggle({ action, active }: { action: Action; active: boolean }) {
  return (
    <ActionForm action={action} className="space-y-2">
      <p className="text-sm text-slate-600">
        {active ? "Deaktivirani zaposleni ne mogu da pristupe ordinaciji. Istorija rada ostaje sačuvana." : "Ponovo omogućite pristup ordinaciji."}
      </p>
      <FormMessage />
      <SubmitButton variant={active ? "danger-outline" : "secondary"}>{active ? "Deaktiviraj nalog" : "Aktiviraj nalog"}</SubmitButton>
    </ActionForm>
  );
}
