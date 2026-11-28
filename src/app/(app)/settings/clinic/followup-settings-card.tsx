"use client";

import { ActionForm, FormMessage, SubmitButton, TextField } from "@/components/form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import type { ActionState } from "@/lib/action-state";

export function FollowUpSettingsCard({ action, recallIntervalMonths, followUpLeadDays }: {
  action: (p: ActionState, fd: FormData) => Promise<ActionState>;
  recallIntervalMonths: number;
  followUpLeadDays: number;
}) {
  return (
    <Card className="max-w-3xl">
      <CardHeader title="Pravila praćenja pacijenata" description="Datum kontrole koji odredi doktor uvek ima prednost nad opštim pravilom redovne kontrole." />
      <CardBody>
        <ActionForm action={action} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField name="recallIntervalMonths" label="Redovna kontrola posle (meseci)" type="number" min={1} max={36} defaultValue={String(recallIntervalMonths)} hint="Ako doktor nije odredio datum kontrole." />
            <TextField name="followUpLeadDays" label="Podsetnik pre kontrole (dana)" type="number" min={0} max={60} defaultValue={String(followUpLeadDays)} hint="Koliko dana pre roka da se napravi zadatak." />
          </div>
          <FormMessage />
          <SubmitButton size="sm">Sačuvaj pravila</SubmitButton>
        </ActionForm>
      </CardBody>
    </Card>
  );
}
