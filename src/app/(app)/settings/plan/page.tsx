import type { Metadata } from "next";
import { Check, Minus } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getPlanOverview } from "@/server/services/subscription";
import { LIMIT_LABELS, PLANS, limitKeysFor, type LimitKey, type PlanDef } from "@/server/plans";
import { MODULES, MODULE_KEYS, isModuleForVertical } from "@/server/modules";
import { NoPermission } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/dates";
import { requestUpgradeAction } from "./actions";
import { UpgradeRequestForm } from "./form";

export const metadata: Metadata = { title: "Paket" };

const fmtLimit = (k: LimitKey, v: number | null) => {
  if (v === null) return "bez ograničenja";
  if (k === "storageMb") return v >= 1024 ? `${Math.round(v / 1024)} GB` : `${v} MB`;
  if (k === "aiMinutesPerMonth") return v === 0 ? "nije uključeno" : `${v} min`;
  return String(v);
};
const fmtUsed = (k: LimitKey, v: number) => (k === "storageMb" ? (v >= 1024 ? `${(v / 1024).toFixed(1)} GB` : `${Math.round(v)} MB`) : k === "aiMinutesPerMonth" ? `${Math.round(v)} min` : String(v));
/** Limits that fill up through daily use (worth a warning colour); users/locations are deliberate choices. */
const GROWS = new Set<LimitKey>(["patients", "storageMb", "aiMinutesPerMonth"]);
const price = (p: PlanDef) => (p.priceMonthlyEur === null ? "Po dogovoru" : p.priceMonthlyEur === 0 ? "0 €" : `${p.priceMonthlyEur} € mesečno`);

export default async function PlanPage(props: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "clinic.settings.manage")) return <NoPermission />;
  const { trigger } = await props.searchParams;
  const o = await getPlanOverview(ctx);
  const isDental = ctx.vertical === "dental";
  const limitKeys = limitKeysFor(ctx.vertical);
  const moduleKeys = MODULE_KEYS.filter((k) => isModuleForVertical(k, ctx.vertical));
  const next = o.plan === "free" ? "pro" : o.plan === "pro" ? "business" : null;
  const triggerStr = typeof trigger === "string" ? trigger.slice(0, 40) : undefined;

  return (
    <div className="max-w-5xl space-y-6">
      <Card>
        <CardHeader
          title={<span className="flex items-center gap-2">Vaš paket: {o.planDef.name} <Badge tone={o.plan === "free" ? "neutral" : "green"}>{price(o.planDef)}</Badge></span>}
          description="Paket određuje koliko pacijenata, članova tima i prostora možete da koristite i koje dodatne mogućnosti su uključene. Podaci se nikada ne brišu zbog paketa."
        />
        <CardBody className="space-y-4">
          {o.subscription?.status === "cancelled" && o.subscription.currentPeriodEnd && (
            <Alert tone="warning">Pretplata je otkazana. Paket važi do {formatDate(o.subscription.currentPeriodEnd, ctx.timezone)}, zatim prelazite na Free. Svi podaci ostaju.</Alert>
          )}
          {o.subscription?.status === "past_due" && (
            <Alert tone="warning">Plaćanje kasni.{o.subscription.graceUntil ? ` Paket važi do ${formatDate(o.subscription.graceUntil, ctx.timezone)}.` : ""} Podaci ostaju sačuvani.</Alert>
          )}
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {limitKeys.map((k) => {
              const max = o.limits[k];
              const used = o.usage[k];
              const pct = max ? Math.min(100, Math.round((used / max) * 100)) : 0;
              return (
                <li key={k} className="rounded-lg border border-slate-200 p-3">
                  <p className="text-xs font-medium text-slate-500">{LIMIT_LABELS[k]}</p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-900">
                    {fmtUsed(k, used)} <span className="font-normal text-slate-500">/ {fmtLimit(k, max)}</span>
                  </p>
                  {max ? (
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                      <div className={`h-full rounded-full ${used > max ? "bg-red-500" : pct >= 80 && GROWS.has(k) ? "bg-amber-500" : "bg-teal-600"}`} style={{ width: `${pct}%` }} />
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
          <p className="text-xs text-slate-500">
            Aktivni pacijenti su oni koji nisu arhivirani.{isDental && " AI diktiranje se računa po kalendarskom mesecu."} Kada dostignete ograničenje,
            sve postojeće ostaje dostupno — samo dodavanje novog čeka prelazak na viši paket.
          </p>
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Paketi" description={isDental ? "Cene važe za jednu ordinaciju." : "Cene važe za jednu laboratoriju."} />
        <CardBody>
          <div className="grid gap-4 lg:grid-cols-3">
            {o.plans.map((p) => (
              <div key={p.key} className={`rounded-xl border p-4 ${p.key === o.plan ? "border-teal-600 ring-1 ring-teal-600" : "border-slate-200"}`}>
                <div className="flex items-center justify-between">
                  <p className="font-semibold text-slate-900">{p.name}</p>
                  {p.key === o.plan && <Badge tone="green">Trenutni</Badge>}
                </div>
                <p className="mt-1 text-lg font-semibold text-slate-900">{price(p)}</p>
                <ul className="mt-3 space-y-1.5 text-sm">
                  {limitKeys.map((k) => (
                    <li key={k} className="flex justify-between gap-2"><span className="text-slate-600">{LIMIT_LABELS[k]}</span><span className="font-medium text-slate-900">{fmtLimit(k, p.limits[k])}</span></li>
                  ))}
                </ul>
                <ul className="mt-3 space-y-1 border-t border-slate-100 pt-3 text-sm">
                  {moduleKeys.map((k) => {
                    const has = p.modules.includes(k);
                    return (
                      <li key={k} className={`flex items-center gap-2 ${has ? "text-slate-800" : "text-slate-400"}`}>
                        {has ? <Check className="size-3.5 text-teal-700" aria-hidden /> : <Minus className="size-3.5" aria-hidden />}
                        {MODULES[k].label}<span className="sr-only">{has ? " — uključeno" : " — nije uključeno"}</span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </CardBody>
      </Card>

      {next && (
        <Card>
          <CardHeader
            title={`Prelazak na ${PLANS[next].name}`}
            description="Automatsko plaćanje još nije povezano. Pošaljite zahtev — Mediva tim će vam se javiti e-mailom, dogovoriti uslove i aktivirati paket. Ništa se ne naplaćuje automatski."
          />
          <CardBody>
            {o.openRequest ? (
              <Alert tone="info" title="Zahtev je poslat">
                Poslato {formatDate(o.openRequest.createdAt, ctx.timezone)} za paket {PLANS[o.openRequest.plan as keyof typeof PLANS].name}. Javićemo vam se e-mailom.
              </Alert>
            ) : (
              <UpgradeRequestForm action={requestUpgradeAction} plan={next} trigger={triggerStr} label={`Zatražite prelazak na ${PLANS[next].name}`} />
            )}
          </CardBody>
        </Card>
      )}

      <Card>
        <CardHeader title="Prelazak na niži paket" />
        <CardBody className="space-y-2 text-sm text-slate-700">
          <p>Ako pređete na niži paket, nijedan podatak se ne briše: pacijenti, kartoni, dokumenti, uplate i zadaci ostaju dostupni za pregled.</p>
          <p>Mogućnosti koje niži paket ne uključuje postaju dostupne samo za čitanje, a dodavanje novog iznad ograničenja (npr. novih pacijenata ili članova tima) čeka ponovni prelazak.{isDental && " Potpisivanje kliničkih beleški uvek ostaje dostupno."}</p>
        </CardBody>
      </Card>
    </div>
  );
}
