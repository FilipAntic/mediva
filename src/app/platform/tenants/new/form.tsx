"use client";

import { useState } from "react";
import { ActionForm, SelectField, CheckboxField, FormMessage, SubmitButton, TextField } from "@/components/form";
import { onboardTenantAction } from "../../actions";

/** "Stomatološka ordinacija Osmeh" → "osmeh"-like slug suggestion (Latin, no diacritics). */
function slugify(name: string) {
  const map: Record<string, string> = { č: "c", ć: "c", š: "s", ž: "z", đ: "dj" };
  return name
    .toLowerCase()
    .replace(/[čćšžđ]/g, (c) => map[c])
    .replace(/\b(stomatoloska|ordinacija|dr|stom|zubna|klinika|doo|d\.o\.o)\b\.?/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

export function NewTenantForm({ modules }: { modules: React.ReactNode }) {
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false);
  return (
    <ActionForm action={onboardTenantAction} className="space-y-6">
      <section className="space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Ordinacija</h2>
        <TextField name="name" label="Naziv" required maxLength={120} onChange={(e) => { if (!touched) setSlug(slugify(e.target.value)); }} />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField
            name="slug" label="Oznaka (jedinstvena)" required value={slug}
            onChange={(e) => { setTouched(true); setSlug(e.target.value.toLowerCase()); }}
            hint="Mala slova, cifre i crtica. Koristi se interno i za buduću web adresu."
          />
          <SelectField name="plan" label="Paket" defaultValue="free" options={[{ value: "free", label: "Free" }, { value: "pro", label: "Pro" }, { value: "business", label: "Business" }]} />
          <SelectField
            name="vertical" label="Vrsta ustanove" defaultValue="dental"
            options={[{ value: "dental", label: "Stomatološka ordinacija" }, { value: "laboratory", label: "Laboratorija" }]}
            hint="Određuje module, uloge i podrazumevana podešavanja. Kasnije se ne menja."
          />
        </div>
      </section>
      <section className="space-y-4">
        <h2 className="text-sm font-semibold text-slate-900">Vlasnik</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField name="ownerName" label="Ime i prezime" required maxLength={120} />
          <TextField name="ownerEmail" label="E-mail" type="email" required autoComplete="off" />
          <TextField name="ownerTitle" label="Titula" maxLength={40} placeholder="dr stom." />
        </div>
        <CheckboxField name="ownerIsProvider" label="Vlasnik radi sa pacijentima (doktor u kalendaru)" defaultChecked />
        <p className="text-xs text-slate-500">Ako osoba već ima Mediva nalog, samo dobija pristup. U suprotnom dobija e-mail pozivnicu za postavljanje lozinke.</p>
      </section>
      {modules}
      <FormMessage />
      <SubmitButton pendingText="Kreiranje…">Kreiraj ordinaciju i pozovi vlasnika</SubmitButton>
    </ActionForm>
  );
}
