"use client";

import Link from "next/link";
import { ActionForm, CheckboxField, FormMessage, SelectField, SubmitButton } from "@/components/form";
import type { ActionState } from "@/lib/action-state";

export function SetupForm({ action }: { action: (p: ActionState, fd: FormData) => Promise<ActionState> }) {
  return (
    <ActionForm action={action} className="space-y-4">
      <SelectField
        name="hours"
        label="Radno vreme (radni dani)"
        defaultValue="08-16"
        options={[
          { value: "08-16", label: "Pon–Pet 08–16" },
          { value: "09-17", label: "Pon–Pet 09–17" },
          { value: "08-20", label: "Pon–Pet 08–20" },
          { value: "shifts", label: "Smene: pre podne / posle podne naizmenično" },
        ]}
        hint="Kasnije možete podesiti svaki dan posebno."
      />
      <CheckboxField name="saturday" label="Radimo subotom (08–14)" />
      <div className="grid grid-cols-2 gap-3">
        <SelectField name="chairs" label="Broj stolica" defaultValue="1" options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) }))} />
        <SelectField name="slotIntervalMin" label="Korak u kalendaru" defaultValue="15" options={[10, 15, 20, 30].map((n) => ({ value: String(n), label: `${n} min` }))} />
      </div>
      <FormMessage />
      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton>Sačuvaj i nastavi</SubmitButton>
        <Link href="/" className="text-sm text-slate-600 hover:text-slate-900">Preskoči — podesiću kasnije</Link>
      </div>
    </ActionForm>
  );
}
