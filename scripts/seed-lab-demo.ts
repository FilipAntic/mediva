/**
 * LOCAL demo of a laboratory: "Laboratorija Demo" with locations Preševo and Bujanovac, Biohem's catalogs,
 * fictional patients and protocols. Logins (password: LOCAL_DEMO_LAB_PASSWORD in .env.local, local only):
 *   lab-vlasnik@demo.medora.local, lab-tehnicar@demo.medora.local, lab-recepcija@demo.medora.local
 *
 *   pnpm exec dotenv -e .env -e .env.local -- tsx scripts/seed-lab-demo.ts
 *
 * Refuses to run against anything but a local database. Safe to run again (fills in only what is missing).
 */
import { createClient } from "@supabase/supabase-js";
import { prisma } from "../src/server/db/client";
import { tenantDb } from "../src/server/db/tenant-db";
import { createTenant } from "../src/server/services/tenants";
import { resolveTenantContext } from "../src/server/auth/tenant-context";
import type { TenantContext } from "../src/server/auth/context";
import { createPatient } from "../src/server/services/patients";
import { createLabProtocol, getLabProtocol } from "../src/server/services/lab/protocols";
import { markLabAnalysisDone, saveLabResult } from "../src/server/services/lab/results";

const TENANT_SLUG = "demo-laboratorija";
const LOCAL_DB_HOSTS = ["127.0.0.1", "localhost"];
const STAFF = [
  { email: "lab-vlasnik@demo.medora.local", fullName: "Vesna Demo", role: "owner" },
  { email: "lab-tehnicar@demo.medora.local", fullName: "Marija Demo", role: "lab_technician" },
  { email: "lab-recepcija@demo.medora.local", fullName: "Dragana Demo", role: "receptionist" },
] as const;
/** Fictional price for every analysis in the demo; real laboratories enter their own. */
const DEMO_PRICE_RSD = "1000.00";
const PATIENTS = [
  ["Ana", "Primer", "1994-03-14", "female"],
  ["Milica", "Test", "1985-05-22", "female"],
  ["Petar", "Uzorak", "1990-07-17", "male"],
  ["Jelena", "Demo", "1978-01-30", "female"],
] as const;

function assertLocalDatabase() {
  const host = new URL(process.env.DATABASE_URL ?? "postgres://unknown").hostname;
  if (!LOCAL_DB_HOSTS.includes(host)) throw new Error(`Refusing to seed demo data into a non-local database (host ${host}).`);
}

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function ensureAuthUser(email: string, fullName: string): Promise<string> {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return existing.id;
  const password = process.env.LOCAL_DEMO_LAB_PASSWORD;
  if (!password) throw new Error("Set LOCAL_DEMO_LAB_PASSWORD in .env.local first.");
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { fullName } });
  if (!error) return data.user.id;
  const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
  const found = list?.users.find((u) => u.email === email);
  if (!found) throw error;
  return found.id;
}

async function findOrCreateLab(owner: { userId: string; email: string; fullName: string }): Promise<string> {
  const existing = await prisma.tenant.findUnique({ where: { slug: TENANT_SLUG }, select: { id: true } });
  if (existing) return existing.id;
  const tenant = await createTenant({
    name: "Laboratorija Demo", slug: TENANT_SLUG, plan: "business", vertical: "laboratory",
    owner: { userId: owner.userId, email: owner.email, fullName: owner.fullName },
  });
  return tenant.id;
}

async function ensureLocationsAndStaff(tenantId: string, staff: { userId: string; email: string; fullName: string; role: string }[]) {
  const db = tenantDb(tenantId);
  const primary = await db.location.findFirstOrThrow({ where: { isPrimary: true } });
  await db.location.update({ where: { id: primary.id }, data: { name: "Preševo" } });
  if (!(await db.location.findFirst({ where: { name: "Bujanovac" } }))) {
    await db.location.create({ data: { tenantId, name: "Bujanovac", workingHours: primary.workingHours ?? {} } });
  }
  const roles = await db.role.findMany();
  for (const s of staff) {
    await prisma.user.upsert({ where: { id: s.userId }, create: { id: s.userId, email: s.email, fullName: s.fullName }, update: {} });
    if (await db.membership.findFirst({ where: { userId: s.userId } })) continue;
    const m = await db.membership.create({ data: { tenantId, userId: s.userId, status: "active" } });
    await db.membershipRole.create({ data: { tenantId, membershipId: m.id, roleId: roles.find((r) => r.key === s.role)!.id } });
  }
}

async function seedProtocols(ctx: TenantContext) {
  const db = tenantDb(ctx.tenantId);
  if ((await db.labProtocol.count()) > 0) return;
  await db.labTestType.updateMany({ where: { price: null }, data: { price: DEMO_PRICE_RSD } });
  const patients = [];
  for (const [firstName, lastName, dateOfBirth, sex] of PATIENTS) {
    patients.push(await createPatient(ctx, { firstName, lastName, dateOfBirth, sex }));
  }
  const codes = await db.labTestType.findMany({ select: { id: true, code: true } });
  const id = (code: string) => codes.find((c) => c.code === code)!.id;

  const urine = await createLabProtocol(ctx, { patientId: patients[0].id, testTypeIds: [id("URINOKULTURA"), id("GENITALNI_SEKRETI:VAG_CERV_BRIS:BAK_MIK")], isPregnant: "on", diagnosis: "N39.0" });
  const mixed = await createLabProtocol(ctx, { patientId: patients[1].id, testTypeIds: [id("URINOKULTURA"), id("STOLICA:KORP_KULTURA")], referredBy: "Dom zdravlja (primer)" });
  await createLabProtocol(ctx, { patientId: patients[2].id, testTypeIds: [id("RESPIRATORNI_BRIS:GRLO:BAK_MIK"), id("RESPIRATORNI_BRIS:NOS:BAK")] });
  await createLabProtocol(ctx, { patientId: patients[3].id, testTypeIds: [id("URINOKULTURA")] });

  const [mixedUrine, mixedStool] = (await getLabProtocol(ctx, mixed.id)).analyses;
  await saveLabResult(ctx, mixedUrine.id, {
    result: "positive", comment: "Bakterija izolovana u broju >10^5 CFU/ml.",
    isolates: [{ organismName: "Escherichia coli", colonyCount: ">10^5 CFU/ml", susceptibilities: [
      { antibioticName: "Ampicilin", value: "R" }, { antibioticName: "Amoksicilin sa klavulonskom kiselinom", value: "S" },
      { antibioticName: "Ceftriakson", value: "S" }, { antibioticName: "Ciprofloksacin", value: "I" },
      { antibioticName: "Nitrofurantoin", value: "S" }, { antibioticName: "Fosfomicin", value: "S" }, { antibioticName: "Kotrimoksazol", value: "R" },
    ] }],
  });
  await saveLabResult(ctx, mixedStool.id, { result: "negative", comment: "Patogene bakterije nisu izolovane." });
  await markLabAnalysisDone(ctx, mixedUrine.id);
  await markLabAnalysisDone(ctx, mixedStool.id);
  const [firstUrine] = (await getLabProtocol(ctx, urine.id)).analyses;
  await saveLabResult(ctx, firstUrine.id, { result: "negative", comment: "Sterilan." });
}

async function main() {
  assertLocalDatabase();
  const staff = await Promise.all(STAFF.map(async (s) => ({ ...s, userId: await ensureAuthUser(s.email, s.fullName) })));
  const tenantId = await findOrCreateLab(staff[0]);
  await ensureLocationsAndStaff(tenantId, staff.slice(1));
  await prisma.tenantSettings.updateMany({
    where: { tenantId, labResultFooter: null },
    data: { labResultFooter: "Rezultat verifikovao: [ime biologa]\nVaži bez pečata i potpisa", address: "[adresa]", phone: "[telefon]" },
  });
  const resolved = await resolveTenantContext(staff[0].userId, tenantId);
  if (resolved.kind !== "ok") throw new Error("Owner has no access to the demo laboratory.");
  await seedProtocols(resolved.ctx);
  console.log(`Demo laboratory ready. Log in as ${STAFF.map((s) => s.email).join(", ")} (password: LOCAL_DEMO_LAB_PASSWORD in .env.local).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
