"use client";

import { useState } from "react";
import { Check, Copy, RefreshCw } from "lucide-react";
import { ActionForm, FormMessage, SelectField, SubmitButton, TextField, useFormCtx } from "@/components/form";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";
import type { ActionState } from "@/lib/action-state";
import { CONTACT_CHANNELS, CONTACT_OUTCOMES } from "@/lib/validation";

type Action = (p: ActionState, fd: FormData) => Promise<ActionState>;

export function RefreshButton({ action }: { action: (p: ActionState) => Promise<ActionState> }) {
  return (
    <ActionForm action={action} className="flex items-center gap-2">
      <SubmitButton variant="secondary" size="sm" pendingText="Provera…"><RefreshCw aria-hidden />Proveri sada</SubmitButton>
      <InlineMsg />
    </ActionForm>
  );
}

function InlineMsg() {
  const { state } = useFormCtx();
  if (state.status === "success") return <span className="text-xs text-green-700">{state.message}</span>;
  if (state.status === "error") return <span className="text-xs text-red-600">{state.message}</span>;
  return null;
}

export function ContactForm({ action }: { action: Action }) {
  return (
    <ActionForm action={action} resetOnSuccess className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <SelectField name="channel" label="Način" defaultValue="phone" options={CONTACT_CHANNELS.map((c) => ({ value: c, label: t.contactChannel[c] }))} />
        <SelectField name="outcome" label="Ishod" defaultValue="reached" options={CONTACT_OUTCOMES.map((o) => ({ value: o, label: t.contactOutcome[o] }))} />
      </div>
      <TextField name="note" label="Napomena" placeholder="npr. zakazan za utorak 10h" />
      <FormMessage />
      <SubmitButton size="sm">Evidentiraj kontakt</SubmitButton>
      <p className="text-xs text-slate-500">Ishod „Zakazan termin” zatvara zadatak. Termin zakažite u kalendaru.</p>
    </ActionForm>
  );
}

export function AssignForm({ action, staff, current }: { action: Action; staff: { id: string; name: string }[]; current: string | null }) {
  return (
    <ActionForm action={action} className="flex flex-wrap items-end gap-2">
      <SelectField name="membershipId" label="Dodeljeno" defaultValue={current ?? ""} placeholder="— nedodeljeno —" options={staff.map((s) => ({ value: s.id, label: s.name }))} className="min-w-56 flex-1" />
      <SubmitButton size="sm" variant="secondary">Sačuvaj</SubmitButton>
      <div className="w-full"><InlineMsg /></div>
    </ActionForm>
  );
}

export function CloseForms({ action }: { action: Action }) {
  const [dismiss, setDismiss] = useState(false);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <ActionForm action={action}>
          <input type="hidden" name="status" value="completed" />
          <SubmitButton size="sm" variant="secondary">Označi završenim</SubmitButton>
        </ActionForm>
        {!dismiss && <Button size="sm" variant="ghost" className="text-red-700" onClick={() => setDismiss(true)}>Odbaci zadatak</Button>}
      </div>
      {dismiss && (
        <ActionForm action={action} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="status" value="dismissed" />
          <TextField name="note" label="Razlog odbacivanja" required className="min-w-64 flex-1" />
          <SubmitButton size="sm" variant="danger-outline">Odbaci</SubmitButton>
          <Button size="sm" variant="ghost" onClick={() => setDismiss(false)}>Odustani</Button>
          <div className="w-full"><FormMessage /></div>
        </ActionForm>
      )}
    </div>
  );
}

export function ReopenButton({ action }: { action: (p: ActionState) => Promise<ActionState> }) {
  return (
    <ActionForm action={action}>
      <SubmitButton size="sm" variant="secondary">Ponovo otvori</SubmitButton>
    </ActionForm>
  );
}

export function MessageDraft({ text, warnings }: { text: string; warnings: string[] }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-2">
      <textarea readOnly value={text} rows={6} aria-label="Nacrt poruke" className="block w-full rounded-lg border border-slate-300 bg-slate-50 p-3 text-sm text-slate-800" />
      {warnings.map((w) => <p key={w} className="text-xs text-amber-700">⚠ {w}</p>)}
      <Button
        size="sm"
        variant="secondary"
        onClick={async () => {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? <Check aria-hidden /> : <Copy aria-hidden />}{copied ? "Kopirano" : "Kopiraj poruku"}
      </Button>
      <p className="text-xs text-slate-500">Mediva ne šalje poruke automatski. Pošaljite je iz svog telefona/naloga i evidentirajte kontakt.</p>
    </div>
  );
}
