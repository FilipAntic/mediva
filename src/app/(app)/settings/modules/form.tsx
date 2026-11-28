"use client";

import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import type { ActionState } from "@/lib/action-state";

export function ModulesForm({ action, children }: { action: (p: ActionState, fd: FormData) => Promise<ActionState>; children: React.ReactNode }) {
  return (
    <ActionForm action={action} className="space-y-4">
      {children}
      <FormMessage />
      <SubmitButton size="sm">Sačuvaj</SubmitButton>
    </ActionForm>
  );
}
