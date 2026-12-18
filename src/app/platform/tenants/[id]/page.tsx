import type { Metadata } from "next";
import Link from "next/link";
import { requirePlatformAdmin } from "@/server/auth/session";
import { getTenantForPlatform } from "@/server/services/platform";
import { MODULES, isModuleKey } from "@/server/modules";
import { LIMIT_KEYS, LIMIT_LABELS, PLANS, limitKeysFor, type PlanKey } from "@/server/plans";
import { resendOwnerInviteAction, setTenantPlanAction, setTenantStatusAction, startSupportAction } from "../../actions";
import { SUPPORT_SESSION_MINUTES } from "@/server/services/platform-support";
import { ResendInviteButton } from "@/components/resend-invite-button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { DefinitionList, PageHeader } from "@/components/ui/page";
import { formatDate, formatDateTime } from "@/lib/dates";
import { ModuleCheckboxes } from "../../module-checkboxes";
import { PlanForm, StatusForm, SupportForm } from "./forms";

export const metadata: Metadata = { title: "Ordinacija" };
const TZ = "Europe/Belgrade";

const ACTION_LABEL: Record<string, string> = {
  "platform.tenant_created": "Ordinacija kreirana",
  "platform.tenant_status_changed": "Promena statusa",
  "platform.tenant_plan_changed": "Promena paketa/modula",
  "platform.upgrade_request_updated": "Zahtev za prelazak",
};

function describe(action: string, metadata: unknown) {
  const m = (metadata ?? {}) as { status?: string; reason?: string; plan?: string | null; modules?: string[] };
  if (action === "platform.upgrade_request_updated") return `Zahtev za prelazak: ${m.status === "handled" ? "rešen" : "odbačen"}`;
  if (action === "platform.tenant_status_changed") return m.status === "suspended" ? `Suspendovana: ${m.reason ?? ""}` : "Ponovo aktivna";
  const mods = (m.modules ?? []).filter(isModuleKey).map((k) => MODULES[k].label).join(", ");
  return [m.plan ? `Paket: ${m.plan}` : null, mods ? `Moduli: ${mods}` : "Moduli: samo osnovno"].filter(Boolean).join(" · ");
}

export default async function PlatformTenantPage(props: PageProps<"/platform/tenants/[id]">) {
  const p = await requirePlatformAdmin();
  const { id } = await props.params;
  const { created } = await props.searchParams;
  const { tenant, owners, staff, modules, history, entitlements, usage, upgradeRequests } = await getTenantForPlatform(p, id);
  const byKey = new Map(modules.map((m) => [m.module, m]));
  const sub = tenant.subscription;
  const overrides = ((sub?.overrides ?? {}) as { limits?: Record<string, number | null> }).limits ?? {};
  const iso = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : "");
  const planDefaults = Object.fromEntries(LIMIT_KEYS.map((k) => [k, String(PLANS[(sub?.plan ?? "free") as PlanKey].limits[k] ?? "bez")]));
  return (
    <div className="space-y-6">
      <div>
        <Link href="/platform" className="text-sm text-slate-500 hover:text-slate-900">← Ordinacije</Link>
        <PageHeader
          title={<span className="flex items-center gap-2">{tenant.name} {tenant.status === "suspended" ? <Badge tone="red">Suspendovana</Badge> : <Badge tone="green">Aktivna</Badge>}</span>}
          description={`${tenant.slug} · kreirana ${formatDate(tenant.createdAt, TZ)}`}
        />
      </div>
      {created && (
        <Alert tone="success" title="Ordinacija je kreirana">
          {owners.some((o) => o.status === "invited") ? "Vlasniku je poslata pozivnica e-mailom. Postaje aktivan kada postavi lozinku." : "Vlasnik već ima nalog i sada ima pristup ordinaciji."}
        </Alert>
      )}
      {tenant.status === "suspended" && tenant.statusReason && <Alert tone="warning" title="Razlog suspenzije">{tenant.statusReason}</Alert>}

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-6">
          <Card>
            <CardHeader
              title={<span className="flex items-center gap-2">Paket: {PLANS[entitlements.plan].name}{sub && sub.plan !== entitlements.plan && <Badge tone="amber">ugovoreno {PLANS[sub.plan as PlanKey].name}, istekao</Badge>}</span>}
              description="Plaćanje nije automatizovano: paket se menja ručno ovde. Niži paket nikada ne briše podatke — samo blokira novo korišćenje iznad ograničenja. Moduli ispod su dodatni prekidač platforme."
            />
            <CardBody>
              <ul className="mb-4 grid gap-2 text-sm sm:grid-cols-5">
                {limitKeysFor(tenant.vertical).map((k) => (
                  <li key={k} className="rounded-lg bg-slate-50 px-3 py-2">
                    <span className="block text-xs text-slate-500">{LIMIT_LABELS[k]}</span>
                    <span className="font-medium text-slate-900">{Math.round(usage[k] * 10) / 10}</span>
                    <span className="text-slate-500"> / {entitlements.limits[k] ?? "∞"}</span>
                  </li>
                ))}
              </ul>
              <PlanForm
                action={setTenantPlanAction.bind(null, tenant.id)}
                values={{
                  plan: sub?.plan ?? "free", status: sub?.status ?? "active", billingPeriod: sub?.billingPeriod ?? "",
                  currentPeriodEnd: iso(sub?.currentPeriodEnd), graceUntil: iso(sub?.graceUntil), note: sub?.note ?? "",
                  limits: Object.fromEntries(Object.entries(overrides).map(([k, v]) => [k, v === null ? "-" : String(v)])),
                }}
                defaults={planDefaults}
              >
                <ModuleCheckboxes vertical={tenant.vertical} checked={(m) => byKey.get(m)?.available ?? false} />
              </PlanForm>
              <ul className="mt-4 space-y-1 text-xs text-slate-500">
                {modules.filter((m) => m.available && !m.active).map((m) => (
                  <li key={m.module}>
                    {MODULES[m.module].label}: dostupno, ali {!m.entitled ? "nije u paketu" : !m.enabled ? "vlasnik ga je isključio" : "nedostaje potreban modul"}.
                  </li>
                ))}
                {byKey.get("ai_dictation")?.active && (
                  <li>AI diktiranje: {tenant.settings?.aiDictationEnabled ? "vlasnik ga je uključio (potvrdio ugovore o obradi)" : "dostupno, vlasnik ga još nije uključio"}.</li>
                )}
              </ul>
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Istorija (platforma)" />
            {history.length === 0 ? (
              <CardBody><p className="text-sm text-slate-500">Nema zapisa.</p></CardBody>
            ) : (
              <ul className="divide-y divide-slate-100">
                {history.map((h) => (
                  <li key={h.id} className="px-5 py-2.5 text-sm">
                    <span className="font-medium text-slate-900">{ACTION_LABEL[h.action] ?? h.action}</span>
                    <span className="block text-slate-600">{describe(h.action, h.metadata)}</span>
                    <span className="block text-xs text-slate-500">{formatDateTime(h.createdAt, TZ)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
        <div className="space-y-6">
          {tenant.status === "active" && (
            <Card>
              <CardHeader title="Podrška" description="Uđite u ordinaciju da pogledate ili popravite nešto." />
              <CardBody><SupportForm action={startSupportAction.bind(null, tenant.id)} minutes={SUPPORT_SESSION_MINUTES} /></CardBody>
            </Card>
          )}
          <Card>
            <CardHeader title="Podaci" />
            <CardBody>
              <DefinitionList
                items={[
                  { label: "Vlasnik", value: owners.length ? owners.map((o) => (
                    <span key={o.user.email} className="block">
                      {o.user.fullName} <span className="text-slate-500">({o.user.email})</span>
                      {o.status === "invited" && <Badge tone="amber" className="ml-1">Pozvan</Badge>}
                      {o.status === "invited" && <ResendInviteButton action={resendOwnerInviteAction.bind(null, id, o.id)} />}
                      {o.status === "disabled" && <Badge tone="neutral" className="ml-1">Deaktiviran</Badge>}
                    </span>
                  )) : "—" },
                  { label: "Poslednja prijava vlasnika", value: owners.map((o) => o.user.lastLoginAt).filter(Boolean).length ? formatDateTime(owners.map((o) => o.user.lastLoginAt!).filter(Boolean).sort((a, b) => +b - +a)[0], TZ) : "—" },
                  { label: "Zaposleni", value: `${staff.active ?? 0} aktivnih${staff.invited ? `, ${staff.invited} pozvanih` : ""}${staff.disabled ? `, ${staff.disabled} deaktiviranih` : ""}` },
                  { label: "Pacijenti / termini", value: `${tenant._count.patients} / ${tenant._count.appointments}` },
                  { label: "Kontakt", value: [tenant.settings?.phone, tenant.settings?.email, tenant.settings?.address].filter(Boolean).join(" · ") || "—" },
                  { label: "PIB", value: tenant.settings?.taxId ?? "—" },
                  { label: "Nastanak", value: tenant.origin === "self_signup" ? `Samostalna registracija${tenant.termsVersion ? ` · uslovi ${tenant.termsVersion}` : ""}` : "Platforma" },
                ]}
              />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Zahtevi za prelazak" />
            <CardBody>
              {upgradeRequests.length === 0 ? <p className="text-sm text-slate-500">Nema zahteva.</p> : (
                <ul className="space-y-2 text-sm">
                  {upgradeRequests.map((r) => (
                    <li key={r.id}>
                      <span className="font-medium">{PLANS[r.plan as PlanKey].name}</span> · {formatDate(r.createdAt, TZ)} <Badge tone={r.status === "open" ? "amber" : "neutral"}>{r.status === "open" ? "Otvoren" : r.status === "handled" ? "Rešen" : "Odbačen"}</Badge>
                      {r.trigger && <span className="block text-xs text-slate-500">Povod: {r.trigger}</span>}
                      {r.message && <span className="block text-xs text-slate-600">{r.message}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title={tenant.status === "active" ? "Suspenzija" : "Ponovno aktiviranje"} />
            <CardBody>
              <StatusForm action={setTenantStatusAction.bind(null, tenant.id)} status={tenant.status} />
            </CardBody>
          </Card>
        </div>
      </div>
    </div>
  );
}
