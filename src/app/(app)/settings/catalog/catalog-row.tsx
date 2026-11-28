"use client";

import { ActionForm, SubmitButton, useFormCtx } from "@/components/form";
import { t } from "@/i18n";
import type { ActionState } from "@/lib/action-state";

const input = "h-9 rounded-lg border border-slate-300 px-2.5 text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20";

function Status() {
  const { state } = useFormCtx();
  if (state.status === "error") return <span className="text-xs text-red-600">{Object.values(state.fieldErrors ?? {})[0] ?? state.message}</span>;
  if (state.status === "success") return <span className="text-xs text-green-700">✓</span>;
  return null;
}

export function ProcedureRow({
  action, initial,
}: {
  action: (p: ActionState, fd: FormData) => Promise<ActionState>;
  initial?: { name: string; code: string | null; category: string | null; scope: string; defaultPrice: string | null; active: boolean };
}) {
  return (
    <ActionForm action={action} resetOnSuccess={!initial} className="flex flex-wrap items-center gap-2 py-2">
      <input name="name" aria-label="Naziv" required defaultValue={initial?.name} placeholder="Naziv procedure" className={`${input} min-w-64 flex-1`} />
      <input name="code" aria-label="Šifra" defaultValue={initial?.code ?? ""} placeholder="Šifra" className={`${input} w-24`} />
      <input name="category" aria-label="Kategorija" defaultValue={initial?.category ?? ""} placeholder="Kategorija" className={`${input} w-40`} />
      <select name="scope" aria-label="Odnosi se na" defaultValue={initial?.scope ?? "tooth"} className={input}>
        {(["tooth", "mouth", "general"] as const).map((s) => <option key={s} value={s}>{t.procedureScope[s]}</option>)}
      </select>
      <input name="defaultPrice" aria-label="Cena" inputMode="decimal" defaultValue={initial?.defaultPrice?.replace(".", ",") ?? ""} placeholder="Cena RSD" className={`${input} w-28 text-right`} />
      <label className="flex items-center gap-1.5 text-sm text-slate-600">
        <input type="checkbox" name="active" defaultChecked={initial?.active ?? true} className="size-4 rounded border-slate-300" /> Aktivna
      </label>
      <SubmitButton size="sm" variant={initial ? "secondary" : "primary"} pendingText="…">{initial ? "Sačuvaj" : "Dodaj"}</SubmitButton>
      <Status />
    </ActionForm>
  );
}
