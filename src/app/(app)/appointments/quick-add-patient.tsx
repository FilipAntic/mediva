"use client";

import { useId, useState, useTransition } from "react";
import { inputBase } from "@/components/form";
import { Button } from "@/components/ui/button";
import { draftFromSearch, type QuickPatientDraft } from "@/lib/quick-patient";
import { quickAddPatientAction } from "../patients/actions";
import type { PatientOption } from "./appointment-form";

/**
 * Adds a patient with only a name and phone while booking, then selects them. Lives inside the appointment form,
 * so it is not a <form> itself: its inputs have no `name` and Enter adds the patient instead of booking.
 */
export function QuickAddPatient({ query, onAdded, onCancel }: { query: string; onAdded: (p: PatientOption) => void; onCancel: () => void }) {
  const id = useId();
  const [draft, setDraft] = useState<QuickPatientDraft>(() => draftFromSearch(query));
  const [candidates, setCandidates] = useState<PatientOption[]>([]);
  const [errors, setErrors] = useState<{ message?: string; fields?: Record<string, string> }>({});
  const [pending, startTransition] = useTransition();
  const [focusKey] = useState<keyof QuickPatientDraft>(() => (!draft.firstName ? "firstName" : !draft.lastName ? "lastName" : "phone"));

  const submit = (ignoreDuplicates: boolean) =>
    startTransition(async () => {
      const result = await quickAddPatientAction({ ...draft, ignoreDuplicates });
      if (result.status === "created") return onAdded(result.patient);
      if (result.status === "duplicates") {
        setErrors({});
        return setCandidates(result.candidates);
      }
      if (result.status === "error") setErrors({ message: result.message, fields: result.fieldErrors });
    });

  const field = (key: keyof QuickPatientDraft, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div className="min-w-0">
      <label htmlFor={`${id}-${key}`} className="mb-1 block text-xs font-medium text-slate-600">{label}</label>
      <input
        id={`${id}-${key}`}
        className={inputBase}
        value={draft[key]}
        aria-invalid={!!errors.fields?.[key]}
        autoFocus={focusKey === key}
        onChange={(e) => {
          setDraft({ ...draft, [key]: e.target.value });
          setCandidates([]);
        }}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          e.preventDefault();
          submit(false);
        }}
        {...props}
      />
      {errors.fields?.[key] && <p className="mt-1 text-xs text-red-600">{errors.fields[key]}</p>}
    </div>
  );

  return (
    <div className="space-y-3 rounded-lg border border-teal-200 bg-teal-50/50 p-3" role="group" aria-label="Brzo dodavanje pacijenta">
      <p className="text-sm font-medium text-slate-900">Novi pacijent</p>
      <div className="grid gap-2 sm:grid-cols-3">
        {field("firstName", "Ime", { autoComplete: "off" })}
        {field("lastName", "Prezime", { autoComplete: "off" })}
        {field("phone", "Telefon", { type: "tel", autoComplete: "off" })}
      </div>
      <p className="text-xs text-slate-500">Ostale podatke (datum rođenja, JMBG, anamnezu) unesite kasnije u kartonu pacijenta.</p>
      {errors.message && !errors.fields && <p className="text-sm text-red-600">{errors.message}</p>}
      {candidates.length > 0 ? (
        <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
          <p className="text-sm font-medium text-amber-900">Možda je ovo već vaš pacijent:</p>
          <ul className="space-y-1">
            {candidates.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="min-w-0">
                  <span className="font-medium text-slate-900">{c.label}</span>
                  {c.sub && <span className="ml-2 text-xs text-slate-500">{c.sub}</span>}
                </span>
                <Button size="sm" variant="secondary" onClick={() => onAdded(c)}>Izaberi</Button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2 pt-1">
            <Button size="sm" disabled={pending} onClick={() => submit(true)}>Ipak dodaj novog pacijenta</Button>
            <Button size="sm" variant="ghost" onClick={onCancel}>Otkaži</Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button size="sm" disabled={pending} onClick={() => submit(false)}>{pending ? "Dodavanje…" : "Dodaj i izaberi"}</Button>
          <Button size="sm" variant="ghost" onClick={onCancel}>Otkaži</Button>
        </div>
      )}
    </div>
  );
}
