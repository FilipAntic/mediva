"use client";

import { useState } from "react";
import { ActionForm, FormMessage, SelectField, SubmitButton, TextField, useFormCtx } from "@/components/form";
import { t } from "@/i18n";
import type { ActionState } from "@/lib/action-state";
import { PERMANENT_LOWER, PERMANENT_UPPER, PRIMARY_LOWER, PRIMARY_UPPER, SURFACES, surfaceLabel, surfaceName } from "@/lib/dental";
import { PLAN_PRIORITIES } from "@/lib/validation";

export type ProcedureOption = { id: string; name: string; defaultPrice: string | null; scope: string };

export function ToothSelect({ name = "toothNumber", value, onChange, label = "Zub" }: { name?: string; value: string; onChange: (v: string) => void; label?: string }) {
  const sorted = (list: number[]) => [...list].sort((a, b) => a - b);
  return (
    <div className="space-y-1.5">
      <label htmlFor={`${name}-sel`} className="block text-sm font-medium text-slate-700">{label}</label>
      <select id={`${name}-sel`} name={name} value={value} onChange={(e) => onChange(e.target.value)} className="block h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm">
        <option value="">Bez zuba (cela usta / opšte)</option>
        <optgroup label="Stalni zubi">{sorted([...PERMANENT_UPPER, ...PERMANENT_LOWER]).map((n) => <option key={n} value={n}>{n}</option>)}</optgroup>
        <optgroup label="Mlečni zubi">{sorted([...PRIMARY_UPPER, ...PRIMARY_LOWER]).map((n) => <option key={n} value={n}>{n}</option>)}</optgroup>
      </select>
    </div>
  );
}

export function SurfaceCheckboxes({ tooth, defaultValue = [] }: { tooth: number; defaultValue?: string[] }) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-medium text-slate-700">Površine</legend>
      <div className="flex flex-wrap gap-1.5">
        {SURFACES.map((s) => (
          <label key={s} className="cursor-pointer" title={surfaceName(s, tooth)}>
            <input type="checkbox" name="surfaces[]" value={s} defaultChecked={defaultValue.includes(s)} className="peer sr-only" />
            <span className="flex h-8 min-w-8 items-center justify-center rounded-md border border-slate-300 px-2 text-sm font-medium peer-checked:border-teal-700 peer-checked:bg-teal-700 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-teal-600">
              {surfaceLabel(s, tooth)}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function PriceField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { state } = useFormCtx();
  const error = state.status === "error" ? state.fieldErrors?.price : undefined;
  return (
    <div className="space-y-1.5">
      <label htmlFor="price" className="block text-sm font-medium text-slate-700">Cena (RSD)</label>
      <input id="price" name="price" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} placeholder="npr. 4.500,00" aria-invalid={!!error}
        className="block h-9 w-full rounded-lg border border-slate-300 px-3 text-sm aria-[invalid=true]:border-red-400" />
      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}

export interface PlanItemInitial {
  toothNumber: number | null;
  surfaces: string[];
  procedureId: string | null;
  description: string;
  price: string | null;
  plannedVisits: number;
  priority: string;
  estimatedDate: string | null;
  providerId: string | null;
  notes: string | null;
}

export function PlanItemForm({
  action, procedures, providers, initial, submitLabel = "Dodaj stavku",
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  procedures: ProcedureOption[];
  providers: { id: string; displayName: string }[];
  initial?: PlanItemInitial;
  submitLabel?: string;
}) {
  const [procedureId, setProcedureId] = useState(initial?.procedureId ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [price, setPrice] = useState(initial?.price ?? "");
  const [tooth, setTooth] = useState(initial?.toothNumber ? String(initial.toothNumber) : "");

  return (
    <ActionForm action={action} resetOnSuccess={!initial} onSuccess={() => { if (!initial) { setProcedureId(""); setDescription(""); setPrice(""); setTooth(""); } }} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <label htmlFor="procedureId" className="block text-sm font-medium text-slate-700">Procedura iz cenovnika</label>
          <select
            id="procedureId"
            name="procedureId"
            value={procedureId}
            onChange={(e) => {
              setProcedureId(e.target.value);
              const p = procedures.find((x) => x.id === e.target.value);
              if (p) {
                setDescription(p.name);
                if (p.defaultPrice) setPrice(p.defaultPrice.replace(".", ","));
              }
            }}
            className="block h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm"
          >
            <option value="">— bez procedure —</option>
            {procedures.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <ToothSelect value={tooth} onChange={setTooth} />
        <TextField name="description" label="Opis (vidi ga i pacijent)" required value={description} onChange={(e) => setDescription(e.target.value)} className="sm:col-span-2" />
        {tooth && <div className="sm:col-span-2"><SurfaceCheckboxes tooth={Number(tooth)} defaultValue={initial?.surfaces} key={tooth} /></div>}
        <PriceField value={price} onChange={setPrice} />
        <TextField name="plannedVisits" label="Broj poseta" type="number" min={1} max={50} defaultValue={String(initial?.plannedVisits ?? 1)} />
        <SelectField name="priority" label="Prioritet" defaultValue={initial?.priority ?? "normal"} options={PLAN_PRIORITIES.map((p) => ({ value: p, label: t.priority[p] }))} />
        <TextField name="estimatedDate" label="Okvirni datum" type="date" defaultValue={initial?.estimatedDate ?? ""} />
        <SelectField name="providerId" label="Doktor" defaultValue={initial?.providerId ?? ""} placeholder="—" options={providers.map((p) => ({ value: p.id, label: p.displayName }))} />
        <TextField name="notes" label="Interna napomena" defaultValue={initial?.notes ?? ""} />
      </div>
      <FormMessage />
      <SubmitButton size="sm">{submitLabel}</SubmitButton>
    </ActionForm>
  );
}
