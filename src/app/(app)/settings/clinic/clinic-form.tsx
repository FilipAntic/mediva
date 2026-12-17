"use client";

import { ActionForm, CheckboxField, FormMessage, SelectField, SubmitButton, TextField, fieldColumn, fieldLabelArea, inputBase } from "@/components/form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import type { ActionState } from "@/lib/action-state";

export function ClinicForm({
  action,
  initial,
  isLaboratory,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  /** A laboratory has no appointments: scheduling settings are kept as they are, not shown. */
  isLaboratory: boolean;
  initial: {
    name: string; timezone: string; slotIntervalMin: number; allowDoubleBooking: boolean;
    address: string | null; phone: string | null; email: string | null; taxId: string | null; registrationNo: string | null;
  };
}) {
  return (
    <ActionForm action={action} className="max-w-3xl space-y-6">
      <Card>
        <CardHeader title={isLaboratory ? "Podaci o ustanovi" : "Podaci o ordinaciji"} description={isLaboratory ? "Pravni podaci (sedište, PIB, matični broj) i kontakt — štampaju se na nalazima." : "Pravni podaci (sedište, PIB, matični broj) — koriste se na dokumentima."} />
        <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField name="name" label="Naziv" required defaultValue={initial.name} className="sm:col-span-2" />
          <TextField name="address" label="Adresa" defaultValue={initial.address ?? ""} className="sm:col-span-2" />
          <TextField name="phone" label="Telefon" type="tel" defaultValue={initial.phone ?? ""} />
          <TextField name="email" label="E-mail" type="email" defaultValue={initial.email ?? ""} />
          <TextField name="taxId" label="PIB" inputMode="numeric" maxLength={9} defaultValue={initial.taxId ?? ""} />
          <TextField name="registrationNo" label="Matični broj" inputMode="numeric" maxLength={8} defaultValue={initial.registrationNo ?? ""} />
        </CardBody>
      </Card>

      <p className="text-sm text-slate-500">
        {isLaboratory ? "Adresa i telefon svake laboratorije" : "Radno vreme, adresa i stolice po lokaciji"}: <a href="/settings/locations" className="text-teal-700 underline">Podešavanja → Lokacije</a>.
      </p>

      {isLaboratory ? (
        <>
          <input type="hidden" name="slotIntervalMin" value={String(initial.slotIntervalMin)} />
          <input type="hidden" name="timezone" value={initial.timezone} />
          {initial.allowDoubleBooking && <input type="hidden" name="allowDoubleBooking" value="on" />}
        </>
      ) : (
      <Card>
        <CardHeader title="Zakazivanje" />
        <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            name="slotIntervalMin"
            label="Korak termina"
            defaultValue={String(initial.slotIntervalMin)}
            options={[5, 10, 15, 20, 30, 60].map((n) => ({ value: String(n), label: `${n} min` }))}
          />
          <div className={fieldColumn}>
            <div className={fieldLabelArea}><label htmlFor="tz" className="block text-sm font-medium text-slate-700">Vremenska zona</label></div>
            <input id="tz" name="timezone" defaultValue={initial.timezone} className={inputBase} />
          </div>
          <CheckboxField
            name="allowDoubleBooking"
            className="sm:col-span-2"
            defaultChecked={initial.allowDoubleBooking}
            label="Dozvoli dvostruko zakazivanje"
            hint="Kada je uključeno, osoblje može svesno zakazati preklapajuće termine (uz potvrdu). Inače sistem to sprečava."
          />
        </CardBody>
      </Card>
      )}

      <FormMessage />
      <div className="flex justify-end"><SubmitButton>Sačuvaj podešavanja</SubmitButton></div>
    </ActionForm>
  );
}
