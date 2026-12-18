import type { Metadata } from "next";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getLabCatalog, getLabResultFooter } from "@/server/services/lab/catalog";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { NoPermission, PageHeader } from "@/components/ui/page";
import { Alert } from "@/components/ui/alert";
import { countWithoutPrice, formatTestPrice } from "@/lib/lab/test-price";
import {
  addLabAntibioticAction, addLabCommentAction, addLabOrganismAction, saveLabResultFooterAction, saveLabTestTypeAction, setLabCatalogItemActiveAction,
} from "../actions";
import { AddByNameForm, AddCommentForm, FooterForm, NewTestTypeForm, TestTypeRow, ToggleActive } from "./forms";

export const metadata: Metadata = { title: "Analize i šifarnici" };

function groupBy<T>(items: T[], key: (item: T) => string): [string, T[]][] {
  const map = new Map<string, T[]>();
  for (const item of items) map.set(key(item), [...(map.get(key(item)) ?? []), item]);
  return [...map.entries()];
}

export default async function LabCatalogPage() {
  const ctx = await requireTenantContext();
  if (!can(ctx, "lab.read")) return <NoPermission />;
  const canEdit = can(ctx, "lab.catalog");
  const [catalog, footer] = await Promise.all([getLabCatalog(ctx), getLabResultFooter(ctx)]);
  const testTypeName = new Map(catalog.testTypes.map((t) => [t.id, t.name]));
  const unpricedCount = countWithoutPrice(catalog.testTypes.filter((t) => t.active));
  const antibioticGroups = [...new Set(catalog.antibiotics.map((a) => a.groupName))];

  return (
    <div className="max-w-5xl space-y-4">
      <PageHeader title="Analize i šifarnici" description={canEdit ? "Cene i nazivi važe za nove protokole; postojeći protokoli zadržavaju cenu iz trenutka prijema. Stavke se isključuju, ne brišu." : "Pregled šifarnika. Izmene radi vlasnik ili administrator."} />

      <Card>
        <CardHeader title="Tekst na dnu nalaza" description="Npr. ko verifikuje rezultate i „Važi bez pečata i potpisa”." />
        <CardBody>
          {canEdit ? <FooterForm action={saveLabResultFooterAction} footer={footer ?? ""} /> : <p className="whitespace-pre-line text-sm">{footer ?? "—"}</p>}
        </CardBody>
      </Card>

      <Card>
        <CardHeader title="Analize i cene" description={`${catalog.testTypes.filter((t) => t.active).length} aktivnih`} />
        <CardBody className="space-y-5">
          {canEdit && unpricedCount > 0 && <Alert tone="warning">Aktivne analize bez cene: {unpricedCount}. Unesite svoje cene pre prvog protokola: protokol čuva cenu iz trenutka prijema.</Alert>}
          {groupBy(catalog.testTypes, (t) => t.groupName).map(([groupName, items]) => (
            <section key={groupName}>
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">{groupName}</h3>
              <div className="divide-y divide-slate-100">
                {items.map((t) => canEdit ? (
                  <TestTypeRow key={t.id} action={saveLabTestTypeAction.bind(null, t.id)} name={t.name} groupName={t.groupName} price={t.price?.toString() ?? ""} active={t.active} />
                ) : (
                  <div key={t.id} className={`flex justify-between py-2 text-sm ${t.active ? "" : "text-slate-400 line-through"}`}><span>{t.name}</span><span className="tabular-nums">{formatTestPrice(t.price)}</span></div>
                ))}
              </div>
            </section>
          ))}
          {canEdit && (
            <section className="border-t border-slate-100 pt-4">
              <h3 className="mb-2 text-sm font-semibold text-slate-900">Nova analiza</h3>
              <NewTestTypeForm action={saveLabTestTypeAction.bind(null, null)} groups={[...new Set(catalog.testTypes.map((t) => t.groupName))]} />
            </section>
          )}
        </CardBody>
      </Card>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader title="Bakterije" description={`${catalog.organisms.length} u šifarniku`} />
          <CardBody className="space-y-3">
            {canEdit && <AddByNameForm action={addLabOrganismAction} label="Nova bakterija" />}
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto text-sm">
              {catalog.organisms.map((o) => (
                <li key={o.id} className="flex items-center justify-between py-1.5">
                  <span className={o.active ? "italic" : "italic text-slate-400 line-through"}>{o.name}</span>
                  {canEdit && <ToggleActive action={setLabCatalogItemActiveAction.bind(null, o.id)} kind="organism" active={o.active} label={o.name} />}
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Antibiotici" description="Grupe se štampaju kao naslovi na antibiogramu." />
          <CardBody className="space-y-3">
            {canEdit && <AddByNameForm action={addLabAntibioticAction} label="Novi antibiotik" extraField={{ name: "groupName", label: "Grupa", options: antibioticGroups }} />}
            <div className="max-h-96 space-y-3 overflow-y-auto text-sm">
              {groupBy(catalog.antibiotics, (a) => a.groupName).map(([groupName, items]) => (
                <section key={groupName}>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{groupName}</h3>
                  <ul>
                    {items.map((a) => (
                      <li key={a.id} className="flex items-center justify-between py-1">
                        <span className={a.active ? "" : "text-slate-400 line-through"}>{a.name}</span>
                        {canEdit && <ToggleActive action={setLabCatalogItemActiveAction.bind(null, a.id)} kind="antibiotic" active={a.active} label={a.name} />}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </CardBody>
        </Card>
      </div>

      <Card>
        <CardHeader title="Gotovi komentari" description="Nude se pri unosu rezultata za izabranu analizu." />
        <CardBody className="space-y-3">
          {canEdit && <AddCommentForm action={addLabCommentAction} testTypes={catalog.testTypes.filter((t) => t.active).map((t) => ({ id: t.id, name: t.name }))} />}
          <ul className="divide-y divide-slate-100 text-sm">
            {catalog.comments.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-1.5">
                <span className={c.active ? "" : "text-slate-400 line-through"}>
                  {c.text} <span className="text-xs text-slate-500">· {c.testTypeId ? testTypeName.get(c.testTypeId) : "sve analize"}</span>
                </span>
                {canEdit && <ToggleActive action={setLabCatalogItemActiveAction.bind(null, c.id)} kind="comment" active={c.active} label={c.text} />}
              </li>
            ))}
          </ul>
        </CardBody>
      </Card>
    </div>
  );
}
