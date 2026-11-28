"use client";

import { useState } from "react";
import { ActionForm, CheckboxField, FormMessage, SubmitButton, TextAreaField, TextField, useFormCtx } from "@/components/form";
import { Button } from "@/components/ui/button";
import { SurfaceCheckboxes, ToothSelect, type ProcedureOption } from "@/components/dental/plan-item-form";
import type { ActionState } from "@/lib/action-state";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

export interface NoteValues {
  chiefComplaint: string | null;
  findings: string | null;
  diagnosisCode: string | null;
  diagnosisText: string | null;
  treatmentText: string | null;
  recommendations: string | null;
  followUpDate: string | null;
}

/** Per-field AI provenance shown under the field (quote from the dictation) and highlight color. */
export type AiFieldMeta = Partial<Record<keyof NoteValues, { evidence: string | null; uncertain: boolean }>>;

function aiProps(meta: AiFieldMeta | undefined, key: keyof NoteValues, base: string, fallbackHint?: string) {
  const m = meta?.[key];
  if (!m) return { className: base, hint: fallbackHint };
  return {
    className: `${base} rounded-lg p-2 -m-2 ring-2 ${m.uncertain ? "ring-amber-300 bg-amber-50/60" : "ring-teal-200 bg-teal-50/40"}`,
    hint: `${m.uncertain ? "⚠ Proverite — nesiguran AI predlog. " : "AI predlog. "}${m.evidence ? `Iz diktata: „${m.evidence}”` : ""}`,
  };
}

function NoteFields({ v, ai }: { v?: Partial<NoteValues>; ai?: AiFieldMeta }) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <TextAreaField name="chiefComplaint" label="Razlog dolaska / tegobe" rows={2} defaultValue={v?.chiefComplaint ?? ""} {...aiProps(ai, "chiefComplaint", "sm:col-span-2")} />
      <TextAreaField name="findings" label="Klinički nalaz" rows={3} defaultValue={v?.findings ?? ""} {...aiProps(ai, "findings", "sm:col-span-2")} />
      <TextField name="diagnosisCode" label="Šifra dijagnoze (MKB-10)" placeholder="npr. K02.1" defaultValue={v?.diagnosisCode ?? ""} {...aiProps(ai, "diagnosisCode", "")} />
      <TextField name="diagnosisText" label="Dijagnoza" defaultValue={v?.diagnosisText ?? ""} {...aiProps(ai, "diagnosisText", "")} />
      <TextAreaField name="treatmentText" label="Urađeno" rows={3} defaultValue={v?.treatmentText ?? ""} {...aiProps(ai, "treatmentText", "sm:col-span-2")} />
      <TextAreaField name="recommendations" label="Preporuke i uputstva" rows={2} defaultValue={v?.recommendations ?? ""} {...aiProps(ai, "recommendations", "sm:col-span-2")} />
      <TextField name="followUpDate" label="Kontrola zakazati do" type="date" defaultValue={v?.followUpDate ?? ""} {...aiProps(ai, "followUpDate", "", "Datum koji odredi doktor ima prednost nad opštim podsetnicima.")} />
    </div>
  );
}

export function NoteEditor({
  action, initial, canSign, ai, aiExtractionId,
}: { action: Action; initial?: NoteValues; canSign: boolean; ai?: AiFieldMeta; aiExtractionId?: string | null }) {
  return (
    <ActionForm action={action} className="space-y-4">
      {aiExtractionId && <input type="hidden" name="aiExtractionId" value={aiExtractionId} />}
      <NoteFields v={initial} ai={ai} />
      <FormMessage />
      <div className="flex flex-wrap items-center justify-end gap-2">
        <SubmitButton variant="secondary" name="intent" value="draft">Sačuvaj nacrt</SubmitButton>
        {canSign && <SubmitButton name="intent" value="sign" pendingText="Potpisivanje…">Sačuvaj i potpiši</SubmitButton>}
      </div>
      {canSign && <p className="text-right text-xs text-slate-500">Potpisana beleška se više ne može menjati — ispravke se unose kao dopuna sa razlogom.</p>}
    </ActionForm>
  );
}

export function AmendForm({ action, current }: { action: Action; current: NoteValues }) {
  return (
    <ActionForm action={action} className="space-y-4">
      <NoteFields v={current} />
      <TextAreaField name="amendmentReason" label="Razlog dopune / ispravke" required rows={2} />
      <FormMessage />
      <div className="flex justify-end"><SubmitButton>Sačuvaj i potpiši dopunu</SubmitButton></div>
    </ActionForm>
  );
}

export interface OpenPlanItem { id: string; label: string; toothNumber: number | null; surfaces: string[]; description: string; price: string | null; procedureId: string | null }

export function TreatmentForm({ action, procedures, planItems }: { action: Action; procedures: ProcedureOption[]; planItems: OpenPlanItem[] }) {
  const [planItemId, setPlanItemId] = useState("");
  const [procedureId, setProcedureId] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState("");
  const [tooth, setTooth] = useState("");
  const [surfaces, setSurfaces] = useState<string[]>([]);
  const reset = () => { setPlanItemId(""); setProcedureId(""); setDescription(""); setPrice(""); setTooth(""); setSurfaces([]); };

  return (
    <ActionForm action={action} resetOnSuccess onSuccess={reset} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {planItems.length > 0 && (
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="planItemId" className="block text-sm font-medium text-slate-700">Iz plana terapije</label>
            <select
              id="planItemId"
              name="planItemId"
              value={planItemId}
              onChange={(e) => {
                setPlanItemId(e.target.value);
                const it = planItems.find((p) => p.id === e.target.value);
                if (it) {
                  setDescription(it.description);
                  setTooth(it.toothNumber ? String(it.toothNumber) : "");
                  setSurfaces(it.surfaces);
                  setProcedureId(it.procedureId ?? "");
                  if (it.price) setPrice(it.price.replace(".", ","));
                }
              }}
              className="block h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm"
            >
              <option value="">— van plana —</option>
              {planItems.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </select>
          </div>
        )}
        <div className="space-y-1.5">
          <label htmlFor="t-proc" className="block text-sm font-medium text-slate-700">Procedura</label>
          <select
            id="t-proc"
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
            <option value="">—</option>
            {procedures.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </div>
        <ToothSelect value={tooth} onChange={setTooth} />
        {tooth && <div className="sm:col-span-2"><SurfaceCheckboxes key={`${tooth}-${surfaces.join("")}`} tooth={Number(tooth)} defaultValue={surfaces} /></div>}
        <TextField name="description" label="Opis usluge" required value={description} onChange={(e) => setDescription(e.target.value)} className="sm:col-span-2" />
        <TextField name="price" label="Cena (RSD)" required inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="npr. 4.500,00" />
        <TextField name="notes" label="Napomena" />
        {planItemId && <CheckboxField name="completePlanItem" defaultChecked label="Ovim je stavka plana završena" className="sm:col-span-2" />}
      </div>
      <FormMessage />
      <div className="flex justify-end"><SubmitButton>Evidentiraj uslugu</SubmitButton></div>
    </ActionForm>
  );
}

export function VoidButton({ action, label = "Storniraj" }: { action: Action; label?: string }) {
  const [open, setOpen] = useState(false);
  if (!open) return <Button variant="ghost" size="sm" className="h-7 px-2 text-xs text-red-700" onClick={() => setOpen(true)}>{label}</Button>;
  return (
    <ActionForm action={action} className="flex flex-wrap items-center gap-2">
      <input name="reason" required placeholder="Razlog storniranja" aria-label="Razlog storniranja" className="h-8 w-56 rounded-md border border-slate-300 px-2 text-xs" />
      <SubmitButton variant="danger-outline" size="sm" className="h-8 text-xs" pendingText="…">Potvrdi</SubmitButton>
      <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => setOpen(false)}>Odustani</Button>
      <VoidError />
    </ActionForm>
  );
}

function VoidError() {
  const { state } = useFormCtx();
  return state.status === "error" ? <span className="w-full text-xs text-red-600">{state.fieldErrors?.reason ?? state.message}</span> : null;
}

export function CloseVisitButton({ action }: { action: (prev: ActionState) => Promise<ActionState> }) {
  return (
    <ActionForm action={action} className="flex flex-col items-end gap-1">
      <SubmitButton variant="secondary" size="sm" pendingText="Zatvaranje…">Zatvori posetu</SubmitButton>
      <VoidError />
    </ActionForm>
  );
}
