"use client";

import { useState } from "react";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import { Button } from "@/components/ui/button";
import type { ActionState } from "@/lib/action-state";

type Action = (prev: ActionState, fd: FormData) => Promise<ActionState>;

/** "Pošalji ponovo": sends the doctor's waiting appointments to Google now. */
export function RetryGoogleSyncButton({ action }: { action: Action }) {
  return (
    <ActionForm action={action} className="space-y-2">
      <SubmitButton size="sm" variant="secondary" pendingText="Slanje…">Pošalji ponovo</SubmitButton>
      <FormMessage />
    </ActionForm>
  );
}

/** Disconnect asks for a second click instead of a browser dialog. */
export function DisconnectGoogleButton({ action }: { action: Action }) {
  const [isConfirming, setIsConfirming] = useState(false);
  if (!isConfirming) {
    return <Button size="sm" variant="ghost" onClick={() => setIsConfirming(true)}>Prekini vezu</Button>;
  }
  return (
    <ActionForm action={action} className="space-y-2">
      <p className="text-sm text-slate-600">Kalendar „Mediva“ biće obrisan iz vašeg Google naloga.</p>
      <div className="flex gap-2">
        <SubmitButton size="sm" variant="danger-outline" pendingText="Prekidanje…">Prekini vezu</SubmitButton>
        <Button size="sm" variant="ghost" onClick={() => setIsConfirming(false)}>Odustani</Button>
      </div>
      <FormMessage />
    </ActionForm>
  );
}
