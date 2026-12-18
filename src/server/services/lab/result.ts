import { readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "../../db/client";
import type { ProductEventName } from "../../analytics";
import { tenantDb } from "../../db/tenant-db";
import { assertPermission, type TenantContext } from "../../auth/context";
import { audit } from "../../audit";
import { conflict, validationError } from "../../errors";
import type { Mailer } from "../../email/mailer";
import type { FileStorage } from "../../storage/types";
import { findClinicLogoId, readClinicLogo } from "../site/site-photos";
import { getLabProtocol } from "./protocols";
import { buildResultDocument } from "@/lib/lab/result-document";
import { formatProtocolNumber } from "@/lib/lab/protocol-number";
import { renderResultPdf } from "./result-pdf";
import { LAB_RESULT_EMAILS_PER_DAY } from "../../plans";

const FONT_PATH = path.join(process.cwd(), "src/server/lab-fonts/Geist-Regular.ttf");

const DAY_MS = 24 * 60 * 60 * 1000;

export interface ResultPdf {
  filename: string;
  bytes: Uint8Array;
  patientEmail: string | null;
  protocolId: string;
}

/** Only a completed protocol (every analysis done) has a result to issue, as in Biohem. */
export async function getLabResultPdf(ctx: TenantContext, protocolId: string, storage: FileStorage): Promise<ResultPdf> {
  assertPermission(ctx, "lab.read");
  const protocol = await getLabProtocol(ctx, protocolId);
  if (protocol.status !== "completed") throw conflict("Nalaz se izdaje kada su sve analize u protokolu gotove.");
  const db = tenantDb(ctx.tenantId);
  const [tenant, settings, location, patient, antibiotics, logoId, font] = await Promise.all([
    db.tenant.findUniqueOrThrow({ where: { id: ctx.tenantId }, select: { name: true } }),
    db.tenantSettings.findUnique({ where: { tenantId: ctx.tenantId } }),
    db.location.findUniqueOrThrow({ where: { id: protocol.locationId }, select: { name: true, address: true, phone: true } }),
    db.patient.findUniqueOrThrow({ where: { id: protocol.patientId }, select: { nationalId: true } }),
    db.labAntibiotic.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { name: true, groupName: true } }),
    findClinicLogoId(ctx),
    readFile(FONT_PATH),
  ]);
  const logo = logoId ? await readClinicLogo(ctx, logoId, storage) : null;
  const groupNames = [...new Set(antibiotics.map((a) => a.groupName))];
  const doc = buildResultDocument({
    lab: {
      name: tenant.name, locationName: location.name,
      address: location.address ?? settings?.address ?? null, phone: location.phone ?? settings?.phone ?? null,
      email: settings?.email ?? null, taxId: settings?.taxId ?? null, footer: settings?.labResultFooter ?? null,
    },
    protocol: {
      number: protocol.number, year: protocol.year, createdAt: protocol.createdAt, completedAt: protocol.completedAt,
      diagnosis: protocol.diagnosis, referredBy: protocol.referredBy,
    },
    patient: { ...protocol.patient, nationalId: patient.nationalId },
    analyses: protocol.analyses.filter((a) => !a.cancelledAt).map((a) => ({
      name: a.testType.name, result: a.result, comment: a.comment,
      isolates: a.isolates.map((i) => ({ organismName: i.organismName, colonyCount: i.colonyCount, susceptibilities: i.susceptibilities })),
    })),
    antibioticGroups: groupNames.map((groupName) => ({ groupName, names: antibiotics.filter((a) => a.groupName === groupName).map((a) => a.name) })),
    timezone: ctx.timezone,
  });
  const bytes = await renderResultPdf(doc, { font, logoPng: logo?.mimeType === "image/png" ? logo.bytes : null });
  return { filename: `nalaz-${formatProtocolNumber(protocol.number)}-${protocol.year}.pdf`, bytes, patientEmail: protocol.patient.email, protocolId };
}

/**
 * Sends the result PDF to the patient's e-mail on a button press (never automatically). The audit log records
 * that it was sent, not the address.
 */
export async function emailLabResult(ctx: TenantContext, protocolId: string, deps: { mailer: Mailer; storage: FileStorage; now?: Date }) {
  assertPermission(ctx, "lab.write");
  if (!deps.mailer.isConfigured()) throw conflict("Slanje e-maila nije podešeno (RESEND_API_KEY).");
  const result = await getLabResultPdf(ctx, protocolId, deps.storage);
  if (!result.patientEmail) throw validationError({ email: "Pacijent nema e-mail adresu. Dodajte je u kartonu." });
  await reserveResultEmail(ctx, deps.now ?? new Date());
  const tenant = await tenantDb(ctx.tenantId).tenant.findUniqueOrThrow({ where: { id: ctx.tenantId }, select: { name: true } });
  await deps.mailer.send(result.patientEmail, {
    subject: `Rezultati analize – ${tenant.name}`,
    text: `Poštovani,\n\nu prilogu se nalaze Vaši rezultati analize.\n\nS poštovanjem,\n${tenant.name}`,
    html: `<p>Poštovani,</p><p>u prilogu se nalaze Vaši rezultati analize.</p><p>S poštovanjem,<br>${escapeHtml(tenant.name)}</p>`,
    attachments: [{ filename: result.filename, content: result.bytes }],
  });
  await audit(ctx, { action: "lab.result_emailed", entityType: "LabProtocol", entityId: protocolId });
}

/**
 * Counts this e-mail against the plan's daily limit before it is sent, under a per-laboratory lock, so parallel
 * requests cannot get past the limit. An e-mail that then fails still counts.
 */
async function reserveResultEmail(ctx: TenantContext, now: Date): Promise<void> {
  const max = LAB_RESULT_EMAILS_PER_DAY[ctx.plan];
  if (max === null) return;
  const event = "lab_result_email_requested" satisfies ProductEventName;
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`${ctx.tenantId}:${event}`}, 0))`;
    const sent = await tx.productEvent.count({ where: { tenantId: ctx.tenantId, event, createdAt: { gt: new Date(now.getTime() - DAY_MS) } } });
    if (sent >= max) throw conflict(`Na Free paketu možete poslati ${max} nalaza e-mailom u 24 sata. Nalaz i dalje možete preuzeti kao PDF, a Pro paket nema ovo ograničenje.`);
    await tx.productEvent.create({ data: { tenantId: ctx.tenantId, userId: ctx.userId, event, createdAt: now } });
  });
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
