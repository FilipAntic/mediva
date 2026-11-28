"use client";

import { Stethoscope } from "lucide-react";
import { ActionForm, SubmitButton, useFormCtx } from "@/components/form";
import type { ActionState } from "@/lib/action-state";

function Err() {
  const { state } = useFormCtx();
  return state.status === "error" ? <span className="text-xs text-red-600">{state.fieldErrors?.providerId ?? state.message}</span> : null;
}

/** Starts a visit. If the user is not a doctor, a provider must be chosen. */
export function StartVisitButton({
  action,
  providers,
  ownProviderId,
  appointmentId,
  label = "Nova poseta",
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  providers: { id: string; displayName: string }[];
  ownProviderId: string | null;
  appointmentId?: string;
  label?: string;
}) {
  return (
    <ActionForm action={action} className="flex flex-wrap items-center gap-2">
      {appointmentId && <input type="hidden" name="appointmentId" value={appointmentId} />}
      {!ownProviderId && !appointmentId && (
        <select name="providerId" aria-label="Doktor" className="h-9 rounded-lg border border-slate-300 bg-white px-2 text-sm" defaultValue="">
          <option value="" disabled>Doktor…</option>
          {providers.map((p) => <option key={p.id} value={p.id}>{p.displayName}</option>)}
        </select>
      )}
      <SubmitButton pendingText="Otvaranje…"><Stethoscope aria-hidden />{label}</SubmitButton>
      <Err />
    </ActionForm>
  );
}
