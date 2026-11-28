"use client";

import { useActionState } from "react";
import { ActionForm, FormMessage, SubmitButton, TextField } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { idleState } from "@/lib/action-state";
import { startMfaEnrollAction, verifyMfaAction } from "../actions";

function CodeForm({ factorId }: { factorId?: string }) {
  return (
    <ActionForm action={verifyMfaAction} className="space-y-3">
      {factorId && <input type="hidden" name="factorId" value={factorId} />}
      <TextField name="code" label="Kod" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required autoFocus className="max-w-40" />
      <FormMessage />
      <SubmitButton pendingText="Provera…">Potvrdi</SubmitButton>
    </ActionForm>
  );
}

export function MfaVerify() {
  return <CodeForm />;
}

export function MfaEnroll() {
  const [state, start, pending] = useActionState(startMfaEnrollAction, idleState);
  if (state.status === "success" && state.data) {
    const { factorId, qr, secret } = state.data as { factorId: string; qr: string; secret: string };
    return (
      <div className="space-y-4">
        <ol className="list-decimal space-y-1 pl-5 text-sm text-slate-700">
          <li>Skenirajte QR kod aplikacijom za autentifikaciju.</li>
          <li>Unesite kod koji aplikacija prikaže.</li>
        </ol>
        {/* eslint-disable-next-line @next/next/no-img-element -- data URL from Supabase */}
        <img src={qr} alt="QR kod za aplikaciju za autentifikaciju" className="mx-auto size-44 rounded-lg border border-slate-200 bg-white p-2" />
        <details className="text-xs text-slate-500">
          <summary className="cursor-pointer">Ne možete da skenirate? Ručni unos ključa</summary>
          <code className="mt-1 block break-all rounded bg-slate-100 p-2 font-mono text-slate-800">{secret}</code>
        </details>
        <CodeForm factorId={factorId} />
      </div>
    );
  }
  return (
    <form action={start} className="space-y-3">
      {state.status === "error" && <Alert tone="error">{state.message}</Alert>}
      <Button type="submit" disabled={pending}>{pending ? "…" : "Podesi aplikaciju za autentifikaciju"}</Button>
    </form>
  );
}
