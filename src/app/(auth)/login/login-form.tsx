"use client";

import Link from "next/link";
import { ActionForm, FormMessage, SubmitButton, TextField } from "@/components/form";
import { loginAction } from "../actions";

export function LoginForm({ next }: { next?: string }) {
  return (
    <ActionForm action={loginAction} className="space-y-4">
      <input type="hidden" name="next" value={next ?? ""} />
      <TextField name="email" label="E-mail" type="email" autoComplete="email" required autoFocus />
      <TextField name="password" label="Lozinka" type="password" autoComplete="current-password" required />
      <FormMessage />
      <SubmitButton className="w-full" pendingText="Prijavljivanje…">Prijavi se</SubmitButton>
      <p className="text-center text-sm">
        <Link href="/auth/forgot" className="text-teal-700 hover:underline">Zaboravili ste lozinku?</Link>
      </p>
    </ActionForm>
  );
}
