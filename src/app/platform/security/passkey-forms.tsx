"use client";

import { useState } from "react";
import { ActionForm, FormMessage, SubmitButton, TextField } from "@/components/form";
import { Button } from "@/components/ui/button";
import { idleState, type ActionState } from "@/lib/action-state";
import { PASSKEY_NAME_MAX_LENGTH } from "@/lib/validation";
import { createSupabaseBrowserClient } from "@/lib/supabase-browser";
import { describePasskeyFailure, isPasskeySupported, PASSKEY_CREATION_OVERRIDES, PASSKEY_UNSUPPORTED_MESSAGE } from "@/lib/passkey";
import { confirmPasskeyEnrollAction, removePasskeyAction, startPasskeyEnrollAction } from "../actions";

/** Server prepares, the browser shows the passkey prompt, the server confirms and records it. */
async function addPasskey(_prev: ActionState, fd: FormData): Promise<ActionState> {
  if (!isPasskeySupported()) return { status: "error", message: PASSKEY_UNSUPPORTED_MESSAGE };
  const prepared = await startPasskeyEnrollAction(idleState, fd);
  if (prepared.status !== "success") return prepared;
  const name = String(prepared.data?.name ?? "");
  const { error } = await createSupabaseBrowserClient().auth.mfa.webauthn.register({ friendlyName: name }, PASSKEY_CREATION_OVERRIDES);
  if (error) return { status: "error", message: describePasskeyFailure(error) };
  return confirmPasskeyEnrollAction(name);
}

export function AddPasskeyForm() {
  return (
    <ActionForm action={addPasskey} resetOnSuccess className="space-y-3">
      <TextField
        name="name"
        label="Naziv uređaja"
        hint="Na primer: MacBook, iPhone. Služi da prepoznate passkey u listi."
        maxLength={PASSKEY_NAME_MAX_LENGTH}
        required
        className="max-w-xs"
      />
      <FormMessage />
      <SubmitButton pendingText="Čeka se potvrda…">Dodaj passkey</SubmitButton>
    </ActionForm>
  );
}

export function RemovePasskeyButton({ factorId }: { factorId: string }) {
  const [isConfirming, setIsConfirming] = useState(false);
  if (!isConfirming) {
    return <Button variant="danger-outline" size="sm" onClick={() => setIsConfirming(true)}>Ukloni</Button>;
  }
  return (
    <ActionForm action={removePasskeyAction.bind(null, factorId)} className="flex flex-wrap items-center justify-end gap-2">
      <SubmitButton variant="danger" size="sm" pendingText="Uklanjanje…">Potvrdi uklanjanje</SubmitButton>
      <Button variant="ghost" size="sm" onClick={() => setIsConfirming(false)}>Odustani</Button>
      <div className="basis-full"><FormMessage /></div>
    </ActionForm>
  );
}
