"use client";

import { useState } from "react";
import { ActionForm, CheckboxField, FormMessage, SubmitButton, TextField } from "@/components/form";
import type { ActionState } from "@/lib/action-state";
import { SIGNUP_VERTICALS, type SignupVertical } from "@/lib/institution";
import { cn } from "@/lib/utils";

const COPY: Record<SignupVertical, { option: string; description: string; nameLabel: string; namePlaceholder: string; submit: string }> = {
  dental: {
    option: "Stomatološku ordinaciju", description: "Kalendar, karton, odontogram i planovi terapije.",
    nameLabel: "Naziv ordinacije", namePlaceholder: "npr. Stomatološka ordinacija Osmeh", submit: "Napravite ordinaciju",
  },
  laboratory: {
    option: "Mikrobiološku laboratoriju", description: "Protokoli, antibiogram, PDF nalazi i knjiga protokola.",
    nameLabel: "Naziv laboratorije", namePlaceholder: "npr. Mikrobiološka laboratorija Primer", submit: "Napravite laboratoriju",
  },
};

interface ClinicFormProps {
  action: (p: ActionState, fd: FormData) => Promise<ActionState>;
  defaultVertical: SignupVertical;
  termsUrl: string;
  dpaUrl: string | null;
  termsVersion: string;
}

export function ClinicForm({ action, defaultVertical, termsUrl, dpaUrl, termsVersion }: ClinicFormProps) {
  const [vertical, setVertical] = useState<SignupVertical>(defaultVertical);
  const copy = COPY[vertical];
  return (
    <ActionForm action={action} className="space-y-4">
      <input type="hidden" name="vertical" value={vertical} />
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium text-slate-700">Šta vodite?</legend>
        <div className="space-y-2">
          {SIGNUP_VERTICALS.map((v) => (
            <label key={v} className={cn("flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm", v === vertical ? "border-teal-600 bg-teal-50/50 ring-1 ring-teal-600" : "border-slate-200 hover:bg-slate-50")}>
              <input type="radio" name="verticalChoice" checked={v === vertical} onChange={() => setVertical(v)} className="mt-0.5 size-4 text-teal-700" />
              <span>
                <span className="block font-medium text-slate-900">{COPY[v].option}</span>
                <span className="block text-xs text-slate-500">{COPY[v].description}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <TextField name="clinicName" label={copy.nameLabel} required maxLength={120} placeholder={copy.namePlaceholder} />
      <div className="grid grid-cols-2 gap-3">
        <TextField name="city" label="Grad" required maxLength={80} />
        <TextField name="phone" label="Telefon" maxLength={20} inputMode="tel" />
      </div>
      <TextField name="address" label="Adresa" maxLength={160} />
      {vertical === "dental" && (
        <div className="grid grid-cols-[6rem_1fr] items-end gap-3">
          <TextField name="title" label="Titula" maxLength={40} placeholder="dr" />
          <CheckboxField name="isProvider" label="Radim sa pacijentima (pojavljujem se u kalendaru)" defaultChecked />
        </div>
      )}
      <CheckboxField
        name="acceptTerms"
        label={<>Prihvatam <a href={termsUrl} target="_blank" rel="noreferrer" className="text-teal-700 underline">uslove korišćenja</a> i {dpaUrl ? <a href={dpaUrl} target="_blank" rel="noreferrer" className="text-teal-700 underline">ugovor o obradi podataka</a> : <>ugovor o obradi podataka (tekst u pripremi)</>} (verzija {termsVersion}) u ime ordinacije.</>}
      />
      <FormMessage />
      <SubmitButton className="w-full">{copy.submit}</SubmitButton>
    </ActionForm>
  );
}
