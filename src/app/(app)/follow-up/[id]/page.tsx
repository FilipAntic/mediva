import type { Metadata } from "next";
import Link from "next/link";
import { CalendarPlus, Phone } from "lucide-react";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { getTask, OPEN } from "@/server/services/followup/tasks";
import { loadOrNotFound, uuidParam } from "@/server/page-helpers";
import { tenantDb } from "@/server/db/tenant-db";
import { prisma } from "@/server/db/client";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DefinitionList, NoPermission, PageHeader } from "@/components/ui/page";
import { Badge } from "@/components/ui/badge";
import { LinkButton } from "@/components/ui/button";
import { t } from "@/i18n";
import { formatDate, formatDateTime } from "@/lib/dates";
import { buildMessageDraft, requiredConsent } from "@/lib/followup-messages";
import { AssignForm, CloseForms, ContactForm, MessageDraft, ReopenButton } from "../widgets";
import { assignAction, closeAction, contactAction, reopenAction } from "../actions";

export const metadata: Metadata = { title: "Zadatak praćenja" };

export default async function FollowUpTaskPage({ params }: PageProps<"/follow-up/[id]">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "followup.read")) return <NoPermission />;
  const id = uuidParam((await params).id);
  const { task, appointment, consents, contactorNames } = await loadOrNotFound(getTask(ctx, id));
  const tz = ctx.timezone;
  const isOpen = OPEN.includes(task.status);
  const canManage = can(ctx, "followup.manage");

  const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: ctx.tenantId }, include: { settings: { select: { phone: true } } } });
  const staff = canManage
    ? (await tenantDb(ctx.tenantId).membership.findMany({ where: { status: "active" }, include: { user: { select: { fullName: true } } } }))
        .map((m) => ({ id: m.id, name: m.user.fullName })).sort((a, b) => a.name.localeCompare(b.name, "sr"))
    : [];

  const amountMatch = task.kind === "unpaid_balance" ? task.reason.match(/[\d.]+,\d{2}\s*RSD/) : null;
  const draft = buildMessageDraft(task.kind, {
    firstName: task.patient.firstName,
    clinicName: tenant.name,
    clinicPhone: tenant.settings?.phone ?? null,
    date: task.kind === "follow_up_due" ? formatDate(task.dueDate, "UTC") : appointment ? formatDateTime(appointment.startsAt, tz) : null,
    amount: amountMatch?.[0] ?? null,
  });
  const consentWarnings: string[] = [];
  if (requiredConsent(task.kind) === "marketing") {
    if (!consents.marketing) consentWarnings.push("Pacijent nije dao saglasnost za obaveštenja o preventivnim pregledima — kontaktirajte ga telefonom ili prvo evidentirajte saglasnost.");
  } else if (!consents.reminders_sms && !consents.reminders_email) {
    consentWarnings.push("Pacijent nije dao saglasnost za podsetnike porukom (SMS/e-mail). Telefonski poziv je u redu.");
  }

  return (
    <div className="max-w-5xl space-y-6">
      <PageHeader
        back={<Link href="/follow-up" className="text-sm text-slate-500 hover:text-slate-800">← Praćenje pacijenata</Link>}
        title={<span className="flex flex-wrap items-center gap-3">{task.patient.firstName} {task.patient.lastName}<Badge>{t.followUpStatus[task.status]}</Badge></span>}
        description={`${t.followUpKind[task.kind]} · rok ${formatDate(task.dueDate, "UTC")}`}
        actions={
          <>
            {task.patient.phone && <LinkButton href={`tel:${task.patient.phone}`} variant="secondary"><Phone aria-hidden />{task.patient.phone}</LinkButton>}
            {can(ctx, "appointments.write") && <LinkButton href={`/appointments/new?patientId=${task.patient.id}`}><CalendarPlus aria-hidden />Zakaži termin</LinkButton>}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <div className="space-y-6 lg:col-span-3">
          <Card>
            <CardHeader title="Zadatak" />
            <CardBody className="space-y-4">
              <p className="text-sm text-slate-800">{task.reason}</p>
              <DefinitionList
                items={[
                  { label: "Pacijent", value: can(ctx, "patients.read") ? <Link href={`/patients/${task.patient.id}`} className="text-teal-700 hover:underline">{task.patient.lastName} {task.patient.firstName} (br. {task.patient.patientNumber})</Link> : `${task.patient.lastName} ${task.patient.firstName}` },
                  { label: "E-mail", value: task.patient.email },
                  { label: "Prioritet", value: { high: "Visok", normal: "Normalan", low: "Nizak" }[task.priority] },
                  { label: "Nastao", value: `${formatDateTime(task.createdAt, tz)}${task.createdById ? "" : " (automatski)"}` },
                  ...(appointment ? [{ label: "Termin", value: <Link href={`/appointments/${appointment.id}`} className="text-teal-700 hover:underline">{formatDateTime(appointment.startsAt, tz)}</Link> }] : []),
                  ...(task.resolvedAt ? [{ label: "Zatvoren", value: `${formatDateTime(task.resolvedAt, tz)}${task.autoResolved ? " (automatski)" : ""}` }] : []),
                  ...(task.resolutionNote ? [{ label: "Napomena", value: task.resolutionNote }] : []),
                ]}
              />
              <p className="text-xs text-slate-500">
                Saglasnosti: SMS {consents.reminders_sms ? "✓" : "✗"} · e-mail {consents.reminders_email ? "✓" : "✗"} · preventivni pregledi {consents.marketing ? "✓" : "✗"}
              </p>
            </CardBody>
          </Card>

          {isOpen && canManage && (
            <Card>
              <CardHeader title="Nacrt poruke" description="Bez medicinskih detalja. Proverite tekst pre slanja." />
              <CardBody><MessageDraft text={draft} warnings={consentWarnings} /></CardBody>
            </Card>
          )}

          <Card>
            <CardHeader title="Istorija kontakata" />
            <CardBody>
              {task.contacts.length === 0 ? (
                <p className="text-sm text-slate-500">Još nema evidentiranih kontakata.</p>
              ) : (
                <ol className="space-y-3">
                  {task.contacts.map((c) => (
                    <li key={c.id} className="text-sm">
                      <p className="font-medium text-slate-800">{t.contactChannel[c.channel]} · {t.contactOutcome[c.outcome]}</p>
                      {c.note && <p className="text-slate-600">{c.note}</p>}
                      <p className="text-xs text-slate-500">{formatDateTime(c.contactedAt, tz)} · {contactorNames[c.contactedById] ?? "—"}</p>
                    </li>
                  ))}
                </ol>
              )}
            </CardBody>
          </Card>
        </div>

        {canManage && (
          <div className="space-y-6 lg:col-span-2">
            {isOpen ? (
              <>
                <Card>
                  <CardHeader title="Evidentiraj kontakt" />
                  <CardBody><ContactForm action={contactAction.bind(null, id)} /></CardBody>
                </Card>
                <Card>
                  <CardHeader title="Dodela" />
                  <CardBody><AssignForm action={assignAction.bind(null, id)} staff={staff} current={task.assignedToMembershipId} /></CardBody>
                </Card>
                <Card>
                  <CardHeader title="Zatvaranje" />
                  <CardBody><CloseForms action={closeAction.bind(null, id)} /></CardBody>
                </Card>
              </>
            ) : (
              <Card>
                <CardHeader title="Zadatak je zatvoren" />
                <CardBody><ReopenButton action={reopenAction.bind(null, id)} /></CardBody>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
