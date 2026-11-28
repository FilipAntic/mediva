"use client";

import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import type { ActionState } from "@/lib/action-state";

export function LeadStatusForm({ action, status, note }: { action: (p: ActionState, fd: FormData) => Promise<ActionState>; status: string; note: string }) {
  return (
    <ActionForm action={action} className="space-y-2">
      <select name="status" defaultValue={status} aria-label="Status" className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-sm">
        <option value="new">Novi</option>
        <option value="contacted">Kontaktiran</option>
        <option value="closed">Zatvoren</option>
      </select>
      <textarea name="note" defaultValue={note} rows={2} placeholder="Interna napomena" aria-label="Napomena" className="w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm" />
      <FormMessage />
      <SubmitButton size="sm" variant="secondary">Sačuvaj</SubmitButton>
    </ActionForm>
  );
}
