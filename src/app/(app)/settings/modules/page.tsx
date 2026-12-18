import type { Metadata } from "next";
import Link from "next/link";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getClinicModules, OWNER_SWITCHABLE } from "@/server/services/platform";
import { MODULES, isModuleForVertical, type ModuleKey } from "@/server/modules";
import { PLANS, planForModule } from "@/server/plans";

const planLabel = (m: ModuleKey) => `${PLANS[planForModule(m)].name} paket`;
import { NoPermission } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { setClinicModulesAction } from "../actions";
import { ModulesForm } from "./form";

export const metadata: Metadata = { title: "Moduli" };

export default async function ModulesPage() {
  const ctx = await requireTenantContext();
  if (!can(ctx, "clinic.settings.manage")) return <NoPermission />;
  const states = await getClinicModules(ctx);
  const ai = states.find((s) => s.module === "ai_dictation")!;
  const rows = states.filter((s) => OWNER_SWITCHABLE.includes(s.module) && isModuleForVertical(s.module, ctx.vertical));
  const isDental = ctx.vertical === "dental";
  return (
    <Card className="max-w-3xl">
      <CardHeader
        title="Moduli"
        description="Isključite delove programa koje ne koristite — nestaju iz menija za sve zaposlene. Podaci se ne brišu: kada modul ponovo uključite, sve je tu."
      />
      <CardBody>
        <ModulesForm action={setClinicModulesAction}>
          <div className="space-y-2">
            {rows.map((m) => (
              <label key={m.module} className={`flex items-start gap-3 rounded-lg border p-3 text-sm ${m.available ? "border-slate-200 hover:bg-slate-50" : "border-dashed border-slate-200 bg-slate-50 text-slate-400"}`}>
                <input type="checkbox" name="modules[]" value={m.module} defaultChecked={m.enabled} disabled={!m.available} className="mt-0.5 size-4 rounded border-slate-300 text-teal-700" />
                <span className="flex-1">
                  <span className="flex items-center gap-2 font-medium text-slate-900">
                    {MODULES[m.module].label}
                    {!m.available && <Badge>Nije dostupno</Badge>}
                    {m.available && !m.entitled && <Link href={`/settings/plan?trigger=${m.module}`} className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800 hover:bg-teal-100">{planLabel(m.module)}</Link>}
                  </span>
                  <span className="block text-xs text-slate-500">{MODULES[m.module].description}</span>
                </span>
              </label>
            ))}
            {isDental && (
              <div className={`flex items-start gap-3 rounded-lg border p-3 text-sm ${ai.available ? "border-slate-200" : "border-dashed border-slate-200 bg-slate-50"}`}>
                <span className="flex-1">
                  <span className="flex items-center gap-2 font-medium text-slate-900">
                    {MODULES.ai_dictation.label}
                    {!ai.available ? <Badge>Nije u vašem paketu</Badge> : !ai.active ? <Badge tone="amber">Zahteva modul „{MODULES.clinical.label}“</Badge> : null}
                  </span>
                  <span className="block text-xs text-slate-500">
                    {MODULES.ai_dictation.description}{" "}
                    {ai.active && <>Uključuje se posebno, uz potvrdu ugovora o obradi podataka: <Link href="/settings/clinic" className="text-teal-700 underline">Podešavanja → Ordinacija</Link>.</>}
                  </span>
                </span>
              </div>
            )}
          </div>
        </ModulesForm>
        <p className="mt-4 text-xs text-slate-500">Uvek uključeno: {isDental ? "pacijenti i anamneza, kalendar, zaposleni i uloge, cenovnik, dnevnik aktivnosti" : "pacijenti, zaposleni i uloge, dnevnik aktivnosti"}. Za module koji nisu u paketu obratite se Mediva podršci.</p>
      </CardBody>
    </Card>
  );
}

