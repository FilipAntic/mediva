import type { Metadata } from "next";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { listScheduleConfig } from "@/server/services/settings";
import { tenantDb } from "@/server/db/tenant-db";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { NoPermission } from "@/components/ui/page";
import { ProviderRow, ResourceRow, TypeRow } from "./schedule-forms";
import { saveScheduleItemAction } from "../actions";

export const metadata: Metadata = { title: "Podešavanje kalendara" };

export default async function ScheduleSettingsPage() {
  const ctx = await requireTenantContext();
  if (!can(ctx, "schedule.configure")) return <NoPermission />;
  const { providers, resources, types } = await listScheduleConfig(ctx);
  const locations = await tenantDb(ctx.tenantId).location.findMany({
    select: { id: true, name: true, active: true }, orderBy: [{ isPrimary: "desc" }, { name: "asc" }],
  });
  return (
    <div className="space-y-6">
      <Card>
        <CardHeader title="Doktori u kalendaru" description="Zaposleni postaju doktori preko stranice Zaposleni. Ovde menjate prikazno ime, boju i aktivnost." />
        <CardBody className="divide-y divide-slate-100">
          {providers.map((p) => (
            <ProviderRow key={p.id} action={saveScheduleItemAction.bind(null, "provider", p.id)} initial={p} linked={!!p.membership} />
          ))}
          <div className="pt-3">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">Spoljni saradnik (bez naloga)</p>
            <ProviderRow action={saveScheduleItemAction.bind(null, "provider", null)} />
          </div>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Stolice i prostorije" description={`Ako je dodeljena, stolica se ne može dvostruko zauzeti.${locations.filter((l) => l.active).length > 1 ? " Svaka stolica pripada jednoj lokaciji." : ""}`} />
        <CardBody className="divide-y divide-slate-100">
          {resources.map((r) => (
            <ResourceRow key={r.id} action={saveScheduleItemAction.bind(null, "resource", r.id)} initial={r} locations={locations} defaultLocationId={ctx.locationId} />
          ))}
          <div className="pt-3"><ResourceRow action={saveScheduleItemAction.bind(null, "resource", null)} locations={locations} defaultLocationId={ctx.locationId} /></div>
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="Vrste termina" description="Organizacione kategorije sa podrazumevanim trajanjem (nisu klinički kodovi)." />
        <CardBody className="divide-y divide-slate-100">
          {types.map((t) => <TypeRow key={t.id} action={saveScheduleItemAction.bind(null, "type", t.id)} initial={t} />)}
          <div className="pt-3"><TypeRow action={saveScheduleItemAction.bind(null, "type", null)} /></div>
        </CardBody>
      </Card>
    </div>
  );
}
