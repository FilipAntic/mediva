"use client";

import { ActionForm, CheckboxField, FormMessage, SubmitButton, TextField } from "@/components/form";
import type { ActionState } from "@/lib/action-state";

export function ClinicForm({ action, termsUrl, dpaUrl, termsVersion }: { action: (p: ActionState, fd: FormData) => Promise<ActionState>; termsUrl: string; dpaUrl: string | null; termsVersion: string }) {
  return (
    <ActionForm action={action} className="space-y-4">
      <TextField name="clinicName" label="Naziv ordinacije" required maxLength={120} placeholder="npr. Stomatološka ordinacija Osmeh" />
      <div className="grid grid-cols-2 gap-3">
        <TextField name="city" label="Grad" required maxLength={80} />
        <TextField name="phone" label="Telefon" maxLength={20} inputMode="tel" />
      </div>
      <TextField name="address" label="Adresa" maxLength={160} />
      <div className="grid grid-cols-[6rem_1fr] items-end gap-3">
        <TextField name="title" label="Titula" maxLength={40} placeholder="dr" />
        <CheckboxField name="isProvider" label="Radim sa pacijentima (pojavljujem se u kalendaru)" defaultChecked />
      </div>
      <CheckboxField
        name="acceptTerms"
        label={<>Prihvatam <a href={termsUrl} target="_blank" rel="noreferrer" className="text-teal-700 underline">uslove korišćenja</a> i {dpaUrl ? <a href={dpaUrl} target="_blank" rel="noreferrer" className="text-teal-700 underline">ugovor o obradi podataka</a> : <>ugovor o obradi podataka (tekst u pripremi)</>} (verzija {termsVersion}) u ime ordinacije.</>}
      />
      <FormMessage />
      <SubmitButton className="w-full">Napravite ordinaciju</SubmitButton>
    </ActionForm>
  );
}
