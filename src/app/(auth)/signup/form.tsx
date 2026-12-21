"use client";

import { ActionForm, FormMessage, SubmitButton, TextField, useFormCtx } from "@/components/form";
import type { ActionState } from "@/lib/action-state";
import type { SignupVertical } from "@/lib/institution";
import type { SignupSource } from "@/lib/signup-source";

function Fields() {
  const { state } = useFormCtx();
  if (state.status === "success") return <FormMessage />;
  return (
    <>
      <TextField name="fullName" label="Ime i prezime" required autoComplete="name" maxLength={120} />
      <TextField name="email" type="email" label="E-mail" required autoComplete="email" maxLength={200} />
      {/* Honeypot for bots — hidden from people and screen readers. */}
      <div aria-hidden className="absolute left-[-9999px] top-auto h-px w-px overflow-hidden">
        <label>Web sajt<input name="website" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <FormMessage />
      <SubmitButton className="w-full">Napravite besplatan nalog</SubmitButton>
      <p className="text-xs text-slate-500">Bez platne kartice. Lozinku postavljate preko linka koji stiže e-mailom.</p>
    </>
  );
}

export function SignupForm({ action, vertical, source }: {
  action: (p: ActionState, fd: FormData) => Promise<ActionState>; vertical: SignupVertical; source: SignupSource | null;
}) {
  return (
    <ActionForm action={action} className="relative space-y-4">
      <input type="hidden" name="vertical" value={vertical} />
      {source && <input type="hidden" name="source" value={source} />}
      <Fields />
    </ActionForm>
  );
}
