"use client";

import { useState } from "react";
import { ActionForm, CheckboxField, SubmitButton, TextAreaField, useFormCtx } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { t } from "@/i18n";
import type { ActionState } from "@/lib/action-state";
import type { AppointmentStatusValue } from "@/lib/validation";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

const VARIANT: Partial<Record<AppointmentStatusValue, "primary" | "secondary" | "danger-outline">> = {
  confirmed: "secondary",
  arrived: "primary",
  in_progress: "primary",
  completed: "primary",
  no_show: "danger-outline",
  scheduled: "secondary",
};

function Result({ allowDoubleBooking }: { allowDoubleBooking: boolean }) {
  const { state } = useFormCtx();
  if (state.status !== "error") return null;
  const canOverride = allowDoubleBooking && state.code === "CONFLICT" && state.details?.canOverride === true;
  return (
    <Alert tone={state.code === "CONFLICT" ? "warning" : "error"} className="mt-2">
      {state.message}
      {canOverride && <CheckboxField name="allowOverlap" label="Svesno vrati termin uprkos preklapanju" className="mt-2" />}
    </Alert>
  );
}

/** One form per allowed transition. Cancelling asks for an optional reason. */
export function StatusActions({
  action,
  transitions,
  futureLocked,
  allowDoubleBooking,
}: {
  action: Action;
  transitions: AppointmentStatusValue[];
  /** Statuses not yet possible because the appointment is in the future. */
  futureLocked: AppointmentStatusValue[];
  allowDoubleBooking: boolean;
}) {
  const [cancelling, setCancelling] = useState(false);
  const simple = transitions.filter((s) => s !== "cancelled");

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {simple.map((status) => (
          <ActionForm key={status} action={action}>
            <input type="hidden" name="status" value={status} />
            <SubmitButton variant={VARIANT[status] ?? "secondary"} size="sm" pendingText="…" disabled={futureLocked.includes(status)}
              title={futureLocked.includes(status) ? "Moguće tek na dan termina." : undefined}>
              {t.appointmentStatusAction[status]}
            </SubmitButton>
            <Result allowDoubleBooking={allowDoubleBooking} />
          </ActionForm>
        ))}
        {transitions.includes("cancelled") && !cancelling && (
          <Button variant="danger-outline" size="sm" onClick={() => setCancelling(true)}>{t.appointmentStatusAction.cancelled}</Button>
        )}
      </div>
      {cancelling && (
        <ActionForm action={action} className="space-y-3 rounded-lg border border-red-200 bg-red-50/50 p-4">
          <input type="hidden" name="status" value="cancelled" />
          <TextAreaField name="reason" label="Razlog otkazivanja (opciono)" rows={2} placeholder="Npr. pacijent otkazao telefonom" />
          <div className="flex gap-2">
            <SubmitButton variant="danger" size="sm" pendingText="Otkazivanje…">Potvrdi otkazivanje</SubmitButton>
            <Button variant="ghost" size="sm" onClick={() => setCancelling(false)}>Odustani</Button>
          </div>
          <Result allowDoubleBooking={false} />
        </ActionForm>
      )}
    </div>
  );
}
