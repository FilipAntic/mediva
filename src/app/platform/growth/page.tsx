import type { Metadata } from "next";
import Link from "next/link";
import { requirePlatformAdmin } from "@/server/auth/session";
import { getGrowthStats, listUpgradeRequests } from "@/server/services/platform";
import { PLANS, type PlanKey } from "@/server/plans";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/dates";
import { setUpgradeRequestStatusAction } from "../actions";

export const metadata: Metadata = { title: "Rast i paketi" };

const FUNNEL: { event: string; label: string; perClinic: boolean }[] = [
  { event: "signup_started", label: "Započeta registracija", perClinic: false },
  { event: "signup_completed", label: "Nalog kreiran (poslat link)", perClinic: false },
  { event: "clinic_created", label: "Ordinacija kreirana", perClinic: true },
  { event: "onboarding_completed", label: "Podešavanje završeno", perClinic: true },
  { event: "first_patient_created", label: "Prvi pacijent", perClinic: true },
  { event: "first_appointment_created", label: "Prvi termin", perClinic: true },
  { event: "first_visit_recorded", label: "Prva poseta", perClinic: true },
  { event: "free_limit_reached", label: "Dostignuto ograničenje", perClinic: true },
  { event: "upgrade_clicked", label: "Klik na prelazak", perClinic: true },
  { event: "upgrade_requested", label: "Zahtev za prelazak", perClinic: true },
];

const LABEL: Record<string, string> = {
  patients: "Pacijenti", users: "Članovi tima", locations: "Lokacije", storageMb: "Prostor", aiMinutesPerMonth: "AI minuti",
  finance: "Finansije", followup: "Praćenje", business: "Poslovanje", ai_dictation: "AI diktiranje",
};

export default async function GrowthPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = await requirePlatformAdmin();
  const { range } = await props.searchParams;
  const days = range === "all" ? null : range === "30" ? 30 : 90;
  const [s, requests] = await Promise.all([getGrowthStats(p, days), listUpgradeRequests(p)]);
  return (
    <div className="space-y-6">
      <div>
        <Link href="/platform" className="text-sm text-slate-500 hover:text-slate-900">← Ordinacije</Link>
        <PageHeader title="Rast i paketi" description="Tok aktivacije, ograničenja koja ordinacije dostižu i zahtevi za prelazak. Samo zbirni brojevi — bez podataka o pacijentima." />
      </div>
      <nav className="flex gap-2 text-sm">
        {([["30", "30 dana"], ["", "90 dana"], ["all", "Sve"]] as const).map(([k, l]) => (
          <Link key={k} href={k ? `/platform/growth?range=${k}` : "/platform/growth"} className={`rounded-full px-3 py-1 ${(typeof range === "string" ? range : "") === k ? "bg-slate-900 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"}`}>{l}</Link>
        ))}
      </nav>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card>
          <CardHeader title="Tok aktivacije" description="Broj ordinacija (ili naloga, za korake pre ordinacije) koje su došle do koraka u izabranom periodu." />
          <CardBody>
            <ol className="space-y-2">
              {FUNNEL.map((f) => {
                const v = f.perClinic ? (s.clinicsPerEvent[f.event] ?? 0) : (s.events[f.event] ?? 0);
                return (
                  <li key={f.event} className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2 text-sm last:border-0">
                    <span className="text-slate-700">{f.label}</span>
                    <span className="font-semibold tabular-nums text-slate-900">{v}<span className="ml-1 text-xs font-normal text-slate-500">{f.perClinic ? "ordinacija" : "puta"}</span></span>
                  </li>
                );
              })}
            </ol>
          </CardBody>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Paketi (sada)" />
            <CardBody className="flex flex-wrap gap-3 text-sm">
              {(["free", "pro", "business"] as PlanKey[]).map((k) => (
                <span key={k} className="rounded-lg bg-slate-50 px-3 py-2"><span className="block text-xs text-slate-500">{PLANS[k].name}</span><span className="font-semibold">{s.plans[k] ?? 0}</span></span>
              ))}
              <span className="rounded-lg bg-slate-50 px-3 py-2"><span className="block text-xs text-slate-500">Samostalno registrovane (period)</span><span className="font-semibold">{s.origins.self_signup ?? 0}</span></span>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Ograničenja i interesovanje" description="Dostignuto = server je odbio radnju. Prikazano/klik = poruka o paketu." />
            <CardBody>
              {s.triggers.length === 0 ? <p className="text-sm text-slate-500">Još nema podataka.</p> : (
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-slate-500"><tr><th className="py-1 font-medium">Povod</th><th className="font-medium">Dostignuto</th><th className="font-medium">Prikazano</th><th className="font-medium">Klik</th></tr></thead>
                  <tbody>
                    {s.triggers.map((t) => (
                      <tr key={t.trigger} className="border-t border-slate-100"><td className="py-1.5">{LABEL[t.trigger] ?? t.trigger}</td><td className="tabular-nums">{t.reached}</td><td className="tabular-nums">{t.viewed}</td><td className="tabular-nums">{t.clicked}</td></tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardBody>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader title="Zahtevi za prelazak" description="Plaćanje nije automatizovano: dogovorite uslove sa ordinacijom, pa promenite paket na stranici ordinacije." />
        {requests.length === 0 ? <CardBody><p className="text-sm text-slate-500">Nema zahteva.</p></CardBody> : (
          <ul className="divide-y divide-slate-100">
            {requests.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3 text-sm">
                <div>
                  <p className="flex flex-wrap items-center gap-2">
                    <Link href={`/platform/tenants/${r.tenant.id}`} className="font-medium text-teal-700 hover:underline">{r.tenant.name}</Link>
                    <span className="text-slate-500">{PLANS[(r.tenant.subscription?.plan ?? "free") as PlanKey].name} → {PLANS[r.plan as PlanKey].name}</span>
                    <Badge tone={r.status === "open" ? "amber" : "neutral"}>{r.status === "open" ? "Otvoren" : r.status === "handled" ? "Rešen" : "Odbačen"}</Badge>
                  </p>
                  <p className="text-xs text-slate-500">{formatDateTime(r.createdAt, "Europe/Belgrade")}{r.trigger ? ` · povod: ${LABEL[r.trigger] ?? r.trigger}` : ""}</p>
                  {r.message && <p className="mt-1 whitespace-pre-line text-slate-700">{r.message}</p>}
                </div>
                {r.status === "open" && (
                  <div className="flex gap-2">
                    <form action={setUpgradeRequestStatusAction.bind(null, r.id, "handled")}><Button type="submit" size="sm" variant="secondary">Rešeno</Button></form>
                    <form action={setUpgradeRequestStatusAction.bind(null, r.id, "dismissed")}><Button type="submit" size="sm" variant="ghost">Odbaci</Button></form>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
