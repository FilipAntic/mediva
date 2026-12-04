"use client";

import { ActionForm, CheckboxField, FormMessage, SubmitButton } from "@/components/form";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { ActionState } from "@/lib/action-state";

export function AiDictationCard({
  enabled, enabledAt, enableAction, disableAction,
}: {
  enabled: boolean;
  enabledAt: string | null;
  enableAction: (p: ActionState, fd: FormData) => Promise<ActionState>;
  disableAction: (p: ActionState, fd: FormData) => Promise<ActionState>;
}) {
  return (
    <Card className="max-w-3xl">
      <CardHeader
        title="AI diktiranje kliničkih beleški"
        description="Stomatolog diktira na srpskom, a sistem predlaže nacrt beleške koji stomatolog pregleda i potpisuje."
        actions={<Badge tone={enabled ? "green" : "neutral"}>{enabled ? "Uključeno" : "Isključeno"}</Badge>}
      />
      <CardBody className="space-y-4 text-sm text-slate-700">
        <ul className="list-disc space-y-1 pl-5">
          <li>Snimak se šalje servisu za prepoznavanje govora (ElevenLabs), a tekst diktata AI servisu (Anthropic) radi strukturisanja.</li>
          <li>Mediva ne čuva audio snimke. Čuva se tekst diktata (transkript) kao deo istorije beleške.</li>
          <li>AI ne upisuje ništa u karton samostalno — svaki nacrt pregleda i potpisuje stomatolog.</li>
          <li>Ime, JMBG i drugi lični podaci pacijenta se ne šalju AI servisima. Ne izgovarajte ime pacijenta tokom diktiranja.</li>
        </ul>
        {enabled ? (
          <ActionForm action={disableAction} className="space-y-2">
            {enabledAt && <p className="text-xs text-slate-500">Uključeno: {enabledAt}</p>}
            <FormMessage />
            <SubmitButton variant="danger-outline" size="sm">Isključi AI diktiranje</SubmitButton>
          </ActionForm>
        ) : (
          <ActionForm action={enableAction} className="space-y-3">
            <CheckboxField
              name="confirm"
              label="Potvrđujem da ordinacija ima zaključene ugovore o obradi podataka sa navedenim servisima i pravni osnov za obradu zdravstvenih podataka na ovaj način."
            />
            <FormMessage />
            <SubmitButton size="sm">Uključi AI diktiranje</SubmitButton>
          </ActionForm>
        )}
      </CardBody>
    </Card>
  );
}
