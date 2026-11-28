"use client";

import { useState } from "react";
import { ActionForm, CheckboxField, FormMessage, SelectField, SubmitButton, TextField, inputBase } from "@/components/form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { t } from "@/i18n";
import type { ActionState } from "@/lib/action-state";
import type { WorkingHours } from "@/lib/validation";

const DAYS = ["1", "2", "3", "4", "5", "6", "7"] as const;

function DayRow({ day, intervals }: { day: (typeof DAYS)[number]; intervals: { start: string; end: string }[] }) {
  const [open, setOpen] = useState(intervals.length > 0);
  const [split, setSplit] = useState(intervals.length > 1);
  const first = intervals[0] ?? { start: "08:00", end: "16:00" };
  const second = intervals[1] ?? { start: "", end: "" };
  const time = "h-9 w-28 rounded-lg border border-slate-300 px-2 text-sm disabled:bg-slate-50 disabled:text-slate-400";
  return (
    <div className="flex flex-wrap items-center gap-3 py-2">
      <label className="flex w-36 items-center gap-2 text-sm font-medium text-slate-800">
        <input type="checkbox" name={`wh_${day}_open`} checked={open} onChange={(e) => setOpen(e.target.checked)} className="size-4 rounded border-slate-300" />
        {t.weekdays[day]}
      </label>
      {open ? (
        <>
          <input type="time" step={300} name={`wh_${day}_start`} defaultValue={first.start} className={time} aria-label={`${t.weekdays[day]} od`} />
          <span className="text-slate-400">–</span>
          <input type="time" step={300} name={`wh_${day}_end`} defaultValue={first.end} className={time} aria-label={`${t.weekdays[day]} do`} />
          {split ? (
            <>
              <span className="text-sm text-slate-500">i</span>
              <input type="time" step={300} name={`wh_${day}_start2`} defaultValue={second.start} className={time} aria-label={`${t.weekdays[day]} druga smena od`} />
              <span className="text-slate-400">–</span>
              <input type="time" step={300} name={`wh_${day}_end2`} defaultValue={second.end} className={time} aria-label={`${t.weekdays[day]} druga smena do`} />
              <button type="button" className="text-xs text-slate-500 hover:underline" onClick={() => setSplit(false)}>ukloni pauzu</button>
            </>
          ) : (
            <button type="button" className="text-xs text-teal-700 hover:underline" onClick={() => setSplit(true)}>+ podeljeno radno vreme</button>
          )}
        </>
      ) : (
        <span className="text-sm text-slate-400">Ne radi</span>
      )}
    </div>
  );
}

export function ClinicForm({
  action,
  initial,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  initial: {
    name: string; timezone: string; slotIntervalMin: number; allowDoubleBooking: boolean;
    address: string | null; phone: string | null; email: string | null; taxId: string | null; registrationNo: string | null;
    workingHours: WorkingHours;
  };
}) {
  return (
    <ActionForm action={action} className="max-w-3xl space-y-6">
      <Card>
        <CardHeader title="Podaci o ordinaciji" />
        <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField name="name" label="Naziv" required defaultValue={initial.name} className="sm:col-span-2" />
          <TextField name="address" label="Adresa" defaultValue={initial.address ?? ""} className="sm:col-span-2" />
          <TextField name="phone" label="Telefon" type="tel" defaultValue={initial.phone ?? ""} />
          <TextField name="email" label="E-mail" type="email" defaultValue={initial.email ?? ""} />
          <TextField name="taxId" label="PIB" inputMode="numeric" maxLength={9} defaultValue={initial.taxId ?? ""} />
          <TextField name="registrationNo" label="Matični broj" inputMode="numeric" maxLength={8} defaultValue={initial.registrationNo ?? ""} />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Radno vreme" description="Koristi se za prikaz kalendara i predlog slobodnih termina." />
        <CardBody className="divide-y divide-slate-100">
          {DAYS.map((d) => <DayRow key={d} day={d} intervals={initial.workingHours[d] ?? []} />)}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Zakazivanje" />
        <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <SelectField
            name="slotIntervalMin"
            label="Korak termina"
            defaultValue={String(initial.slotIntervalMin)}
            options={[5, 10, 15, 20, 30, 60].map((n) => ({ value: String(n), label: `${n} min` }))}
          />
          <div className="space-y-1.5">
            <label htmlFor="tz" className="block text-sm font-medium text-slate-700">Vremenska zona</label>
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

      <FormMessage />
      <div className="flex justify-end"><SubmitButton>Sačuvaj podešavanja</SubmitButton></div>
    </ActionForm>
  );
}
