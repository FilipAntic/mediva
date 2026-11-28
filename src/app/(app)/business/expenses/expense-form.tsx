"use client";

import { ActionForm, FormMessage, SelectField, SubmitButton, TextField } from "@/components/form";
import { t } from "@/i18n";
import type { ActionState } from "@/lib/action-state";
import { EXPENSE_CATEGORIES, PAYMENT_METHODS } from "@/lib/validation";

export function ExpenseForm({ action, today, locations, defaultLocationId }: {
  action: (p: ActionState, fd: FormData) => Promise<ActionState>;
  today: string;
  locations: { id: string; name: string }[];
  defaultLocationId: string;
}) {
  return (
    <ActionForm action={action} resetOnSuccess className="space-y-4">
      <SelectField name="category" label="Kategorija" required placeholder="Izaberite" options={EXPENSE_CATEGORIES.map((c) => ({ value: c, label: t.expenseCategory[c] }))} />
      <TextField name="description" label="Opis" required maxLength={200} placeholder="npr. kompozitni materijal, zakup za decembar" />
      <TextField name="amount" label="Iznos (RSD)" required inputMode="decimal" placeholder="npr. 12.500,00" />
      <div className="grid grid-cols-2 gap-3">
        <TextField name="paidOn" label="Datum plaćanja" type="date" required defaultValue={today} max={today} />
        <SelectField name="method" label="Način" defaultValue="transfer" options={PAYMENT_METHODS.map((m) => ({ value: m, label: t.paymentMethod[m] }))} />
      </div>
      <TextField name="supplier" label="Dobavljač" maxLength={120} />
      <TextField name="documentNo" label="Broj računa / dokumenta" maxLength={60} />
      {locations.length > 1 && (
        <SelectField
          name="locationId" label="Lokacija" defaultValue={defaultLocationId}
          options={[{ value: "", label: "Cela ordinacija" }, ...locations.map((l) => ({ value: l.id, label: l.name }))]}
        />
      )}
      <FormMessage />
      <SubmitButton>Evidentiraj trošak</SubmitButton>
    </ActionForm>
  );
}
