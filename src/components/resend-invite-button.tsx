"use client";

import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import type { ActionState } from "@/lib/action-state";

/** "Send the invitation again" for someone invited who has not set a password yet. */
export function ResendInviteButton({ action }: { action: (prev: ActionState, fd: FormData) => Promise<ActionState> }) {
  return (
    <ActionForm action={action} className="mt-1 space-y-1">
      <SubmitButton size="sm" variant="secondary" pendingText="Slanje…">Pošalji pozivnicu ponovo</SubmitButton>
      <FormMessage />
    </ActionForm>
  );
}
