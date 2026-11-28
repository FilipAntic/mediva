import type { Metadata } from "next";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { listLocations } from "@/server/services/locations";
import { NoPermission } from "@/components/ui/page";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DEFAULT_WORKING_HOURS } from "@/server/services/tenants";
import { saveLocationAction, setLocationActiveAction, setPrimaryLocationAction } from "../actions";
import { LocationActions, LocationForm } from "./forms";

export const metadata: Metadata = { title: "Lokacije" };

export default async function LocationsPage() {
  const ctx = await requireTenantContext();
  if (!can(ctx, "clinic.settings.manage")) return <NoPermission />;
  const locations = await listLocations(ctx);
  const active = locations.filter((l) => l.active).length;
  return (
    <div className="max-w-3xl space-y-6">
      <p className="text-sm text-slate-600">
        Pacijenti, kartoni i dugovanja su zajednički za sve lokacije. Svaka lokacija ima svoje radno vreme, stolice, termine i naplatu.
        {active > 1 && " Zaposleni biraju lokaciju na kojoj rade u levom meniju; kalendar prikazuje izabranu lokaciju."}
      </p>
      {locations.map((l) => (
        <Card key={l.id} className={l.active ? "" : "opacity-70"}>
          <CardHeader
            title={<span className="flex items-center gap-2">{l.name}{l.isPrimary && <Badge tone="teal">Glavna</Badge>}{!l.active && <Badge>Neaktivna</Badge>}</span>}
            description={`${l._count.resources} ${l._count.resources === 1 ? "aktivna stolica" : "aktivnih stolica"} · stolice uređujete u Podešavanja → Kalendar`}
            actions={
              <LocationActions
                makePrimary={!l.isPrimary && l.active ? setPrimaryLocationAction.bind(null, l.id) : undefined}
                toggle={l.isPrimary ? undefined : setLocationActiveAction.bind(null, l.id, !l.active)}
                active={l.active}
              />
            }
          />
          <CardBody>
            <LocationForm action={saveLocationAction.bind(null, l.id)} initial={l} />
          </CardBody>
        </Card>
      ))}
      <Card>
        <details>
          <summary className="cursor-pointer list-none px-5 py-4 text-sm font-semibold text-teal-700 hover:bg-slate-50">+ Dodaj lokaciju</summary>
          <CardBody className="border-t border-slate-100">
            <LocationForm action={saveLocationAction.bind(null, null)} initial={{ name: "", address: null, phone: null, workingHours: DEFAULT_WORKING_HOURS }} />
          </CardBody>
        </details>
      </Card>
    </div>
  );
}
