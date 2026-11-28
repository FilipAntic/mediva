"use client";

import { ActionForm, FormMessage, SubmitButton, TextField } from "@/components/form";
import { setPasswordAction } from "../../actions";

export function SetPasswordForm() {
  return (
    <ActionForm action={setPasswordAction} className="space-y-4">
      <TextField
        name="password"
        label="Nova lozinka"
        type="password"
        autoComplete="new-password"
        required
        autoFocus
        hint="Najmanje 10 karaktera, mala i velika slova i cifra."
      />
      <TextField name="confirm" label="Ponovite lozinku" type="password" autoComplete="new-password" required />
      <FormMessage />
      <SubmitButton className="w-full">Sačuvaj lozinku</SubmitButton>
    </ActionForm>
  );
}
