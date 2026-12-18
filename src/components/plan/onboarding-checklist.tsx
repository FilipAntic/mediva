import Link from "next/link";
import { CheckCircle2, Circle, X } from "lucide-react";
import { ActionForm, FormMessage, SubmitButton } from "@/components/form";
import type { ActionState } from "@/lib/action-state";

type Step = { key: string; label: string; done: boolean; href: string };

type HideAction = (prev: ActionState, formData: FormData) => Promise<ActionState>;

/** Setup progress for a new clinic. Each member can hide it for themselves; every step can be done in any order. */
export function OnboardingChecklist({ steps, welcome, hideAction }: { steps: Step[]; welcome: boolean; hideAction: HideAction }) {
  const done = steps.filter((s) => s.done).length;
  return (
    <section aria-label="Početak rada" data-tour="onboarding-checklist" className="mb-6 rounded-xl border border-teal-200 bg-white p-5 shadow-sm">
      <ActionForm action={hideAction} className="float-right -mr-2 -mt-2 ml-2">
        <SubmitButton variant="ghost" size="sm" pendingText="…" aria-label="Sakrij listu"><X aria-hidden /></SubmitButton>
        <FormMessage />
      </ActionForm>
      <p className="text-sm font-semibold text-slate-900">{welcome ? "Ordinacija je spremna. Sledeći koraci:" : "Početak rada sa Medivom"}</p>
      <p className="text-xs text-slate-500">{done} od {steps.length} završeno · redosled nije bitan, sve se može menjati kasnije</p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
        <div className="h-full rounded-full bg-teal-600" style={{ width: `${Math.round((done / steps.length) * 100)}%` }} />
      </div>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {steps.map((s) => (
          <li key={s.key}>
            <Link href={s.href} className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm ${s.done ? "border-slate-100 bg-slate-50 text-slate-500" : "border-slate-200 text-slate-800 hover:border-teal-300 hover:bg-teal-50"}`}>
              {s.done ? <CheckCircle2 className="size-4 shrink-0 text-teal-600" aria-hidden /> : <Circle className="size-4 shrink-0 text-slate-300" aria-hidden />}
              <span className={s.done ? "line-through decoration-slate-300" : ""}>{s.label}</span>
              <span className="sr-only">{s.done ? " — završeno" : " — nije završeno"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
