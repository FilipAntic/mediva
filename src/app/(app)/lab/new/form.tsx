"use client";

import { ActionForm, CheckboxField, FormMessage, SubmitButton, TextField } from "@/components/form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { TestTypePicker, useSelection, type TestTypeOption } from "@/components/lab/test-type-picker";
import { formatMoney, fromPara, sumPara } from "@/lib/money";
import { createLabProtocolAction } from "../actions";

export function NewProtocolForm({ patientId, testTypes }: { patientId: string; testTypes: TestTypeOption[] }) {
  const { selected, toggle } = useSelection();
  const total = sumPara(testTypes.filter((t) => selected.has(t.id)).map((t) => t.price));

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
        <CardBody>
          <TestTypePicker testTypes={testTypes} selected={selected} onToggle={toggle} />
        </CardBody>
      </Card>
      <FormMessage />
      <SubmitButton disabled={selected.size === 0} pendingText="Čuvanje…">Sačuvaj protokol</SubmitButton>
    </ActionForm>
  );
}
