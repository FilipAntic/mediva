"use client";

import { ActionForm, FormMessage, SelectField, SubmitButton, TextField } from "@/components/form";
import { inputBase } from "@/components/form";
import type { ActionState } from "@/lib/action-state";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/** Price and name of one test type, edited in place. */
export function TestTypeRow({ action, name, groupName, price, active }: { action: Action; name: string; groupName: string; price: string; active: boolean }) {
  return (
    <ActionForm action={action} className="grid grid-cols-1 items-center gap-2 py-2 sm:grid-cols-[minmax(0,1fr)_8rem_auto_auto]">
      <input type="hidden" name="groupName" value={groupName} />
      <input name="name" defaultValue={name} aria-label="Naziv analize" className={inputBase} />
      <input name="price" defaultValue={price} aria-label={`Cena: ${name}`} placeholder="Unesite cenu" inputMode="decimal" className={`${inputBase} text-right tabular-nums`} />
      <label className="flex items-center gap-1.5 text-xs text-slate-600">
        <input type="checkbox" name="active" defaultChecked={active} className="size-4 rounded border-slate-300" />
        Aktivna
      </label>
      <SubmitButton variant="secondary" size="sm">Sačuvaj</SubmitButton>
      <div className="sm:col-span-4"><FormMessage /></div>
    </ActionForm>
  );
}

export function ToggleActive({ action, kind, active, label }: { action: Action; kind: string; active: boolean; label: string }) {
  return (
    <ActionForm action={action} className="inline">
      <input type="hidden" name="kind" value={kind} />
      {!active && <input type="hidden" name="active" value="on" />}
      <SubmitButton variant="link" size="sm" aria-label={`${active ? "Isključi" : "Uključi"}: ${label}`}>{active ? "Isključi" : "Uključi"}</SubmitButton>
    </ActionForm>
  );
}

export function AddByNameForm({ action, label, extraField }: { action: Action; label: string; extraField?: { name: string; label: string; options?: string[] } }) {
  return (
    <ActionForm action={action} resetOnSuccess className="flex flex-wrap items-end gap-2">
      <TextField name="name" label={label} className="min-w-56 flex-1" />
      {extraField && (extraField.options ? (
        <SelectField name={extraField.name} label={extraField.label} options={extraField.options.map((o) => ({ value: o, label: o }))} />
      ) : (
        <TextField name={extraField.name} label={extraField.label} />
      ))}
      <SubmitButton variant="secondary">Dodaj</SubmitButton>
      <div className="w-full"><FormMessage /></div>
    </ActionForm>
  );
}

export function AddCommentForm({ action, testTypes }: { action: Action; testTypes: { id: string; name: string }[] }) {
  return (
    <ActionForm action={action} resetOnSuccess className="flex flex-wrap items-end gap-2">
      <SelectField name="testTypeId" label="Za analizu" placeholder="Sve analize" options={testTypes.map((t) => ({ value: t.id, label: t.name }))} className="min-w-56" />
      <TextField name="text" label="Tekst komentara" className="min-w-72 flex-1" />
      <SubmitButton variant="secondary">Dodaj</SubmitButton>
      <div className="w-full"><FormMessage /></div>
    </ActionForm>
  );
}

export function NewTestTypeForm({ action, groups }: { action: Action; groups: string[] }) {
  return (
    <ActionForm action={action} resetOnSuccess className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="active" value="on" />
      <TextField name="name" label="Naziv" className="min-w-56 flex-1" />
      <SelectField name="groupName" label="Grupa" options={groups.map((g) => ({ value: g, label: g }))} />
      <TextField name="price" label="Cena (RSD)" inputMode="decimal" className="w-32" />
      <SubmitButton variant="secondary">Dodaj</SubmitButton>
      <div className="w-full"><FormMessage /></div>
    </ActionForm>
  );
}

export function FooterForm({ action, footer }: { action: Action; footer: string }) {
  return (
    <ActionForm action={action} className="space-y-2">
      <textarea name="footer" defaultValue={footer} rows={3} maxLength={600} aria-label="Tekst na dnu nalaza" className={inputBase} />
      <FormMessage />
      <SubmitButton variant="secondary" size="sm">Sačuvaj</SubmitButton>
    </ActionForm>
  );
}
