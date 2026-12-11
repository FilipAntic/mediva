import type { TenantVertical } from "@prisma/client";
import { MODULES, MODULE_KEYS, VERTICAL_LABELS, isModuleForVertical, type ModuleKey } from "@/server/modules";

/** Server-rendered checkbox list (works inside client ActionForm via children). */
export function ModuleCheckboxes({ checked, vertical, name = "modules[]" }: {
  checked: (m: ModuleKey) => boolean;
  /** Only modules that exist for this kind of institution are offered; omitted = all (new institution form). */
  vertical?: TenantVertical;
  name?: string;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1 text-sm font-medium text-slate-700">Dostupni moduli</legend>
      <p className="mb-2 text-xs text-slate-500">Osnovno je uvek uključeno: pacijenti, anamneza, kalendar, zaposleni, cenovnik.</p>
      {MODULE_KEYS.filter((m) => !vertical || isModuleForVertical(m, vertical)).map((m) => (
        <label key={m} className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-2.5 text-sm hover:bg-slate-50">
          <input type="checkbox" name={name} value={m} defaultChecked={checked(m)} className="mt-0.5 size-4 rounded border-slate-300 text-teal-700" />
          <span>
            <span className="block font-medium text-slate-900">{MODULES[m].label}</span>
            <span className="block text-xs text-slate-500">
              {MODULES[m].description}
              {!vertical && ` Za: ${MODULES[m].verticals.map((v) => VERTICAL_LABELS[v]).join(", ")}.`}
              {MODULES[m].requires.length > 0 && ` Zahteva: ${MODULES[m].requires.map((r) => MODULES[r as ModuleKey].label).join(", ")}.`}
            </span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}
