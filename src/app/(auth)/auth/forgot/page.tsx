"use client";

import Link from "next/link";
import { ActionForm, FormMessage, SubmitButton, TextField } from "@/components/form";
import { forgotPasswordAction } from "../../actions";

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Zaboravljena lozinka</h1>
      <p className="mb-5 text-sm text-slate-500">Unesite e-mail i poslaćemo vam link za postavljanje nove lozinke.</p>
      <ActionForm action={forgotPasswordAction} className="space-y-4">
        {({ state }) => (
          <>
            {state.status !== "success" && <TextField name="email" label="E-mail" type="email" autoComplete="email" required autoFocus />}
            <FormMessage />
            {state.status !== "success" && <SubmitButton className="w-full" pendingText="Slanje…">Pošalji link</SubmitButton>}
            <p className="text-center text-sm">
              <Link href="/login" className="text-teal-700 hover:underline">Nazad na prijavu</Link>
            </p>
          </>
        )}
      </ActionForm>
    </>
  );
}
