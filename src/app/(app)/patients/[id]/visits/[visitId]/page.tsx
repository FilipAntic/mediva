import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { currentVersion, getVisit } from "@/server/services/clinical/visits";
import { openPlanItems } from "@/server/services/clinical/plans";
import { listProcedures } from "@/server/services/catalog";
import { loadOrNotFound, uuidParam } from "@/server/page-helpers";
import { prisma } from "@/server/db/client";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { EmptyState, NoPermission } from "@/components/ui/page";
import { Badge } from "@/components/ui/badge";
import { t } from "@/i18n";
import { formatDate, formatDateTime } from "@/lib/dates";
import { findingLabel, formatSurfaces } from "@/lib/dental";
import { formatMoney, fromPara, sumPara } from "@/lib/money";
import type { ClinicalNoteVersion } from "@prisma/client";
import { AmendForm, CloseVisitButton, TreatmentForm, VoidButton, type NoteValues } from "./visit-forms";
import { NoteComposer } from "./note-composer";
import { tenantDb } from "@/server/db/tenant-db";
import { amendNoteAction, closeVisitAction, recordTreatmentAction, saveNoteAction, voidTreatmentAction } from "../actions";
import { UpgradePrompt } from "@/components/plan/upgrade-prompt";

export const metadata: Metadata = { title: "Poseta" };

function values(v: ClinicalNoteVersion | undefined): NoteValues {
  return {
    chiefComplaint: v?.chiefComplaint ?? null,
    findings: v?.findings ?? null,
    diagnosisCode: v?.diagnosisCode ?? null,
    diagnosisText: v?.diagnosisText ?? null,
    treatmentText: v?.treatmentText ?? null,
    recommendations: v?.recommendations ?? null,
    followUpDate: v?.followUpDate ? v.followUpDate.toISOString().slice(0, 10) : null,
  };
}

function NoteContent({ v }: { v: ClinicalNoteVersion }) {
  const rows: [string, string | null][] = [
    ["Razlog dolaska", v.chiefComplaint],
    ["Klinički nalaz", v.findings],
    ["Dijagnoza", [v.diagnosisCode, v.diagnosisText].filter(Boolean).join(" – ") || null],
    ["Urađeno", v.treatmentText],
    ["Preporuke", v.recommendations],
    ["Kontrola do", v.followUpDate ? formatDate(v.followUpDate, "UTC") : null],
  ];
  return (
    <dl className="space-y-2 text-sm">
      {rows.filter(([, val]) => val).map(([label, val]) => (
        <div key={label}><dt className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</dt><dd className="whitespace-pre-line text-slate-900">{val}</dd></div>
      ))}
    </dl>
  );
}

export default async function VisitPage({ params }: PageProps<"/patients/[id]/visits/[visitId]">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "clinical.read")) return <NoPermission />;
  const { id: rawId, visitId: rawVisit } = await params;
  const id = uuidParam(rawId);
  const visitId = uuidParam(rawVisit);
  const visit = await loadOrNotFound(getVisit(ctx, visitId));
  if (visit.patientId !== id) notFound();
  const tz = ctx.timezone;
  const open = visit.status === "open";
  const canWrite = can(ctx, "clinical.write");
  const canSign = can(ctx, "clinical.sign");

  const userIds = new Set<string>();
  for (const n of visit.notes) {
    n.versions.forEach((v) => userIds.add(v.authorId));
    if (n.signedById) userIds.add(n.signedById);
  }
  const users = await prisma.user.findMany({ where: { id: { in: [...userIds] } }, select: { id: true, fullName: true } });
  const name = (uid: string | null) => (uid ? (users.find((u) => u.id === uid)?.fullName ?? "—") : "—");

  const [procedures, planItems] = open && canWrite
    ? await Promise.all([listProcedures(ctx, { activeOnly: true }), openPlanItems(ctx, id)])
    : [[], []];
  const hasDraft = visit.notes.some((n) => n.status === "draft");
  const dictationEnabled = open && canWrite && ctx.modules.has("ai_dictation")
    ? !!(await tenantDb(ctx.tenantId).tenantSettings.findUnique({ where: { tenantId: ctx.tenantId }, select: { aiDictationEnabled: true } }))?.aiDictationEnabled
    : false;
  const activeTreatments = visit.treatments.filter((tr) => !tr.voidedAt);
  const total = fromPara(sumPara(activeTreatments.map((tr) => tr.price)));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href={`/patients/${id}/visits`} className="text-sm text-slate-500 hover:text-slate-800">← Sve posete</Link>
          <h2 className="mt-1 flex items-center gap-2 text-lg font-semibold">
            Poseta {formatDateTime(visit.startedAt, tz)} <Badge tone={open ? "teal" : "neutral"}>{t.visitStatus[visit.status]}</Badge>
          </h2>
          <p className="text-sm text-slate-500">
            {visit.provider.displayName}
            {visit.appointment && <> · <Link href={`/appointments/${visit.appointment.id}`} className="text-teal-700 hover:underline">termin</Link></>}
            {visit.closedAt && <> · zatvorena {formatDateTime(visit.closedAt, tz)}</>}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href={`/patients/${id}/chart`} className="text-sm font-medium text-teal-700 hover:underline">Zubni status →</Link>
          {open && canWrite && <CloseVisitButton action={closeVisitAction.bind(null, id, visitId)} />}
        </div>
      </div>

      {open && canWrite && ctx.lockedModules.has("ai_dictation") && <UpgradePrompt trigger="ai_dictation" plan={ctx.plan} />}

      {/* Clinical notes */}
      <Card>
        <CardHeader title="Klinička beleška" description="Nacrt se može menjati; potpisana beleška je trajni zapis." />
        <CardBody className="space-y-6">
          {visit.notes.map((n) => {
            const cur = currentVersion(n.versions);
            if (n.status === "draft") {
              return (
                <div key={n.id} className="space-y-2">
                  <Badge tone="amber">Nacrt sačuvan {formatDateTime(n.updatedAt, tz)} · {name(cur?.authorId ?? null)}</Badge>
                  {open && canWrite ? (
                    <NoteComposer key={`${n.id}-${n.updatedAt.toISOString()}`} visitId={visitId} dictationEnabled={dictationEnabled} action={saveNoteAction.bind(null, id, visitId, n.id)} initial={values(cur)} canSign={canSign} />
                  ) : (
                    cur && <NoteContent v={cur} />
                  )}
                </div>
              );
            }
            const amendments = n.versions.filter((v) => v.kind === "amendment");
            return (
              <article key={n.id} className="space-y-3 rounded-lg border border-slate-200 p-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <Badge tone="green">Potpisano</Badge>
                  {n.signedAt && <span>{name(n.signedById)} · {formatDateTime(n.signedAt, tz)}</span>}
                  {amendments.length > 0 && <Badge tone="violet">{amendments.length} dopuna</Badge>}
                  {n.versions.some((v) => v.aiAssisted) && <Badge tone="teal">AI diktat · pregledao i potpisao doktor</Badge>}
                </div>
                {cur && <NoteContent v={cur} />}
                {n.versions.length > 1 && (
                  <details className="text-sm">
                    <summary className="cursor-pointer text-xs font-medium text-slate-600">Istorija verzija ({n.versions.length})</summary>
                    <ol className="mt-3 space-y-4 border-l-2 border-slate-200 pl-4">
                      {n.versions.map((v) => (
                        <li key={v.id}>
                          <p className="text-xs text-slate-500">
                            v{v.version} · {v.kind === "original" ? "originalno potpisano" : "dopuna"} · {name(v.authorId)} · {formatDateTime(v.createdAt, tz)}
                          </p>
                          {v.amendmentReason && <p className="text-xs text-violet-700">Razlog: {v.amendmentReason}</p>}
                          <div className="mt-1 opacity-80"><NoteContent v={v} /></div>
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
                {canSign && (
                  <details>
                    <summary className="cursor-pointer text-xs font-medium text-teal-700">Dopuni / ispravi belešku</summary>
                    <div className="mt-3"><AmendForm action={amendNoteAction.bind(null, id, visitId, n.id)} current={values(cur)} /></div>
                  </details>
                )}
              </article>
            );
          })}
          {open && canWrite && !hasDraft && visit.notes.length === 0 && (
            <NoteComposer key="new-0" visitId={visitId} dictationEnabled={dictationEnabled} action={saveNoteAction.bind(null, id, visitId, null)} canSign={canSign} />
          )}
          {open && canWrite && !hasDraft && visit.notes.length > 0 && (
            <details>
              <summary className="cursor-pointer text-sm font-medium text-teal-700">+ Dodaj još jednu belešku u ovu posetu</summary>
              <div className="mt-3"><NoteComposer key={`new-${visit.notes.length}`} visitId={visitId} dictationEnabled={dictationEnabled} action={saveNoteAction.bind(null, id, visitId, null)} canSign={canSign} /></div>
            </details>
          )}
          {visit.notes.length === 0 && !(open && canWrite) && <p className="text-sm text-slate-500">Nema beleške za ovu posetu.</p>}
        </CardBody>
      </Card>

      {/* Treatments */}
      <Card className="overflow-hidden">
        <CardHeader title="Urađene usluge" description={`Ukupno ${formatMoney(total)}`} />
        {visit.treatments.length === 0 ? (
          <EmptyState title="Nema evidentiranih usluga" />
        ) : (
          <ul className="divide-y divide-slate-100">
            {visit.treatments.map((tr) => (
              <li key={tr.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                <span className={tr.voidedAt ? "flex-1 text-slate-400 line-through" : "flex-1"}>
                  {tr.toothNumber && <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">{tr.toothNumber}{tr.surfaces.length ? ` ${formatSurfaces(tr.surfaces, tr.toothNumber)}` : ""}</span>}
                  {tr.description}
                  {tr.planItem && <span className="ml-2 text-xs text-slate-500">(plan: {t.planItemStatus[tr.planItem.status]})</span>}
                </span>
                {tr.voidedAt && <span className="text-xs text-red-700">stornirano: {tr.voidReason}</span>}
                <span className="w-28 text-right font-medium tabular-nums">{formatMoney(tr.price)}</span>
                {canWrite && !tr.voidedAt && <VoidButton action={voidTreatmentAction.bind(null, id, visitId, tr.id)} />}
              </li>
            ))}
          </ul>
        )}
        {open && canWrite && (
          <div className="border-t border-slate-100 bg-slate-50/50 px-5 py-4">
            <p className="mb-3 text-sm font-medium text-slate-700">Evidentiraj uslugu</p>
            <TreatmentForm
              action={recordTreatmentAction.bind(null, id, visitId)}
              procedures={procedures.map((p) => ({ id: p.id, name: p.name, defaultPrice: p.defaultPrice?.toFixed(2) ?? null, scope: p.scope }))}
              planItems={planItems.map((p) => ({
                id: p.id,
                label: `${p.toothNumber ? `${p.toothNumber} – ` : ""}${p.description} (${p.plan.title})`,
                toothNumber: p.toothNumber, surfaces: p.surfaces, description: p.description,
                price: p.price?.toFixed(2) ?? null, procedureId: p.procedureId,
              }))}
            />
          </div>
        )}
      </Card>

      {visit.odontogram.length > 0 && (
        <Card>
          <CardHeader title="Nalazi upisani u ovoj poseti" />
          <CardBody>
            <ul className="space-y-1 text-sm">
              {visit.odontogram.map((e) => (
                <li key={e.id}>Zub {e.toothNumber}: {findingLabel(e.finding)} {formatSurfaces(e.surfaces, e.toothNumber)}{e.note ? ` – ${e.note}` : ""}</li>
              ))}
            </ul>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
