"use client";

import { ActionForm, FormMessage, SubmitButton, TextAreaField } from "@/components/form";
import { useFormCtx } from "@/components/form";
import type { ActionState } from "@/lib/action-state";
import { Alert } from "@/components/ui/alert";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

export function MedicalForm({
  action,
  initial,
}: {
  action: Action;
  initial: { allergies: string | null; chronicConditions: string | null; medications: string | null; medicalNotes: string | null };
}) {
  return (
    <ActionForm action={action} className="space-y-4">
      <TextAreaField name="allergies" label="Alergije" defaultValue={initial.allergies ?? ""} rows={2} hint="Lekovi, anestetici, lateks, materijali…" />
      <TextAreaField name="chronicConditions" label="Hronične bolesti i stanja" defaultValue={initial.chronicConditions ?? ""} rows={2} />
      <TextAreaField name="medications" label="Terapija koju pacijent uzima" defaultValue={initial.medications ?? ""} rows={2} hint="Npr. antikoagulantna terapija." />
      <TextAreaField name="medicalNotes" label="Ostale medicinski važne napomene" defaultValue={initial.medicalNotes ?? ""} rows={3} />
      <FormMessage />
      <div className="flex justify-end">
        <SubmitButton>Sačuvaj anamnezu</SubmitButton>
      </div>
    </ActionForm>
  );
}

function ConsentButton({ granted }: { granted: boolean }) {
  const { pending } = useFormCtx();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
    >
      {granted ? "Povuci saglasnost" : "Evidentiraj saglasnost"}
    </button>
  );
}

export function ConsentToggle({ action, type, granted }: { action: Action; type: string; granted: boolean }) {
  return (
    <ActionForm action={action} className="flex flex-col items-end gap-1">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="granted" value={granted ? "false" : "true"} />
      <ConsentButton granted={granted} />
      <ConsentError />
    </ActionForm>
  );
}

function ConsentError() {
  const { state } = useFormCtx();
  return state.status === "error" ? <span className="text-xs text-red-600">{state.message}</span> : null;
}

export function ArchiveButton({ action, archived }: { action: Action; archived: boolean }) {
  return (
    <ActionForm
      action={action}
      onSubmitCapture={(e) => {
        if (!archived && !window.confirm("Arhivirati pacijenta? Podaci ostaju sačuvani i pacijent se može vratiti.")) e.preventDefault();
      }}
    >
      {({ state }) => (
        <div className="flex flex-col items-end gap-1">
          <SubmitButton variant={archived ? "secondary" : "danger-outline"} pendingText="…">
            {archived ? "Vrati iz arhive" : "Arhiviraj"}
          </SubmitButton>
          {state.status === "error" && <span className="max-w-xs text-right text-xs text-red-600">{state.message}</span>}
        </div>
      )}
    </ActionForm>
  );
}

export function FlashMessage({ message }: { message: string }) {
  return <Alert tone="success" className="mb-4">{message}</Alert>;
}
