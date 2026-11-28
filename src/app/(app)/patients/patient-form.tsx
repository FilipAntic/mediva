"use client";

import { ActionForm, CheckboxField, FormMessage, SelectField, SubmitButton, TextAreaField, TextField } from "@/components/form";
import { LinkButton } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { t } from "@/i18n";
import type { ActionState } from "@/lib/action-state";
import { SEX_VALUES } from "@/lib/validation";

export interface PatientFormValues {
  firstName?: string;
  lastName?: string;
  dateOfBirth?: string | null;
  sex?: string;
  nationalId?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  city?: string | null;
  adminNote?: string | null;
}

export function PatientForm({
  action,
  initial = {},
  mode,
  cancelHref,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  initial?: PatientFormValues;
  mode: "create" | "edit";
  cancelHref: string;
}) {
  return (
    <ActionForm action={action} className="space-y-6">
      <Card>
        <CardHeader title="Lični podaci" />
        <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField name="firstName" label="Ime" required defaultValue={initial.firstName} autoComplete="off" autoFocus={mode === "create"} />
          <TextField name="lastName" label="Prezime" required defaultValue={initial.lastName} autoComplete="off" />
          <TextField name="dateOfBirth" label="Datum rođenja" type="date" defaultValue={initial.dateOfBirth ?? ""} max={new Date().toISOString().slice(0, 10)} />
          <SelectField
            name="sex"
            label="Pol"
            defaultValue={initial.sex ?? "unknown"}
            options={SEX_VALUES.map((v) => ({ value: v, label: t.sex[v] }))}
          />
          <TextField
            name="nationalId"
            label="JMBG"
            inputMode="numeric"
            maxLength={13}
            defaultValue={initial.nationalId ?? ""}
            hint="Opciono. Unosi se samo kada je potrebno (npr. za dokumentaciju)."
            autoComplete="off"
          />
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Kontakt" />
        <CardBody className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <TextField name="phone" label="Telefon" type="tel" defaultValue={initial.phone ?? ""} placeholder="064 123 4567" />
          <TextField name="email" label="E-mail" type="email" defaultValue={initial.email ?? ""} />
          <TextField name="address" label="Adresa" defaultValue={initial.address ?? ""} />
          <TextField name="city" label="Mesto" defaultValue={initial.city ?? ""} />
          <TextAreaField
            name="adminNote"
            label="Administrativna napomena"
            className="sm:col-span-2"
            defaultValue={initial.adminNote ?? ""}
            hint="Samo organizacione napomene (npr. „preferira jutarnje termine”). Medicinske podatke unesite u anamnezu."
          />
        </CardBody>
      </Card>

      {mode === "create" && (
        <Card>
          <CardHeader title="Saglasnosti" description="Evidentirajte samo saglasnosti koje je pacijent izričito dao." />
          <CardBody className="space-y-3">
            <CheckboxField name="consentRemindersSms" label={t.consent.reminders_sms} />
            <CheckboxField name="consentRemindersEmail" label={t.consent.reminders_email} />
          </CardBody>
        </Card>
      )}

      <FormMessage />
      <div className="flex justify-end gap-2">
        <LinkButton href={cancelHref} variant="secondary">Otkaži</LinkButton>
        <SubmitButton>{mode === "create" ? "Sačuvaj pacijenta" : "Sačuvaj izmene"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
