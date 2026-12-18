"use client";

import { ActionForm, CheckboxField, FormMessage, SubmitButton, TextField } from "@/components/form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { TestTypePicker, useSelection, type TestTypeOption } from "@/components/lab/test-type-picker";
import { Alert } from "@/components/ui/alert";
import { countWithoutPrice } from "@/lib/lab/test-price";
import { formatMoney, fromPara, sumPara } from "@/lib/money";
import { createLabProtocolAction } from "../actions";

export function NewProtocolForm({ patientId, testTypes }: { patientId: string; testTypes: TestTypeOption[] }) {
  const { selected, toggle } = useSelection();
  const chosen = testTypes.filter((t) => selected.has(t.id));
  const total = sumPara(chosen.map((t) => t.price));
  const unpricedCount = countWithoutPrice(chosen);

  return (
    <ActionForm action={createLabProtocolAction} className="space-y-4">
      <input type="hidden" name="patientId" value={patientId} />
      {[...selected].map((id) => <input key={id} type="hidden" name="testTypeIds[]" value={id} />)}
      <Card>
        <CardHeader title="Podaci protokola" />
        <CardBody className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField name="diagnosis" label="Dijagnoza" maxLength={200} />
            <TextField name="referredBy" label="Ko šalje" maxLength={200} hint="Prazno = po sopstvenom zahtevu." />
          </div>
          <CheckboxField name="isPregnant" label="Trudnica" />
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Analize" description={`${selected.size} izabrano · ukupno ${formatMoney(fromPara(total))}`} />
        <CardBody className="space-y-4">
          {unpricedCount > 0 && (
            <Alert tone="warning">
              Izabrane analize bez unete cene: {unpricedCount}. Ne ulaze u ukupan iznos, a cena uneta kasnije važi samo za nove protokole. Cene se unose u „Analize i šifarnici”.
            </Alert>
          )}
          <TestTypePicker testTypes={testTypes} selected={selected} onToggle={toggle} />
        </CardBody>
      </Card>
      <FormMessage />
      <SubmitButton disabled={selected.size === 0} pendingText="Čuvanje…">Sačuvaj protokol</SubmitButton>
    </ActionForm>
  );
}
