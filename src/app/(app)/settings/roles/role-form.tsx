"use client";

import { ActionForm, FormMessage, SubmitButton, TextField, useFormCtx } from "@/components/form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import type { ActionState } from "@/lib/action-state";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;
export type PermissionGroup = { key: string; label: string; items: { code: string; label: string; locked?: boolean }[] };

function PermissionError() {
  const { state } = useFormCtx();
  return state.status === "error" && state.fieldErrors?.permissions ? <p className="text-xs text-red-600">{state.fieldErrors.permissions}</p> : null;
}

export function RoleForm({
  action, groups, initial, readOnlyName,
}: {
  action: Action;
  groups: PermissionGroup[];
  initial: { name: string; description: string | null; permissions: string[] };
  readOnlyName?: boolean;
}) {
  return (
    <ActionForm action={action} className="max-w-3xl space-y-6">
      <Card>
        <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField name="name" label="Naziv uloge" required defaultValue={initial.name} readOnly={readOnlyName} />
          <TextField name="description" label="Opis" defaultValue={initial.description ?? ""} />
        </CardBody>
      </Card>
      {groups.map((g) => (
        <Card key={g.key}>
          <CardHeader title={g.label} />
          <CardBody className="space-y-2">
            {g.items.map((p) => (
              <label key={p.code} className="flex items-start gap-2.5 text-sm">
                {p.locked && <input type="hidden" name="permissions[]" value={p.code} />}
                <input
                  type="checkbox"
                  name={p.locked ? undefined : "permissions[]"}
                  value={p.code}
                  defaultChecked={initial.permissions.includes(p.code) || p.locked}
                  disabled={p.locked}
                  className="mt-0.5 size-4 rounded border-slate-300"
                />
                <span>
                  <span className="text-slate-800">{p.label}</span>
                  <span className="ml-2 font-mono text-xs text-slate-400">{p.code}</span>
                  {p.locked && <span className="block text-xs text-slate-500">Obavezno za vlasnika (zaštita od gubitka pristupa).</span>}
                </span>
              </label>
            ))}
          </CardBody>
        </Card>
      ))}
      <PermissionError />
      <FormMessage />
      <div className="flex justify-end"><SubmitButton>Sačuvaj ulogu</SubmitButton></div>
    </ActionForm>
  );
}

export function DeleteRoleButton({ action }: { action: (prev: ActionState) => Promise<ActionState> }) {
  return (
    <ActionForm action={action} className="space-y-2">
      <FormMessage />
      <SubmitButton variant="danger-outline" size="sm" pendingText="Brisanje…">Obriši ulogu</SubmitButton>
    </ActionForm>
  );
}
