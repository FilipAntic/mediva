import type { TenantDb, TenantTx } from "../../db/tenant-db";
import { notFound } from "../../errors";

/** Ensure the patient exists in the current tenant (tenant-scoped client). */
export async function requirePatient(db: TenantDb | TenantTx, patientId: string) {
  const p = await db.patient.findUnique({ where: { id: patientId }, select: { id: true, archivedAt: true } });
  if (!p) throw notFound("Pacijent nije pronađen.");
  return p;
}
