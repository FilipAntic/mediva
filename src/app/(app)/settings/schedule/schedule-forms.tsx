"use client";

import { ActionForm, SubmitButton, useFormCtx } from "@/components/form";
import type { ActionState } from "@/lib/action-state";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;
const input = "h-9 rounded-lg border border-slate-300 px-2.5 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20";

function RowStatus() {
  const { state } = useFormCtx();
  if (state.status === "error") {
    const msg = Object.values(state.fieldErrors ?? {})[0] ?? state.message;
    return <span className="text-xs text-red-600">{msg}</span>;
  }
  if (state.status === "success") return <span className="text-xs text-green-700">✓ {state.message}</span>;
  return null;
}

export function ProviderRow({ action, initial, linked }: { action: Action; initial?: { displayName: string; color: string; active: boolean }; linked?: boolean }) {
  return (
    <ActionForm action={action} resetOnSuccess={!initial} className="flex flex-wrap items-center gap-2 py-2">
      <input name="displayName" aria-label="Ime za kalendar" defaultValue={initial?.displayName} placeholder="Ime za kalendar" className={`${input} w-64`} required />
      <input name="color" type="color" aria-label="Boja" defaultValue={initial?.color ?? "#2563eb"} className="h-9 w-12 rounded border border-slate-300" />
      <label className="flex items-center gap-1.5 text-sm text-slate-600">
        <input type="checkbox" name="active" defaultChecked={initial?.active ?? true} className="size-4 rounded border-slate-300" /> Aktivan
      </label>
      {linked && <span className="text-xs text-slate-400">povezan sa zaposlenim</span>}
      <SubmitButton size="sm" variant={initial ? "secondary" : "primary"} pendingText="…">{initial ? "Sačuvaj" : "Dodaj"}</SubmitButton>
      <RowStatus />
    </ActionForm>
  );
}

export function ResourceRow({ action, initial, locations, defaultLocationId }: {
  action: Action;
  initial?: { name: string; kind: string; active: boolean; locationId: string };
  locations: { id: string; name: string; active: boolean }[];
  defaultLocationId: string;
}) {
  const choices = locations.filter((l) => l.active || l.id === initial?.locationId);
  return (
    <ActionForm action={action} resetOnSuccess={!initial} className="flex flex-wrap items-center gap-2 py-2">
      <input name="name" aria-label="Naziv" defaultValue={initial?.name} placeholder="npr. Stolica 3" className={`${input} w-56`} required />
      {choices.length > 1 ? (
        <select name="locationId" aria-label="Lokacija" defaultValue={initial?.locationId ?? defaultLocationId} className={input}>
          {choices.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </select>
      ) : (
        <input type="hidden" name="locationId" value={initial?.locationId ?? defaultLocationId} />
      )}
      <select name="kind" aria-label="Vrsta" defaultValue={initial?.kind ?? "chair"} className={input}>
        <option value="chair">Stolica</option>
        <option value="room">Prostorija</option>
      </select>
      <label className="flex items-center gap-1.5 text-sm text-slate-600">
        <input type="checkbox" name="active" defaultChecked={initial?.active ?? true} className="size-4 rounded border-slate-300" /> Aktivna
      </label>
      <SubmitButton size="sm" variant={initial ? "secondary" : "primary"} pendingText="…">{initial ? "Sačuvaj" : "Dodaj"}</SubmitButton>
      <RowStatus />
    </ActionForm>
  );
}

export function TypeRow({ action, initial }: { action: Action; initial?: { name: string; defaultDurationMin: number; color: string; active: boolean } }) {
  return (
    <ActionForm action={action} resetOnSuccess={!initial} className="flex flex-wrap items-center gap-2 py-2">
      <input name="name" aria-label="Naziv" defaultValue={initial?.name} placeholder="npr. Izbeljivanje" className={`${input} w-56`} required />
      <input name="defaultDurationMin" type="number" min={5} max={720} step={5} aria-label="Trajanje u minutima" defaultValue={initial?.defaultDurationMin ?? 30} className={`${input} w-20`} />
      <span className="text-sm text-slate-500">min</span>
      <input name="color" type="color" aria-label="Boja" defaultValue={initial?.color ?? "#0ea5e9"} className="h-9 w-12 rounded border border-slate-300" />
      <label className="flex items-center gap-1.5 text-sm text-slate-600">
        <input type="checkbox" name="active" defaultChecked={initial?.active ?? true} className="size-4 rounded border-slate-300" /> Aktivna
      </label>
      <SubmitButton size="sm" variant={initial ? "secondary" : "primary"} pendingText="…">{initial ? "Sačuvaj" : "Dodaj"}</SubmitButton>
      <RowStatus />
    </ActionForm>
  );
}
