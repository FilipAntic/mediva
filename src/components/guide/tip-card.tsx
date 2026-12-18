"use client";

import { startTransition, useEffect } from "react";
import { Lightbulb, X } from "lucide-react";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import type { ActionState } from "@/lib/action-state";

type FormAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;

interface TipCardProps {
  title: string;
  body: string;
  /** Remembers the first time the tip was shown; null when that is already stored. */
  markShownAction: (() => Promise<ActionState>) | null;
  followAction: FormAction;
  closeAction: FormAction;
}

/** A tip about a feature that is not used yet. Stays on the dashboard until it is closed or followed. */
export function TipCard({ title, body, markShownAction, followAction, closeAction }: TipCardProps) {
  useEffect(() => {
    if (markShownAction) startTransition(async () => { await markShownAction(); });
    // Only once per visit to the page: the action is a new function on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section aria-label="Savet" className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-white p-5 shadow-sm">
      <Lightbulb className="mt-0.5 size-5 shrink-0 text-amber-600" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">Savet: {title}</p>
        <p className="mt-1 text-sm text-slate-600">{body}</p>
        <ActionForm action={followAction} className="mt-3">
          <SubmitButton variant="secondary" size="sm" pendingText="Otvaranje…">Pokaži mi</SubmitButton>
          <FormMessage />
        </ActionForm>
      </div>
      <ActionForm action={closeAction}>
        <SubmitButton variant="ghost" size="sm" pendingText="…" aria-label="Sakrij savet"><X aria-hidden /></SubmitButton>
        <FormMessage />
      </ActionForm>
    </section>
  );
}
