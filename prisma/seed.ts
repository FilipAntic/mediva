/**
 * Development seed — SYNTHETIC DATA ONLY. Never run against production.
 * Creates a demo clinic, staff logins (Supabase Auth), patients and appointments.
 *
 *   pnpm db:seed
 */
import { createClient } from "@supabase/supabase-js";
import { prisma } from "../src/server/db/client";
import { createTenant } from "../src/server/services/tenants";
import { resolveTenantContext } from "../src/server/auth/tenant-context";
import { createPatient } from "../src/server/services/patients";
import { createAppointment } from "../src/server/services/scheduling/appointments";
import { tenantDb } from "../src/server/db/tenant-db";
import { addDays, todayIn, isoWeekday } from "../src/lib/dates";
import { foldForSearch } from "../src/lib/text";

const PASSWORD = process.env.SEED_DEFAULT_PASSWORD ?? "Medora2026!";
const SLUG = "demo-osmeh";

if (process.env.NODE_ENV === "production" || /supabase\.co/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")) {
  if (process.env.ALLOW_DEMO_SEED !== "1") {
    console.error("Refusing to seed a cloud/production project. Set ALLOW_DEMO_SEED=1 to seed a cloud *test* project.");
    process.exit(1);
  }
}

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
  auth: { autoRefreshToken: false, persistSession: false },
});

async function ensureAuthUser(email: string, fullName: string) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return existing.id;
  const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { fullName } });
  if (error) {
    // Auth user may exist from a previous partial seed.
    const { data: list } = await admin.auth.admin.listUsers({ perPage: 1000 });
    const found = list?.users.find((u) => u.email === email);
    if (!found) throw error;
    return found.id;
  }
  return data.user.id;
}

const STAFF = [
  { email: "vlasnik@demo.medora.local", fullName: "Jelena Marković", title: "dr stom.", role: "owner", provider: true },
  { email: "doktor@demo.medora.local", fullName: "Nikola Petrović", title: "dr stom.", role: "dentist", provider: true },
  { email: "sestra@demo.medora.local", fullName: "Milica Jovanović", title: null, role: "assistant", provider: false },
  { email: "recepcija@demo.medora.local", fullName: "Ana Ilić", title: null, role: "receptionist", provider: false },
  { email: "knjigovodja@demo.medora.local", fullName: "Dragan Stojanović", title: null, role: "accountant", provider: false },
] as const;

const PATIENTS = [
  ["Marko", "Nikolić", "1985-03-12", "male", "064 111 2233"],
  ["Ivana", "Đorđević", "1992-07-25", "female", "065 222 3344"],
  ["Stefan", "Pavlović", "1978-11-02", "male", "063 333 4455"],
  ["Teodora", "Šćepanović", "2001-01-19", "female", "062 444 5566"],
  ["Luka", "Milošević", "2015-05-30", "male", "064 555 6677"],
  ["Jovana", "Čolić", "1969-09-14", "female", "066 666 7788"],
  ["Miloš", "Živković", "1990-12-08", "male", "060 777 8899"],
  ["Katarina", "Lazić", "1983-04-21", "female", "061 888 9900"],
  ["Petar", "Ristić", "1957-06-03", "male", "064 999 0011"],
  ["Sara", "Kovačević", "1998-02-27", "female", "065 101 2020"],
  ["Uroš", "Popović", "2009-10-10", "male", "063 202 3030"],
  ["Mila", "Tomić", "1975-08-16", "female", "062 303 4040"],
] as const;

/** Synthetic demo prices (RSD) — NOT a real price list. */
const DEMO_PRICES: Record<string, string> = {
  "Stomatološki pregled": "2000", "Kontrolni pregled": "1000", "Retroalveolarni snimak": "1200", "Ortopan snimak": "3000",
  "Lokalna anestezija": "800", "Kompozitni ispun – jedna površina": "4000", "Kompozitni ispun – dve površine": "5000",
  "Kompozitni ispun – tri i više površina": "6000", "Privremeni ispun": "1500", "Zalivanje fisura": "2000",
  "Lečenje kanala korena – jednokanalni zub": "8000", "Lečenje kanala korena – višekanalni zub": "14000",
  "Vađenje zuba": "3000", "Hirurško vađenje zuba": "8000", "Uklanjanje zubnog kamenca": "3500",
  "Metalokeramička krunica": "15000", "Cirkonijum krunica": "30000", "Ugradnja implantata": "80000", "Izbeljivanje zuba": "20000",
};

/** Phase 2 demo data (idempotent): price list, chart findings, a plan, a signed visit and a payment. */
async function seedDentalDemo(tenantId: string) {
  const db = tenantDb(tenantId);
  if ((await db.procedure.count()) === 0) {
    const { DEFAULT_PROCEDURES } = await import("../src/lib/dental");
    await db.procedure.createMany({ data: DEFAULT_PROCEDURES.map((p) => ({ ...p, tenantId })) });
  }
  for (const [name, price] of Object.entries(DEMO_PRICES)) {
    await db.procedure.updateMany({ where: { name, defaultPrice: null }, data: { defaultPrice: price } });
  }
  if ((await db.treatmentPlan.count()) > 0) return;

  const owner = await db.membership.findFirstOrThrow({ where: { roles: { some: { role: { key: "owner" } } } } });
  const r = await resolveTenantContext(owner.userId, tenantId);
  if (r.kind !== "ok") throw new Error("owner context failed");
  const ctx = r.ctx;
  const { addOdontogramEntry } = await import("../src/server/services/clinical/chart");
  const { createPlan, addPlanItem } = await import("../src/server/services/clinical/plans");
  const { startVisit, saveNoteDraft, signNote, recordTreatment, closeVisit } = await import("../src/server/services/clinical/visits");
  const { recordPayment } = await import("../src/server/services/finance");
  const proc = async (name: string) => (await db.procedure.findFirstOrThrow({ where: { name } })).id;

  const marko = await db.patient.findFirstOrThrow({ where: { firstName: "Marko", lastName: "Nikolić" } });
  for (const e of [
    { toothNumber: "16", finding: "filling", surfaces: ["O", "D"] },
    { toothNumber: "18", finding: "missing" },
    { toothNumber: "26", finding: "crown" },
    { toothNumber: "26", finding: "root_canal" },
    { toothNumber: "36", finding: "caries", surfaces: ["O", "M"], note: "Duboki karijes (primer)" },
    { toothNumber: "46", finding: "caries", surfaces: ["O"] },
    { toothNumber: "38", finding: "impacted" },
  ]) await addOdontogramEntry(ctx, marko.id, e);

  const plan = await createPlan(ctx, marko.id, {
    title: "Sanacija donje vilice",
    patientNote: "Potrebno je popraviti dva zuba sa karijesom i ukloniti kamenac. Redosled možemo prilagoditi vašim obavezama.",
  });
  await addPlanItem(ctx, plan.id, { toothNumber: "36", surfaces: ["M", "O"], procedureId: await proc("Kompozitni ispun – dve površine"), description: "Kompozitni ispun MO", priority: "high" });
  await addPlanItem(ctx, plan.id, { toothNumber: "46", surfaces: ["O"], procedureId: await proc("Kompozitni ispun – jedna površina"), description: "Kompozitni ispun O" });
  const kamenac = await addPlanItem(ctx, plan.id, { procedureId: await proc("Uklanjanje zubnog kamenca"), description: "Uklanjanje zubnog kamenca", priority: "low" });
  await addPlanItem(ctx, plan.id, { toothNumber: "38", procedureId: await proc("Hirurško vađenje zuba"), description: "Hirurško vađenje umnjaka", priority: "low", notes: "Konsultacija sa hirurgom (primer)" });

  const visit = await startVisit(ctx, marko.id, {});
  const note = await saveNoteDraft(ctx, visit.id, null, {
    chiefComplaint: "Redovan pregled (sintetički primer)",
    findings: "Karijes 36 MO i 46 O. Naslage kamenca u donjem frontu.",
    diagnosisCode: "K02.1", diagnosisText: "Karijes dentina",
    treatmentText: "Pregled, uklanjanje kamenca.",
    recommendations: "Sanacija 36 i 46 u narednim posetama.",
  });
  await signNote(ctx, note.id);
  await recordTreatment(ctx, visit.id, { procedureId: await proc("Stomatološki pregled"), description: "Stomatološki pregled", price: "2000" });
  await recordTreatment(ctx, visit.id, { planItemId: kamenac.id, completePlanItem: "on", procedureId: await proc("Uklanjanje zubnog kamenca"), description: "Uklanjanje zubnog kamenca", price: "3500" });
  await closeVisit(ctx, visit.id);
  await recordPayment(ctx, marko.id, { amount: "4000", method: "cash", paidAt: todayIn(ctx.timezone) });
  console.log("Phase 2 demo data added for Marko Nikolić (chart, plan, visit, payment).");
}

/** Phase 4 demo (idempotent): four synthetic patients with typical follow-up situations, then one engine run. */
async function seedFollowUpDemo(tenantId: string) {
  const db = tenantDb(tenantId);
  if (await db.patient.findFirst({ where: { firstName: "Dragana", lastName: "Ilić" } })) return;
  const owner = await db.membership.findFirstOrThrow({ where: { roles: { some: { role: { key: "owner" } } } } });
  const r = await resolveTenantContext(owner.userId, tenantId);
  if (r.kind !== "ok") throw new Error("owner context failed");
  const ctx = r.ctx;
  const tz = ctx.timezone;
  const provider = await db.provider.findFirstOrThrow({ orderBy: { createdAt: "asc" } });
  const location = await db.location.findFirstOrThrow({ where: { isPrimary: true } });
  const { zonedToUtc } = await import("../src/lib/dates");
  const { startVisit, recordTreatment, closeVisit } = await import("../src/server/services/clinical/visits");
  const { generateFollowUps } = await import("../src/server/services/followup/engine");
  const mk = (firstName: string, lastName: string, phone: string, sms = true) =>
    createPatient(ctx, { firstName, lastName, phone, city: "Novi Sad", consentRemindersSms: sms ? "on" : undefined });
  const past = async (patientId: string, daysAgo: number, status: "no_show" | "cancelled" | "completed") => {
    const startsAt = zonedToUtc(addDays(todayIn(tz), -daysAgo), "10:00", tz);
    await db.appointment.create({ data: { tenantId, patientId, providerId: provider.id, locationId: location.id, startsAt, endsAt: new Date(+startsAt + 30 * 60_000), status, statusChangedAt: startsAt } });
  };
  const DAY = 86_400_000;

  const a = await mk("Dragana", "Ilić", "064 321 1111");
  await past(a.id, 2, "no_show");
  const b = await mk("Nemanja", "Kostić", "065 321 2222", false);
  await past(b.id, 4, "cancelled");
  const c = await mk("Vesna", "Marić", "063 321 3333");
  await past(c.id, 240, "completed");
  const d = await mk("Bojan", "Savić", "062 321 4444");
  const visitAt = new Date(Date.now() - 20 * DAY);
  const v = await startVisit(ctx, d.id, { providerId: provider.id }, visitAt);
  await recordTreatment(ctx, v.id, { description: "Uklanjanje zubnog kamenca", price: "3500" }, visitAt);
  await closeVisit(ctx, v.id, visitAt);
  const res = await generateFollowUps(tenantId);
  console.log(`Phase 4 demo: follow-up tasks created ${res.created}.`);
}

async function main() {
  const existing = await prisma.tenant.findUnique({ where: { slug: SLUG } });
  if (existing) {
    await seedDentalDemo(existing.id);
    await seedFollowUpDemo(existing.id);
    console.log("Demo clinic already exists — ensured Phase 2 demo data. (Full reset: pnpm supabase db reset && pnpm db:deploy && pnpm db:seed)");
    return;
  }
  const ownerSpec = STAFF[0];
  const ownerId = await ensureAuthUser(ownerSpec.email, ownerSpec.fullName);
  const tenant = await createTenant({
    name: "Stomatološka ordinacija Osmeh (DEMO)",
    slug: SLUG,
    plan: "business", // the demo shows every module
    owner: { userId: ownerId, email: ownerSpec.email, fullName: ownerSpec.fullName, title: ownerSpec.title, isProvider: true },
  });
  const db = tenantDb(tenant.id);
  await db.tenantSettings.update({
    where: { tenantId: tenant.id },
    data: { address: "Bulevar oslobođenja 1, Novi Sad", phone: "021 000 000", email: "kontakt@demo.medora.local" },
  });
  const primary = await db.location.findFirstOrThrow({ where: { isPrimary: true } });
  await db.location.update({ where: { id: primary.id }, data: { address: "Bulevar oslobođenja 1, Novi Sad", phone: "021 000 000" } });
  await db.resource.create({ data: { tenantId: tenant.id, locationId: primary.id, name: "Stolica 2", kind: "chair" } });
  const roles = await db.role.findMany();

  for (const s of STAFF.slice(1)) {
    const userId = await ensureAuthUser(s.email, s.fullName);
    await prisma.user.upsert({ where: { id: userId }, create: { id: userId, email: s.email, fullName: s.fullName }, update: {} });
    const m = await db.membership.create({ data: { tenantId: tenant.id, userId, status: "active", title: s.title } });
    await db.membershipRole.create({ data: { tenantId: tenant.id, membershipId: m.id, roleId: roles.find((r) => r.key === s.role)!.id } });
    if (s.provider) {
      await db.provider.create({ data: { tenantId: tenant.id, membershipId: m.id, displayName: `${s.title} ${s.fullName}`, color: "#7c3aed" } });
    }
  }

  const r = await resolveTenantContext(ownerId, tenant.id);
  if (r.kind !== "ok") throw new Error("owner context failed");
  const ctx = r.ctx;

  const patients = [];
  for (const [i, [firstName, lastName, dob, sex, phone]] of PATIENTS.entries()) {
    const p = await createPatient(ctx, {
      firstName, lastName, dateOfBirth: dob, sex, phone,
      email: `${foldForSearch(firstName)}.${i}@primer.test`,
      city: i % 3 === 0 ? "Beograd" : "Novi Sad",
      consentRemindersSms: i % 2 === 0 ? "on" : undefined,
    });
    patients.push(p);
  }
  // Synthetic medical history examples
  const { updateMedicalProfile } = await import("../src/server/services/patients");
  await updateMedicalProfile(ctx, patients[0].id, { allergies: "Penicilin", medications: null, chronicConditions: null, medicalNotes: null });
  await updateMedicalProfile(ctx, patients[8].id, { allergies: null, medications: "Antikoagulantna terapija (primer)", chronicConditions: "Hipertenzija (primer)", medicalNotes: null });

  const providers = await db.provider.findMany({ orderBy: { createdAt: "asc" } });
  const types = await db.appointmentType.findMany();
  const chairs = await db.resource.findMany({ orderBy: { name: "asc" } });
  const type = (name: string) => types.find((t) => t.name === name)!;

  // Appointments: today + next working days, two doctors on two chairs.
  const tz = ctx.timezone;
  let day = todayIn(tz);
  const plan = [
    ["09:00", "Pregled", 0], ["09:30", "Popravka zuba", 0], ["10:30", "Lečenje kanala", 1],
    ["11:00", "Kontrola", 0], ["12:00", "Uklanjanje kamenca", 1], ["13:30", "Vađenje zuba", 0],
  ] as const;
  let pi = 0;
  for (let d = 0; d < 6; d++) {
    while (isoWeekday(day) === 7) day = addDays(day, 1);
    for (const [time, typeName, docIdx] of plan.slice(0, d === 0 ? 6 : 4)) {
      const t = type(typeName);
      await createAppointment(ctx, {
        patientId: patients[pi++ % patients.length].id,
        providerId: providers[docIdx].id,
        resourceId: chairs[docIdx].id,
        appointmentTypeId: t.id,
        date: day,
        startTime: time,
        durationMin: t.defaultDurationMin,
      });
    }
    day = addDays(day, 1);
  }

  await seedDentalDemo(tenant.id);
  await seedFollowUpDemo(tenant.id);
  console.log("\nDemo clinic seeded (synthetic data). Logins — password for all:", PASSWORD);
  for (const s of STAFF) console.log(`  ${s.role.padEnd(13)} ${s.email}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
