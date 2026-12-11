import type { Metadata } from "next";
import { requireTenantContext } from "@/server/auth/session";
import { can } from "@/server/auth/context";
import { listAuditLog } from "@/server/services/audit-log";
import { sp } from "@/server/page-helpers";
import { Card, CardHeader } from "@/components/ui/card";
import { NoPermission } from "@/components/ui/page";
import { LinkButton } from "@/components/ui/button";
import { formatDateTime } from "@/lib/dates";

export const metadata: Metadata = { title: "Dnevnik aktivnosti" };

const ACTION_LABELS: Record<string, string> = {
  "auth.login": "Prijava",
  "auth.logout": "Odjava",
  "auth.password_set": "Postavljena lozinka",
  "tenant.created": "Ordinacija kreirana",
  "tenant.settings_updated": "Izmenjena podešavanja",
  "staff.invited": "Pozvan zaposleni",
  "staff.updated": "Izmenjen zaposleni",
  "staff.status_changed": "Promenjen status zaposlenog",
  "role.created": "Kreirana uloga",
  "role.updated": "Izmenjena uloga",
  "role.deleted": "Obrisana uloga",
  "patient.created": "Unet pacijent",
  "patient.updated": "Izmenjen pacijent",
  "patient.viewed": "Pregled kartona",
  "patient.medical_viewed": "Pregled kartona sa anamnezom",
  "patient.medical_updated": "Izmenjena anamneza",
  "patient.archived": "Arhiviran pacijent",
  "patient.restored": "Vraćen pacijent",
  "patient.consent_recorded": "Evidentirana saglasnost",
  "appointment.created": "Zakazan termin",
  "appointment.updated": "Izmenjen termin",
  "appointment.status_changed": "Promenjen status termina",
  "schedule.provider_saved": "Izmenjen doktor u kalendaru",
  "schedule.resource_saved": "Izmenjena stolica/prostorija",
  "schedule.type_saved": "Izmenjena vrsta termina",
  "clinical.chart_entry_added": "Upisan nalaz u zubni status",
  "clinical.chart_entry_status": "Zatvoren/ispravljen nalaz",
  "plan.created": "Napravljen plan terapije",
  "plan.updated": "Izmenjen plan terapije",
  "plan.status_changed": "Promenjen status plana",
  "plan.item_added": "Dodata stavka plana",
  "plan.item_updated": "Izmenjena stavka plana",
  "plan.item_status_changed": "Promenjen status stavke plana",
  "visit.started": "Otvorena poseta",
  "visit.closed": "Zatvorena poseta",
  "note.draft_saved": "Sačuvan nacrt beleške",
  "note.signed": "Potpisana beleška",
  "note.amended": "Dopuna potpisane beleške",
  "treatment.recorded": "Evidentirana usluga",
  "treatment.voided": "Stornirana usluga",
  "document.upload_started": "Započeto otpremanje dokumenta",
  "document.uploaded": "Otpremljen dokument",
  "document.rejected": "Odbijen dokument",
  "document.accessed": "Otvoren dokument",
  "document.archived": "Arhiviran dokument",
  "payment.recorded": "Evidentirana uplata",
  "payment.voided": "Stornirana uplata",
  "catalog.procedure_saved": "Izmenjen cenovnik",
  "lab.protocol_created": "Kreiran protokol",
  "lab.protocol_cancelled": "Storniran protokol",
  "lab.protocol_updated": "Izmenjeni podaci protokola",
  "lab.analysis_added": "Dodata analiza u protokol",
  "lab.analysis_cancelled": "Uklonjena analiza iz protokola",
  "lab.result_saved": "Unet rezultat analize",
  "lab.analysis_done": "Analiza završena",
  "lab.analysis_reopened": "Analiza vraćena u rad",
  "lab.catalog_changed": "Izmenjen laboratorijski šifarnik",
  "lab.result_emailed": "Nalaz poslat pacijentu e-mailom",
  "lab.settings_saved": "Izmenjen tekst na nalazu",
  "lab.biohem_imported": "Uvezeni podaci iz starog programa",
  "platform.support_started": "Podrška Medive ušla u ordinaciju",
  "platform.support_ended": "Podrška Medive izašla iz ordinacije",
};

function describe(metadata: unknown): string {
  if (!metadata || typeof metadata !== "object") return "";
  const m = metadata as Record<string, unknown>;
  const parts: string[] = [];
  if (Array.isArray(m.fields) && m.fields.length) parts.push(`polja: ${m.fields.join(", ")}`);
  if (m.from && m.to) parts.push(`${m.from} → ${m.to}`);
  if (m.status) parts.push(String(m.status));
  return parts.join(" · ");
}

export default async function AuditPage({ searchParams }: PageProps<"/settings/audit">) {
  const ctx = await requireTenantContext();
  if (!can(ctx, "audit.read")) return <NoPermission />;
  const page = Number(sp((await searchParams).page) ?? 1) || 1;
  const log = await listAuditLog(ctx, { page });
  return (
    <Card className="overflow-hidden">
      <CardHeader title="Dnevnik aktivnosti" description="Nepromenljiv zapis osetljivih radnji. Ne sadrži medicinske podatke — samo ko je, kada i šta uradio." />
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
            <tr>
              <th scope="col" className="px-4 py-3">Vreme</th>
              <th scope="col" className="px-4 py-3">Korisnik</th>
              <th scope="col" className="px-4 py-3">Radnja</th>
              <th scope="col" className="px-4 py-3">Detalji</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {log.items.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap px-4 py-2.5 tabular-nums text-slate-600">{formatDateTime(r.createdAt, ctx.timezone)}</td>
                <td className="px-4 py-2.5 text-slate-800">{r.actorName}</td>
                <td className="px-4 py-2.5 text-slate-800">{ACTION_LABELS[r.action] ?? r.action}</td>
                <td className="px-4 py-2.5 text-xs text-slate-500">{describe(r.metadata)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {log.pageCount > 1 && (
        <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-sm">
          <span className="text-slate-500">Strana {log.page} od {log.pageCount}</span>
          <div className="flex gap-2">
            {log.page > 1 && <LinkButton href={`/settings/audit?page=${log.page - 1}`} variant="secondary" size="sm">Prethodna</LinkButton>}
            {log.page < log.pageCount && <LinkButton href={`/settings/audit?page=${log.page + 1}`} variant="secondary" size="sm">Sledeća</LinkButton>}
          </div>
        </div>
      )}
    </Card>
  );
}
