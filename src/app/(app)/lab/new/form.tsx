"use client";

import { useMemo, useState } from "react";
import { ActionForm, CheckboxField, FormMessage, SubmitButton, TextField } from "@/components/form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { formatMoney, fromPara, sumPara } from "@/lib/money";
import { createLabProtocolAction } from "../actions";

interface TestTypeOption {
  id: string;
  name: string;
  groupName: string;
  price: string | null;
}

export function NewProtocolForm({ patientId, testTypes }: { patientId: string; testTypes: TestTypeOption[] }) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState("");
  const groups = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    const byGroup = new Map<string, TestTypeOption[]>();
    for (const t of testTypes) {
      if (needle && !t.name.toLowerCase().includes(needle)) continue;
      byGroup.set(t.groupName, [...(byGroup.get(t.groupName) ?? []), t]);
    }
    return [...byGroup.entries()];
  }, [testTypes, filter]);
  const total = sumPara(testTypes.filter((t) => selected.has(t.id)).map((t) => t.price));
  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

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
          <input
            type="search" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Pretraga analiza" placeholder="Pretraga analiza"
            className="block w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          {groups.map(([groupName, items]) => (
            <fieldset key={groupName}>
              <legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{groupName}</legend>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {items.map((t) => (
                  <label key={t.id} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm hover:bg-slate-50">
                    <input type="checkbox" checked={selected.has(t.id)} onChange={() => toggle(t.id)} className="size-4 rounded border-slate-300 text-teal-700" />
                    <span className="flex-1">{t.name}</span>
                    <span className="tabular-nums text-slate-500">{formatMoney(t.price)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </CardBody>
      </Card>
      <FormMessage />
      <SubmitButton disabled={selected.size === 0} pendingText="Čuvanje…">Sačuvaj protokol</SubmitButton>
    </ActionForm>
  );
}
