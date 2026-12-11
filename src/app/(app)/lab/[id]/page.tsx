import type { Metadata } from "next";
import Link from "next/link";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { loadOrNotFound, sp, uuidParam } from "@/server/page-helpers";
import { getLabProtocol } from "@/server/services/lab/protocols";
import { getLabCatalog } from "@/server/services/lab/catalog";
import { getLabProtocolBilling } from "@/server/services/lab/charges";
import { PaymentForm } from "../../patients/[id]/finance/payment-form";
import { t } from "@/i18n";
import { formatDate, todayIn } from "@/lib/dates";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { DefinitionList, NoPermission } from "@/components/ui/page";
import { PROTOCOL_STATUS, RESULT_LABEL, fullName } from "@/components/lab/labels";
import { formatProtocolLabel } from "@/lib/lab/protocol-number";
import { formatDateTime } from "@/lib/dates";
import { formatMoney, fromPara, sumPara } from "@/lib/money";
import { ResultForm } from "./result-form";
import { ActionButton, ReasonForm } from "./action-buttons";
import { AddAnalysisForm } from "./add-analysis-form";
import {
  addLabAnalysisAction, cancelLabAnalysisAction, cancelLabProtocolAction, emailLabResultAction, markLabAnalysisDoneAction,
  recordLabPaymentAction, reopenLabAnalysisAction,
} from "../actions";

export const metadata: Metadata = { title: "Protokol" };

type Protocol = Awaited<ReturnType<typeof getLabProtocol>>;
type Analysis = Protocol["analyses"][number];

function ResultView({ analysis }: { analysis: Analysis }) {
  if (!analysis.result) return <p className="text-sm text-slate-500">Rezultat još nije unet.</p>;
  return (
    <div className="space-y-3 text-sm">
      <p><span className="text-slate-500">Rezultat:</span> <strong>{RESULT_LABEL[analysis.result]}</strong></p>
      {analysis.isolates.map((iso) => (
        <div key={iso.id} className="rounded-lg border border-slate-200 p-3">
          <p className="font-medium">{iso.organismName} {iso.colonyCount}</p>
          {iso.susceptibilities.length > 0 && (
            <ul className="mt-2 grid grid-cols-1 gap-x-6 sm:grid-cols-2">
              {iso.susceptibilities.map((s) => (
                <li key={s.id} className="flex justify-between border-b border-dashed border-slate-200 py-0.5">
                  <span>{s.antibioticName}</span><strong>{s.value}</strong>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
      {analysis.comment && <p className="whitespace-pre-line"><span className="text-slate-500">Komentar:</span> {analysis.comment}</p>}
      {analysis.directive && <p className="whitespace-pre-line"><span className="text-slate-500">Direktiva:</span> {analysis.directive}</p>}
    </div>
  );
}

export default async function LabProtocolPage({ params, searchParams }: PageProps<"/lab/[id]">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "lab.read")) return <NoPermission />;
  const id = uuidParam((await params).id);
  const query = await searchParams;
  const [protocol, catalog, billing] = await Promise.all([
    loadOrNotFound(getLabProtocol(ctx, id)),
    getLabCatalog(ctx),
    can(ctx, "finance.read") ? getLabProtocolBilling(ctx, id) : Promise.resolve(null),
  ]);
  const canWrite = can(ctx, "lab.write") && protocol.status !== "cancelled";
  const active = protocol.analyses.filter((a) => !a.cancelledAt);
  const total = sumPara(active.map((a) => a.price));
  const organisms = catalog.organisms.filter((o) => o.active).map((o) => o.name);
  const groupNames = [...new Set(catalog.antibiotics.filter((a) => a.active).map((a) => a.groupName))];
  const antibioticGroups = groupNames.map((groupName) => ({
    groupName, names: catalog.antibiotics.filter((a) => a.active && a.groupName === groupName).map((a) => a.name),
  }));
  const commentsFor = (testTypeId: string) =>
    catalog.comments.filter((c) => c.active && (c.testTypeId === testTypeId || c.testTypeId === null)).map((c) => c.text);
  const status = PROTOCOL_STATUS[protocol.status];

  return (
    <div className="max-w-5xl space-y-4">
      <Link href="/lab" className="text-sm text-slate-500 hover:text-slate-900">← Protokoli</Link>
      {sp(query.created) === "1" && <Alert tone="success">Protokol je sačuvan pod brojem {formatProtocolLabel(protocol.number, protocol.year)}.</Alert>}
      {protocol.status === "cancelled" && (
        <Alert tone="error">Protokol je storniran{protocol.cancelReason ? `: ${protocol.cancelReason}` : ""}. Broj ostaje u knjizi protokola.</Alert>
      )}
      <Card>
        <CardHeader
          title={<span className="tabular-nums">Protokol {formatProtocolLabel(protocol.number, protocol.year)}</span>}
          description={<Link href={`/patients/${protocol.patient.id}`} className="font-medium text-slate-800 hover:underline">{fullName(protocol.patient)} · karton {protocol.patient.patientNumber}</Link>}
          actions={<Badge tone={status.tone}>{status.label}</Badge>}
        />
        <CardBody>
          <DefinitionList items={[
            { label: "Lokacija", value: protocol.location.name },
            { label: "Prijem", value: formatDateTime(protocol.createdAt, ctx.timezone) },
            { label: "Dijagnoza", value: protocol.diagnosis ?? "—" },
            { label: "Ko šalje", value: protocol.referredBy ?? "Po sopstvenom zahtevu" },
            { label: "Trudnica", value: protocol.isPregnant ? "Da" : "Ne" },
            { label: "Ukupno", value: formatMoney(fromPara(total)) },
          ]} />
        </CardBody>
      </Card>

      {protocol.status === "completed" && (
        <Card>
          <CardHeader
            title="Nalaz"
            description={protocol.patient.email ? `Pacijent: ${protocol.patient.email}` : "Pacijent nema e-mail adresu u kartonu."}
            actions={
              <>
                <a href={`/lab/${protocol.id}/nalaz`} target="_blank" rel="noopener" className="inline-flex h-8 items-center rounded-lg bg-teal-700 px-3 text-sm font-medium text-white hover:bg-teal-800">Otvori nalaz (PDF)</a>
                {can(ctx, "lab.write") && protocol.patient.email && (
                  <ActionButton action={emailLabResultAction.bind(null, protocol.id)} label="Pošalji e-mailom" />
                )}
              </>
            }
          />
        </Card>
      )}
      {protocol.analyses.map((analysis) => {
        const isEditable = canWrite && !analysis.cancelledAt && !analysis.doneAt && analysis.testType.kind === "culture";
        const isRemovable = canWrite && !analysis.cancelledAt && !analysis.result && !analysis.doneAt;
        return (
          <Card key={analysis.id} className={analysis.cancelledAt ? "opacity-60" : undefined}>
            <CardHeader
              title={<span className={analysis.cancelledAt ? "line-through" : undefined}>{analysis.testType.name}</span>}
              description={`${formatMoney(analysis.price)}${analysis.cancelledAt ? ` · uklonjena${analysis.cancelReason ? `: ${analysis.cancelReason}` : ""}` : ""}`}
              actions={
                <>
                  {analysis.result && <Badge tone={analysis.result === "positive" ? "red" : "green"}>{RESULT_LABEL[analysis.result]}</Badge>}
                  {analysis.doneAt && <Badge tone="teal">Gotovo</Badge>}
                  {canWrite && !analysis.cancelledAt && analysis.result && !analysis.doneAt && (
                    <ActionButton action={markLabAnalysisDoneAction.bind(null, protocol.id, analysis.id)} label="Gotovo" variant="primary" />
                  )}
                  {canWrite && analysis.doneAt && analysis.testType.kind === "culture" && (
                    <ActionButton action={reopenLabAnalysisAction.bind(null, protocol.id, analysis.id)} label="Vrati u rad" />
                  )}
                </>
              }
            />
            {!analysis.cancelledAt && (
              <CardBody className="space-y-4">
                {isEditable ? (
                  <ResultForm
                    protocolId={protocol.id}
                    analysisId={analysis.id}
                    initial={{
                      result: analysis.result,
                      comment: analysis.comment ?? "",
                      directive: analysis.directive ?? "",
                      isolates: analysis.isolates.map((i) => ({
                        organismName: i.organismName, colonyCount: i.colonyCount,
                        susceptibilities: i.susceptibilities.map((s) => ({ antibioticName: s.antibioticName, value: s.value })),
                      })),
                    }}
                    organisms={organisms}
                    antibioticGroups={antibioticGroups}
                    comments={commentsFor(analysis.testType.id)}
                  />
                ) : (
                  <ResultView analysis={analysis} />
                )}
                {isRemovable && (
                  <details className="text-sm">
                    <summary className="cursor-pointer text-slate-500">Ukloni analizu iz protokola</summary>
                    <div className="mt-2 max-w-md">
                      <ReasonForm action={cancelLabAnalysisAction.bind(null, protocol.id, analysis.id)} label="Ukloni analizu" reasonLabel="Razlog (nije obavezno)" />
                    </div>
                  </details>
                )}
              </CardBody>
            )}
          </Card>
        );
      })}

      {billing && (
        <Card>
          <CardHeader
            title="Naplata"
            description={`Za naplatu ${formatMoney(fromPara(billing.chargePara))} · uplaćeno ${formatMoney(fromPara(billing.paidPara))}`}
            actions={<Badge tone={billing.duePara > BigInt(0) ? "amber" : "green"}>{billing.duePara > BigInt(0) ? `Duguje ${formatMoney(fromPara(billing.duePara))}` : "Plaćeno"}</Badge>}
          />
          <CardBody className="space-y-4">
            {billing.payments.length > 0 && (
              <ul className="divide-y divide-slate-100 text-sm">
                {billing.payments.map((p) => (
                  <li key={p.id} className={`flex justify-between py-1.5 ${p.voidedAt ? "text-slate-400 line-through" : ""}`}>
                    <span>{formatDate(p.paidAt, ctx.timezone)} · {t.paymentMethod[p.method]}</span>
                    <span className="tabular-nums">{formatMoney(p.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
            {billing.canRecord && protocol.status !== "cancelled" && billing.duePara > BigInt(0) && (
              <div className="max-w-md">
                <PaymentForm
                  action={recordLabPaymentAction.bind(null, protocol.id, protocol.patient.id)}
                  today={todayIn(ctx.timezone)}
                  suggested={fromPara(billing.duePara).replace(".", ",")}
                  labProtocolId={protocol.id}
                />
              </div>
            )}
          </CardBody>
        </Card>
      )}
      {canWrite && (
        <Card>
          <CardHeader title="Dodaj analizu" />
          <CardBody>
            <AddAnalysisForm
              action={addLabAnalysisAction.bind(null, protocol.id)}
              testTypes={catalog.testTypes.filter((t) => t.active).map((t) => ({ id: t.id, label: `${t.name} (${formatMoney(t.price)})` }))}
            />
          </CardBody>
        </Card>
      )}
      {canWrite && (
        <details className="rounded-xl border border-red-100 bg-white px-5 py-4 text-sm">
          <summary className="cursor-pointer font-medium text-red-700">Storniraj protokol</summary>
          <p className="my-2 text-slate-600">Protokol se ne briše: ostaje u knjizi protokola kao storniran, a njegov broj se ne koristi ponovo.</p>
          <div className="max-w-md">
            <ReasonForm action={cancelLabProtocolAction.bind(null, protocol.id)} label="Storniraj protokol" reasonLabel="Razlog storna" required />
          </div>
        </details>
      )}
    </div>
  );
}
