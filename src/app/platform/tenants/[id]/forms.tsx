"use client";

import { ActionForm, FormMessage, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/form";
import type { ActionState } from "@/lib/action-state";

type Action = (p: ActionState, fd: FormData) => Promise<ActionState>;

export interface PlanFormValues {
  plan: string;
  status: string;
  billingPeriod: string;
  currentPeriodEnd: string;
  graceUntil: string;
  note: string;
  limits: Record<string, string>;
}

const LIMIT_FIELDS: { key: string; label: string }[] = [
  { key: "users", label: "Članovi tima" },
  { key: "dentists", label: "Stomatolozi" },
  { key: "patients", label: "Aktivni pacijenti" },
  { key: "locations", label: "Lokacije" },
  { key: "storageMb", label: "Prostor (MB)" },
  { key: "aiMinutesPerMonth", label: "AI minuta mesečno" },
  { key: "sitePhotos", label: "Fotografije na sajtu" },
];

/** Manual subscription management (no payment provider yet). Blank limit = plan default, "-" = no limit. */
export function PlanForm({ action, values, defaults, children }: { action: Action; values: PlanFormValues; defaults: Record<string, string>; children: React.ReactNode }) {
  return (
    <ActionForm action={action} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <SelectField name="plan" label="Paket" defaultValue={values.plan} options={[{ value: "free", label: "Free" }, { value: "pro", label: "Pro" }, { value: "business", label: "Business" }]} />
        <SelectField name="status" label="Status" defaultValue={values.status} options={[{ value: "active", label: "Aktivna" }, { value: "past_due", label: "Plaćanje kasni" }, { value: "cancelled", label: "Otkazana" }]} />
        <SelectField name="billingPeriod" label="Obračun" defaultValue={values.billingPeriod} options={[{ value: "", label: "—" }, { value: "monthly", label: "Mesečno" }, { value: "yearly", label: "Godišnje" }]} />
        <TextField name="currentPeriodEnd" type="date" label="Plaćeno do" defaultValue={values.currentPeriodEnd} hint="Otkazana pretplata važi do ovog datuma." />
        <TextField name="graceUntil" type="date" label="Odlaganje do" defaultValue={values.graceUntil} hint="Za status „plaćanje kasni“." />
        <TextField name="note" label="Napomena" defaultValue={values.note} maxLength={200} />
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium text-slate-700">Izuzeci od ograničenja paketa</legend>
        <p className="mb-2 text-xs text-slate-500">Prazno = podrazumevano za paket, broj = posebno ograničenje, „-“ = bez ograničenja.</p>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {LIMIT_FIELDS.map((f) => (
            <TextField key={f.key} name={`limit_${f.key}`} label={f.label} defaultValue={values.limits[f.key] ?? ""} placeholder={defaults[f.key]} inputMode="numeric" />
          ))}
        </div>
      </fieldset>
      {children}
      <FormMessage />
      <SubmitButton size="sm">Sačuvaj paket</SubmitButton>
    </ActionForm>
  );
}

export function StatusForm({ action, status }: { action: Action; status: "active" | "suspended" }) {
  if (status === "suspended") {
    return (
      <ActionForm action={action} className="space-y-3">
        <input type="hidden" name="status" value="active" />
        <p className="text-sm text-slate-600">Zaposleni ponovo dobijaju pristup. Podaci su sve vreme sačuvani.</p>
        <FormMessage />
        <SubmitButton size="sm">Aktiviraj ordinaciju</SubmitButton>
      </ActionForm>
    );
  }
  return (
    <ActionForm action={action} className="space-y-3">
      <input type="hidden" name="status" value="suspended" />
      <p className="text-sm text-slate-600">Niko iz ordinacije neće moći da se prijavi dok je ne aktivirate ponovo. Podaci se ne brišu.</p>
      <TextAreaField name="reason" label="Razlog" required rows={2} maxLength={300} placeholder="npr. neplaćena pretplata, zahtev ordinacije" />
      <FormMessage />
      <SubmitButton size="sm" variant="danger">Suspenduj ordinaciju</SubmitButton>
    </ActionForm>
  );
}

/** Enter the clinic as Mediva support: the reason is shown to the clinic in its audit log. */
export function SupportForm({ action, minutes }: { action: Action; minutes: number }) {
  return (
    <ActionForm action={action} className="space-y-3">
      <TextAreaField name="reason" label="Razlog ulaska" required rows={2} maxLength={300} placeholder="npr. Vlasnik prijavio da ne vidi nalaz; provera." />
      <p className="text-xs text-slate-500">Ulazite sa pravima vlasnika na {minutes} minuta. Ulazak i razlog vidi ordinacija u dnevniku aktivnosti, a sve izmene se beleže pod vašim imenom.</p>
      <FormMessage />
      <SubmitButton>Uđi u ordinaciju (podrška)</SubmitButton>
    </ActionForm>
  );
}
