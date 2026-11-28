import type { Metadata } from "next";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { listProcedures } from "@/server/services/catalog";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { NoPermission } from "@/components/ui/page";
import { ProcedureRow } from "./catalog-row";
import { saveProcedureAction } from "../actions";

export const metadata: Metadata = { title: "Cenovnik" };

export default async function CatalogPage() {
  const ctx = await requireTenantContext();
  if (!can(ctx, "catalog.configure")) return <NoPermission />;
  const procedures = await listProcedures(ctx);
  return (
    <Card>
      <CardHeader
        title="Cenovnik i katalog procedura"
        description="Podrazumevana lista je polazna tačka — prilagodite nazive i cene vašoj ordinaciji. Cena se predlaže pri planiranju i evidentiranju, a može se promeniti."
      />
      <CardBody className="divide-y divide-slate-100">
        {procedures.map((p) => (
          <ProcedureRow key={p.id} action={saveProcedureAction.bind(null, p.id)} initial={{ ...p, defaultPrice: p.defaultPrice?.toFixed(2) ?? null }} />
        ))}
        <div className="pt-3">
          <p className="mb-1 text-xs font-medium uppercase tracking-wide text-slate-500">Nova procedura</p>
          <ProcedureRow action={saveProcedureAction.bind(null, null)} />
        </div>
      </CardBody>
    </Card>
  );
}
