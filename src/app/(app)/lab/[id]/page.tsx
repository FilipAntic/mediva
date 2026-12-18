import type { Metadata } from "next";
import Link from "next/link";
import { ChevronDown, FileText, MoreHorizontal } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { loadOrNotFound, sp, uuidParam } from "@/server/page-helpers";
import { getLabProtocol } from "@/server/services/lab/protocols";
import { getLabCatalog } from "@/server/services/lab/catalog";
import { getLabProtocolBilling } from "@/server/services/lab/charges";
import { getLabProtocolHistory } from "@/server/services/lab/history";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { canSeeLabAmounts } from "@/server/services/lab/common";
import { countWithoutPrice, formatTestPrice } from "@/lib/lab/test-price";
import { Badge } from "@/components/ui/badge";
import { Alert } from "@/components/ui/alert";
import { NoPermission } from "@/components/ui/page";
import { PROTOCOL_HISTORY_LABEL, PROTOCOL_STATUS, RESULT_LABEL, fullName } from "@/components/lab/labels";
import { formatProtocolLabel } from "@/lib/lab/protocol-number";
import { formatDate, formatDateTime, todayIn } from "@/lib/dates";
import { formatMoney, fromPara, sumPara } from "@/lib/money";
import { t } from "@/i18n";
import { ResultForm } from "./result-form";
import { ActionButton, ReasonForm } from "./action-buttons";
import { AddAnalysesPanel } from "./add-analyses-panel";
import { PaymentPanel } from "./payment-panel";
import { ProtocolDetailsForm } from "./details-form";
import { Suspense } from "react";
import { DropdownMenu } from "@/components/shell/dropdown-menu";
import {
  addLabAnalysesAction, cancelLabAnalysisAction, cancelLabProtocolAction, emailLabResultAction,
  recordLabPaymentAction, reopenLabAnalysisAction, updateLabProtocolDetailsAction,
} from "../actions";

export const metadata: Metadata = { title: "Protokol" };

type Protocol = Awaited<ReturnType<typeof getLabProtocol>>;
type Analysis = Protocol["analyses"][number];

/** One line under the analysis name: what the result is, so a closed row still tells the story. */
function resultSummary(a: Analysis): string {
  if (a.cancelledAt) return `Uklonjena${a.cancelReason ? `: ${a.cancelReason}` : ""}`;
  if (!a.result) return "Rezultat nije unet";
  if (a.result === "negative") return a.comment ? `Negativan · ${a.comment.split("\n")[0]}` : "Negativan";
  const organisms = a.isolates.map((i) => `${i.organismName}${i.colonyCount ? ` ${i.colonyCount}` : ""}`).join("; ") || "Pozitivan";
  const tested = a.isolates.reduce((n, i) => n + i.susceptibilities.length, 0);
  return tested ? `${organisms} · antibiogram ${tested}` : organisms;
}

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
                <li key={s.id} className="flex justify-between border-b border-dashed border-slate-200 py-0.5"><span>{s.antibioticName}</span><strong>{s.value}</strong></li>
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

function BillingBadge({ duePara, unpricedCount }: { duePara: bigint; unpricedCount: number }) {
  if (duePara > BigInt(0)) return <Badge tone="amber">Duguje</Badge>;
  if (unpricedCount > 0) return <Badge tone="amber">Cena nije uneta</Badge>;
  return <Badge tone="green">Plaćeno</Badge>;
}

export default async function LabProtocolPage({ params, searchParams }: PageProps<"/lab/[id]">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "lab.read")) return <NoPermission />;
  const id = uuidParam((await params).id);
  const query = await searchParams;
  const [protocol, catalog, billing, history] = await Promise.all([
    loadOrNotFound(getLabProtocol(ctx, id)),
    getLabCatalog(ctx),
    canSeeLabAmounts(ctx) ? getLabProtocolBilling(ctx, id) : Promise.resolve(null),
    getLabProtocolHistory(ctx, id),
  ]);
  const canWrite = can(ctx, "lab.write") && protocol.status !== "cancelled";
  const active = protocol.analyses.filter((a) => !a.cancelledAt);
  const total = sumPara(active.map((a) => a.price));
  const unpricedCount = protocol.status === "cancelled" ? 0 : countWithoutPrice(active);
  const organisms = catalog.organisms.filter((o) => o.active).map((o) => o.name);
  const groupNames = [...new Set(catalog.antibiotics.filter((a) => a.active).map((a) => a.groupName))];
  const antibioticGroups = groupNames.map((groupName) => ({
    groupName, names: catalog.antibiotics.filter((a) => a.active && a.groupName === groupName).map((a) => a.name),
  }));
  const commentsFor = (testTypeId: string) =>
    catalog.comments.filter((c) => c.active && (c.testTypeId === testTypeId || c.testTypeId === null)).map((c) => c.text);
  const isEditable = (a: Analysis) => canWrite && !a.cancelledAt && !a.doneAt && a.testType.kind === "culture";
  // The first analysis still waiting for its result opens by itself; everything else stays folded.
  const openId = protocol.analyses.find(isEditable)?.id;
  const status = PROTOCOL_STATUS[protocol.status];
  const done = active.filter((a) => a.doneAt).length;

  return (
    <div className="space-y-5">
      <Link href="/lab" className="text-sm text-slate-500 hover:text-slate-900">← Protokoli</Link>
      {sp(query.created) === "1" && <Alert tone="success">Protokol je sačuvan pod brojem {formatProtocolLabel(protocol.number, protocol.year)}.</Alert>}
      {protocol.status === "cancelled" && (
        <Alert tone="error">Protokol je storniran{protocol.cancelReason ? `: ${protocol.cancelReason}` : ""}. Broj ostaje u knjizi protokola.</Alert>
      )}

      <header className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white px-6 py-5 shadow-sm">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tabular-nums text-slate-900">Protokol {formatProtocolLabel(protocol.number, protocol.year)}</h1>
            <Badge tone={status.tone}>{status.label}</Badge>
          </div>
          <p className="text-base">
            <Link href={`/patients/${protocol.patient.id}`} className="font-medium text-slate-900 hover:underline">{fullName(protocol.patient)}</Link>
            <span className="text-slate-500"> · karton {protocol.patient.patientNumber}{protocol.patient.dateOfBirth ? ` · ${formatDate(protocol.patient.dateOfBirth, "UTC")}` : ""}</span>
          </p>
          <p className="text-sm text-slate-600">
            {protocol.location.name} · {formatDateTime(protocol.createdAt, ctx.timezone)} · {protocol.referredBy ?? "Po sopstvenom zahtevu"}
            {protocol.diagnosis ? ` · ${protocol.diagnosis}` : ""}
          </p>
          {protocol.isPregnant && <Badge tone="violet">Trudnica</Badge>}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {protocol.status === "completed" && (
            <a href={`/lab/${protocol.id}/nalaz`} target="_blank" rel="noopener" className="inline-flex h-10 items-center gap-2 rounded-lg bg-teal-700 px-4 text-sm font-semibold text-white shadow-sm hover:bg-teal-800">
              <FileText className="size-4" aria-hidden />Nalaz (PDF)
            </a>
          )}
          {protocol.status === "completed" && can(ctx, "lab.write") && protocol.patient.email && (
            <ActionButton action={emailLabResultAction.bind(null, protocol.id)} label="Pošalji e-mailom" />
          )}
          {canWrite && (
            <ProtocolDetailsForm
              action={updateLabProtocolDetailsAction.bind(null, protocol.id)}
              initial={{ diagnosis: protocol.diagnosis, referredBy: protocol.referredBy, isPregnant: protocol.isPregnant }}
            />
          )}
          {canWrite && (
            <Suspense>
              <DropdownMenu
                className="relative"
                summaryClassName="flex h-10 cursor-pointer list-none items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50"
                summary={<><MoreHorizontal className="size-4" aria-hidden />Više<ChevronDown className="size-4" aria-hidden /></>}
                panelClassName="absolute right-0 z-10 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-4 shadow-lg"
              >
                <p className="mb-2 text-sm font-semibold text-red-700">Storniraj protokol</p>
                <p className="mb-3 text-xs text-slate-600">Protokol se ne briše: ostaje u knjizi kao storniran, a broj se ne koristi ponovo.</p>
                <ReasonForm action={cancelLabProtocolAction.bind(null, protocol.id)} label="Storniraj" reasonLabel="Razlog storna" required />
              </DropdownMenu>
            </Suspense>
          )}
        </div>
      </header>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <section aria-label="Analize" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Analize <span className="font-normal text-slate-500">· {done} od {active.length} gotovo</span>
            </h2>
            {canWrite && (
              <AddAnalysesPanel
                action={addLabAnalysesAction.bind(null, protocol.id)}
                testTypes={catalog.testTypes.filter((tt) => tt.active).map((tt) => ({ id: tt.id, name: tt.name, groupName: tt.groupName, price: tt.price?.toString() ?? null }))}
              />
            )}
          </div>

          {protocol.analyses.map((analysis) => {
            const editable = isEditable(analysis);
            const removable = canWrite && !analysis.cancelledAt && !analysis.result && !analysis.doneAt;
            return (
              <details
                key={analysis.id} name="analize" open={analysis.id === openId}
                className={`group overflow-hidden rounded-2xl border bg-white shadow-sm ${analysis.cancelledAt ? "border-slate-200 opacity-60" : "border-slate-200 open:border-teal-300 open:ring-1 open:ring-teal-200"}`}
              >
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 px-5 py-4 hover:bg-slate-50">
                  <ChevronDown className="size-4 shrink-0 -rotate-90 text-slate-400 transition-transform group-open:rotate-0" aria-hidden />
                  <span className="min-w-0 flex-1 basis-[calc(100%-2rem)] sm:basis-0">
                    <span className={`block text-base font-semibold text-slate-900 ${analysis.cancelledAt ? "line-through" : ""}`}>{analysis.testType.name}</span>
                    <span className="block truncate text-sm text-slate-600">{resultSummary(analysis)}</span>
                  </span>
                  {/* On phones the price and status go below the name, so a long name never runs into them. */}
                  <span className="flex w-full flex-wrap items-center gap-3 pl-7 sm:w-auto sm:pl-0">
                    {billing && <span className="text-sm tabular-nums text-slate-500">{formatTestPrice(analysis.price)}</span>}
                    {analysis.result && !analysis.cancelledAt && <Badge tone={analysis.result === "positive" ? "red" : "green"}>{RESULT_LABEL[analysis.result]}</Badge>}
                    {analysis.doneAt ? <Badge tone="teal">Gotovo</Badge> : !analysis.cancelledAt && <Badge tone="amber">U radu</Badge>}
                  </span>
                </summary>
                {!analysis.cancelledAt && (
                  <div className="space-y-4 border-t border-slate-100 px-5 py-4">
                    {editable ? (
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
                    <div className="flex flex-wrap items-start gap-3 border-t border-slate-100 pt-3">
                      {canWrite && analysis.doneAt && analysis.testType.kind === "culture" && (
                        <ActionButton action={reopenLabAnalysisAction.bind(null, protocol.id, analysis.id)} label="Vrati u rad (ispravka)" />
                      )}
                      {removable && (
                        <details className="text-sm">
                          <summary className="cursor-pointer text-slate-500 hover:text-slate-800">Ukloni analizu iz protokola</summary>
                          <div className="mt-2 max-w-md">
                            <ReasonForm action={cancelLabAnalysisAction.bind(null, protocol.id, analysis.id)} label="Ukloni analizu" reasonLabel="Razlog (nije obavezno)" />
                          </div>
                        </details>
                      )}
                    </div>
                  </div>
                )}
              </details>
            );
          })}
        </section>

        <aside className="space-y-4">
          {billing && (
            <Card>
              <CardHeader title="Naplata" actions={<BillingBadge duePara={billing.duePara} unpricedCount={unpricedCount} />} />
              <CardBody className="space-y-3">
                {unpricedCount > 0 && <p className="text-xs text-amber-800">Analize bez unete cene: {unpricedCount}. Nisu u iznosu za naplatu.</p>}
                <dl className="space-y-1 text-sm">
                  <div className="flex justify-between"><dt className="text-slate-500">Za naplatu</dt><dd className="tabular-nums">{formatMoney(fromPara(billing.chargePara))}</dd></div>
                  <div className="flex justify-between"><dt className="text-slate-500">Uplaćeno</dt><dd className="tabular-nums">{formatMoney(fromPara(billing.paidPara))}</dd></div>
                  <div className="flex justify-between border-t border-slate-100 pt-1 font-semibold"><dt>Duguje</dt><dd className="tabular-nums">{formatMoney(fromPara(billing.duePara > BigInt(0) ? billing.duePara : BigInt(0)))}</dd></div>
                </dl>
                {billing.payments.length > 0 && (
                  <ul className="space-y-0.5 text-xs text-slate-500">
                    {billing.payments.map((p) => (
                      <li key={p.id} className={`flex justify-between ${p.voidedAt ? "line-through" : ""}`}>
                        <span>{formatDate(p.paidAt, ctx.timezone)} · {t.paymentMethod[p.method]}</span><span className="tabular-nums">{formatMoney(p.amount)}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {billing.canRecord && protocol.status !== "cancelled" && billing.duePara > BigInt(0) && (
                  <PaymentPanel
                    action={recordLabPaymentAction.bind(null, protocol.id, protocol.patient.id)}
                    today={todayIn(ctx.timezone)} suggested={fromPara(billing.duePara).replace(".", ",")} labProtocolId={protocol.id}
                  />
                )}
              </CardBody>
            </Card>
          )}
          {!billing && <Card><CardBody className="text-sm text-slate-600">Ukupno: <strong>{formatMoney(fromPara(total))}</strong>{unpricedCount > 0 && <span className="block text-xs text-amber-800">Analize bez unete cene: {unpricedCount}</span>}</CardBody></Card>}

          <Card>
            <CardHeader title="Istorija" />
            <CardBody>
              <ol className="space-y-2 text-sm">
                {history.map((h) => (
                  <li key={h.id} className="flex gap-3">
                    <span className="w-24 shrink-0 tabular-nums text-xs text-slate-500">{formatDateTime(h.at, ctx.timezone)}</span>
                    <span><strong className="font-medium text-slate-900">{h.actor}</strong> <span className="text-slate-600">{PROTOCOL_HISTORY_LABEL[h.action] ?? h.action}</span></span>
                  </li>
                ))}
                {history.length === 0 && <li className="text-slate-500">Nema zapisa.</li>}
              </ol>
            </CardBody>
          </Card>
        </aside>
      </div>
    </div>
  );
}
