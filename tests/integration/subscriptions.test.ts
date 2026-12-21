import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { createPatient, getPatient, setPatientArchived, updatePatient } from "@/server/services/patients";
import { createAppointment } from "@/server/services/scheduling/appointments";
import { startVisit } from "@/server/services/clinical/visits";
import { recordPayment } from "@/server/services/finance";
import { saveLocation } from "@/server/services/locations";
import { saveProvider } from "@/server/services/settings";
import { inviteStaff } from "@/server/services/staff";
import { transcribeDictation } from "@/server/services/clinical/dictation";
import { getUsage } from "@/server/services/usage";
import { getPlanOverview, requestUpgrade } from "@/server/services/subscription";
import { registerClinic, saveOnboardingSetup, SIGNUP_LIMITS, startSignup } from "@/server/services/signup";
import { listUpgradeRequests, platformContextFor, setTenantPlan } from "@/server/services/platform";
import { PLANS, effectivePlan, entitlementsFor } from "@/server/plans";
import { fakeStt } from "@/server/ai/fake-providers";
import type { IdentityAdmin } from "@/server/services/staff";
import type { TenantContext } from "@/server/auth/context";
import { createFreeClinic, createTestClinic, createUser, ctxFor, expectAppError, patientInput } from "../helpers";

const idp = (): IdentityAdmin & { calls: { email: string; data?: Record<string, string> }[] } => {
  const calls: { email: string; data?: Record<string, string> }[] = [];
  return { calls, async inviteUser(email, _r, data) { calls.push({ email, data }); return { userId: randomUUID() }; } };
};

async function setLimits(tenantId: string, limits: Record<string, number | null>) {
  await prisma.subscription.update({ where: { tenantId }, data: { overrides: { limits } } });
}

let P: Awaited<ReturnType<typeof platformContextFor>>;
beforeAll(async () => {
  const u = await createUser("Platform Admin");
  await prisma.user.update({ where: { id: u.id }, data: { isPlatformAdmin: true } });
  P = await platformContextFor(u.id);
});

describe("plan catalog", () => {
  it("Free: 100 patients, 2 users, 1 location, no AI; dental chart and plans included", () => {
    expect(PLANS.free.limits).toMatchObject({ patients: 100, users: 2, locations: 1, aiMinutesPerMonth: 0 });
    expect(PLANS.free.modules).toContain("clinical");
    expect(PLANS.free.modules).not.toContain("finance");
    expect(PLANS.pro.priceMonthlyEur).toBe(20);
  });

  it("cancelled keeps the plan until the period ends, past_due until the grace period ends", () => {
    const now = new Date("2027-01-15T12:00:00Z");
    const later = new Date("2027-02-01T00:00:00Z");
    const earlier = new Date("2027-01-01T00:00:00Z");
    expect(effectivePlan({ plan: "pro", status: "cancelled", currentPeriodEnd: later, graceUntil: null }, now)).toBe("pro");
    expect(effectivePlan({ plan: "pro", status: "cancelled", currentPeriodEnd: earlier, graceUntil: null }, now)).toBe("free");
    expect(effectivePlan({ plan: "pro", status: "past_due", currentPeriodEnd: null, graceUntil: later }, now)).toBe("pro");
    expect(effectivePlan({ plan: "pro", status: "past_due", currentPeriodEnd: null, graceUntil: earlier }, now)).toBe("free");
    expect(effectivePlan(null, now)).toBe("free");
  });

  it("per-clinic overrides are validated (bad values ignored)", () => {
    const e = entitlementsFor("free", { limits: { patients: 300, users: -5, locations: "x" }, modules: ["finance", "nope"] });
    expect(e.limits.patients).toBe(300);
    expect(e.limits.users).toBe(2);
    expect(e.limits.locations).toBe(1);
    expect(e.modules.has("finance")).toBe(true);
  });
});

describe("Free plan", () => {
  it("is the default for a new clinic", async () => {
    const F = await createFreeClinic();
    expect(F.owner.plan).toBe("free");
    expect((await prisma.subscription.findUnique({ where: { tenantId: F.tenantId } }))?.plan).toBe("free");
    expect(F.owner.limits.patients).toBe(100);
  });

  it("supports the complete basic workflow: patient → appointment → visit → history", async () => {
    const F = await createFreeClinic();
    const p = await createPatient(F.owner, patientInput());
    const provider = await prisma.provider.findFirstOrThrow({ where: { tenantId: F.tenantId } });
    const { appointment } = await createAppointment(F.owner, { patientId: p.id, providerId: provider.id, date: "2031-02-03", startTime: "09:00", durationMin: 30 });
    expect(appointment.id).toBeTruthy();
    const visit = await startVisit(F.owner, p.id);
    expect(visit.patientId).toBe(p.id);
    expect(F.owner.permissions.has("clinical.write")).toBe(true); // odontogram, plans, notes
    expect(F.owner.permissions.has("clinical.sign")).toBe(true);
    expect((await getPatient(F.owner, p.id)).patient.id).toBe(p.id);
    const events = await prisma.productEvent.findMany({ where: { tenantId: F.tenantId }, select: { event: true } });
    expect(events.map((e) => e.event).sort()).toEqual(["first_appointment_created", "first_patient_created", "first_visit_recorded"]);
  });

  it("blocks Pro features on the server with a plan error, not a generic 'no permission'", async () => {
    const F = await createFreeClinic();
    const p = await createPatient(F.owner, patientInput());
    expect(F.owner.lockedModules.has("finance")).toBe(true);
    const err = await expectAppError(recordPayment(F.owner, p.id, { amount: "500", method: "cash" }), "PLAN_LIMIT");
    expect(err.details).toMatchObject({ feature: "finance", plan: "free" });
    expect(F.owner.permissions.has("reports.read")).toBe(false);
  });

  it("blocks AI dictation on Free (before any audio is sent to a provider)", async () => {
    const F = await createFreeClinic();
    const p = await createPatient(F.owner, patientInput());
    const visit = await startVisit(F.owner, p.id);
    let sttCalled = false;
    const stt = { ...fakeStt(), async transcribe(...a: Parameters<ReturnType<typeof fakeStt>["transcribe"]>) { sttCalled = true; return fakeStt().transcribe(...a); } };
    const err = await expectAppError(
      transcribeDictation(F.owner, visit.id, { bytes: new Uint8Array(2000), mimeType: "audio/webm" }, { stt }),
      "PLAN_LIMIT",
    );
    expect(err.details).toMatchObject({ feature: "ai_dictation" });
    expect(sttCalled).toBe(false);
  });
});

describe("limits", () => {
  it("patient limit: blocks the next patient, existing ones stay readable and editable; archiving frees a slot", async () => {
    const F = await createFreeClinic();
    await setLimits(F.tenantId, { patients: 2 });
    const ctx = await ctxFor(F.owner.userId, F.tenantId);
    const a = await createPatient(ctx, patientInput({ firstName: "Prvi" }));
    await createPatient(ctx, patientInput({ firstName: "Drugi" }));
    const err = await expectAppError(createPatient(ctx, patientInput({ firstName: "Treći" })), "PLAN_LIMIT");
    expect(err.details).toMatchObject({ limit: "patients", max: 2, plan: "free" });
    expect(await prisma.patient.count({ where: { tenantId: F.tenantId } })).toBe(2);
    // Existing data: readable and editable.
    expect((await getPatient(ctx, a.id)).patient.firstName).toBe("Prvi");
    await updatePatient(ctx, a.id, patientInput({ firstName: "Prvi", phone: "0601234567" }));
    // Archiving frees capacity; restoring when full is blocked.
    await setPatientArchived(ctx, a.id, true);
    const c = await createPatient(ctx, patientInput({ firstName: "Treći" }));
    expect(c.id).toBeTruthy();
    await expectAppError(setPatientArchived(ctx, a.id, false), "PLAN_LIMIT");
    expect(await prisma.productEvent.count({ where: { tenantId: F.tenantId, event: "free_limit_reached" } })).toBeGreaterThanOrEqual(2);
  });

  it("cannot be bypassed by parallel requests", async () => {
    const F = await createFreeClinic();
    await setLimits(F.tenantId, { patients: 1 });
    const ctx = await ctxFor(F.owner.userId, F.tenantId);
    const results = await Promise.allSettled(Array.from({ length: 6 }, (_, i) => createPatient(ctx, patientInput({ firstName: `P${i}` }))));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await prisma.patient.count({ where: { tenantId: F.tenantId } })).toBe(1);
  });

  it("users: Free allows the owner + one more; the third is refused before any invitation e-mail", async () => {
    const F = await createFreeClinic();
    const roles = await prisma.role.findMany({ where: { tenantId: F.tenantId, key: "receptionist" } });
    const i = idp();
    await inviteStaff(F.owner, { email: `a-${randomUUID().slice(0, 6)}@test.medora.local`, fullName: "Recepcija A", roleIds: [roles[0].id] }, i, "https://app.test");
    await expectAppError(inviteStaff(F.owner, { email: `b-${randomUUID().slice(0, 6)}@test.medora.local`, fullName: "Recepcija B", roleIds: [roles[0].id] }, i, "https://app.test"), "PLAN_LIMIT");
    expect(i.calls).toHaveLength(1);
  });

  it("locations: Free has one", async () => {
    const F = await createFreeClinic();
    await expectAppError(saveLocation(F.owner, null, { name: "Druga", workingHours: {} }), "PLAN_LIMIT");
  });

  it("usage is counted per clinic only", async () => {
    const A = await createFreeClinic("A");
    const B = await createFreeClinic("B");
    await createPatient(A.owner, patientInput());
    await createPatient(A.owner, patientInput());
    expect((await getUsage(A.tenantId)).patients).toBe(2);
    expect((await getUsage(B.tenantId)).patients).toBe(0);
  });
});

describe("downgrade", () => {
  it("Business → Free keeps every record; Pro data becomes read-only, nothing is deleted", async () => {
    const C = await createTestClinic("Downgrade");
    const p = await createPatient(C.owner, patientInput());
    await recordPayment(C.receptionist, p.id, { amount: "1500", method: "cash", paidAt: "2026-11-01" });
    const before = { patients: await prisma.patient.count({ where: { tenantId: C.tenantId } }), payments: await prisma.payment.count({ where: { tenantId: C.tenantId } }) };

    await setTenantPlan(P, C.tenantId, { plan: "free", status: "active", modules: ["clinical", "documents", "finance", "followup", "business", "ai_dictation"] });
    const owner: TenantContext = await ctxFor(C.owner.userId, C.tenantId);
    expect(owner.plan).toBe("free");
    expect(await prisma.patient.count({ where: { tenantId: C.tenantId } })).toBe(before.patients);
    expect(await prisma.payment.count({ where: { tenantId: C.tenantId } })).toBe(before.payments);
    // Read stays, write is blocked with a plan prompt.
    expect(owner.permissions.has("finance.read")).toBe(true);
    expect(owner.permissions.has("finance.write")).toBe(false);
    expect(owner.permissions.has("followup.read")).toBe(true);
    expect(owner.permissions.has("expenses.read")).toBe(true);
    expect(owner.permissions.has("clinical.sign")).toBe(true);
    await expectAppError(recordPayment(owner, p.id, { amount: "100", method: "cash" }), "PLAN_LIMIT");
    // Over the user limit (5 > 2): nobody is locked out, only new invitations are blocked.
    const recep = await ctxFor(C.receptionist.userId, C.tenantId);
    expect(recep.permissions.has("patients.read")).toBe(true);
    // Upgrading again restores writing.
    await setTenantPlan(P, C.tenantId, { plan: "pro", status: "active", modules: ["clinical", "documents", "finance", "followup", "business", "ai_dictation"] });
    expect((await ctxFor(C.owner.userId, C.tenantId)).permissions.has("finance.write")).toBe(true);
  });
});

describe("upgrade request", () => {
  it("records the request for the platform (no payment), once while open; only clinic managers can ask", async () => {
    const F = await createFreeClinic();
    const r = await requestUpgrade(F.owner, { plan: "pro", trigger: "patients" });
    expect(r.status).toBe("open");
    await expectAppError(requestUpgrade(F.owner, { plan: "pro" }), "CONFLICT");
    expect((await getPlanOverview(F.owner)).openRequest?.id).toBe(r.id);
    expect((await listUpgradeRequests(P, "open")).some((x) => x.id === r.id)).toBe(true);
    const C = await createTestClinic("Recepcija ne traži");
    await expectAppError(requestUpgrade(C.receptionist, { plan: "business" }), "FORBIDDEN");
    await expectAppError(requestUpgrade(C.owner, { plan: "pro" }), "CONFLICT"); // already on Business
  });
});

describe("self-registration", () => {
  // The test database is never wiped and sign-up limits count across all addresses, so each test runs at its own
  // random moment far in the future: only the events it creates itself fall into its window.
  const isolatedNow = () => new Date(Date.UTC(2100, 0, 1) + Math.floor(Math.random() * 500_000) * 3_600_000);

  it("is refused while the switch is off", async () => {
    await expectAppError(startSignup({ fullName: "X", email: "x@test.medora.local" }, { idp: idp(), appUrl: "", enabled: false }), "FORBIDDEN");
  });

  it("account → verified e-mail via invitation → clinic on Free → setup", async () => {
    const i = idp();
    const email = `s-${randomUUID().slice(0, 8)}@test.medora.local`;
    expect(await startSignup({ fullName: "Nova Stomatološkinja", email }, { idp: i, appUrl: "https://app.test", enabled: true, now: isolatedNow() })).toEqual({ sent: true });
    expect(i.calls[0]).toMatchObject({ email, data: { signup: "true" } });
    const user = await prisma.user.findUniqueOrThrow({ where: { email } });

    await expectAppError(registerClinic(user.id, { clinicName: "Osmeh", city: "Niš" }, { enabled: true, termsVersion: "v1" }), "VALIDATION"); // terms not accepted
    const t = await registerClinic(user.id, { clinicName: "Ordinacija Osmeh", city: "Niš", acceptTerms: "on", isProvider: "on", title: "dr" }, { enabled: true, termsVersion: "v1" });
    const tenant = await prisma.tenant.findUniqueOrThrow({ where: { id: t.id }, include: { subscription: true } });
    expect(tenant).toMatchObject({ origin: "self_signup", termsVersion: "v1" });
    expect(tenant.subscription?.plan).toBe("free");
    await expectAppError(registerClinic(user.id, { clinicName: "Druga", city: "Niš", acceptTerms: "on" }, { enabled: true, termsVersion: "v1" }), "CONFLICT");

    const ctx = await ctxFor(user.id, t.id);
    expect(ctx.roleKeys).toContain("owner");
    await saveOnboardingSetup(ctx, { hours: "09-17", saturday: "on", chairs: "2", slotIntervalMin: "20" });
    const loc = await prisma.location.findFirstOrThrow({ where: { tenantId: t.id, isPrimary: true } });
    expect((loc.workingHours as Record<string, unknown>)["6"]).toEqual([{ start: "08:00", end: "14:00" }]);
    expect(await prisma.resource.count({ where: { tenantId: t.id, kind: "chair" } })).toBe(2);
  });

  it("does not reveal whether an e-mail is registered and sends nothing for existing accounts", async () => {
    const existing = await createUser("Postoji");
    const i = idp();
    const r = await startSignup({ fullName: "Neko", email: existing.email }, { idp: i, appUrl: "", enabled: true, now: isolatedNow() });
    expect(r).toEqual({ sent: false });
    expect(i.calls).toHaveLength(0);
  });

  it("is rate limited per IP; the honeypot does nothing", async () => {
    const i = idp();
    const ip = `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
    const deps = { idp: i, appUrl: "", enabled: true, ip, now: isolatedNow() };
    expect(await startSignup({ fullName: "Bot", email: `bot@test.medora.local`, website: "http://spam" }, deps)).toEqual({ sent: false });
    for (let n = 0; n < SIGNUP_LIMITS.perIpPerHour; n++) await startSignup({ fullName: "X", email: `r${n}-${randomUUID().slice(0, 6)}@test.medora.local` }, deps);
    await expectAppError(startSignup({ fullName: "X", email: `r6-${randomUUID().slice(0, 6)}@test.medora.local` }, deps), "CONFLICT");
  });

  describe("where the sign-up came from", () => {
    const eventsAt = (now: Date) => prisma.productEvent.findMany({
      where: { event: { in: ["signup_started", "signup_completed"] }, createdAt: now }, select: { event: true, props: true },
    });

    it("records the campaign on the started and completed events", async () => {
      const now = isolatedNow();
      const email = `src-${randomUUID().slice(0, 8)}@test.medora.local`;

      await startSignup({ fullName: "Iz reklame", email, source: "meta" }, { idp: idp(), appUrl: "", enabled: true, now });

      const events = await eventsAt(now);
      expect(events.map((e) => [e.event, (e.props as { source?: string }).source]).sort()).toEqual([
        ["signup_completed", "meta"],
        ["signup_started", "meta"],
      ]);
    });

    it("drops an unknown source instead of storing it or failing the sign-up", async () => {
      const now = isolatedNow();
      const email = `src-${randomUUID().slice(0, 8)}@test.medora.local`;

      const result = await startSignup({ fullName: "Neko", email, source: "<script>" }, { idp: idp(), appUrl: "", enabled: true, now });

      expect(result).toEqual({ sent: true });
      expect((await eventsAt(now)).every((e) => (e.props as { source?: string | null }).source === null)).toBe(true);
    });
  });

  describe("hourly account cap across all addresses", () => {
    const newEmail = () => `cap-${randomUUID().slice(0, 8)}@test.medora.local`;

    it("refuses a new account once the cap is reached, before any invitation is sent", async () => {
      const now = isolatedNow();
      await prisma.productEvent.createMany({
        data: Array.from({ length: SIGNUP_LIMITS.accountsPerHour }, () => ({ event: "signup_completed", createdAt: new Date(now.getTime() - 60_000) })),
      });
      const i = idp();

      await expectAppError(startSignup({ fullName: "X", email: newEmail() }, { idp: i, appUrl: "", enabled: true, now }), "CONFLICT");
      expect(i.calls).toHaveLength(0);
    });

    it("allows sign-up again once the hour has passed", async () => {
      const now = isolatedNow();
      await prisma.productEvent.createMany({
        data: Array.from({ length: SIGNUP_LIMITS.accountsPerHour }, () => ({ event: "signup_completed", createdAt: now })),
      });
      const later = new Date(now.getTime() + 61 * 60_000);

      expect(await startSignup({ fullName: "X", email: newEmail() }, { idp: idp(), appUrl: "", enabled: true, now: later })).toEqual({ sent: true });
    });
  });
});

describe("dentist limit", () => {
  it("Free allows one active dentist; another one is refused, an inactive one is fine", async () => {
    const F = await createFreeClinic();
    await expectAppError(saveProvider(F.owner, null, { displayName: "dr Drugi", color: "#0b6b5c", active: "on" }), "PLAN_LIMIT");
    const inactive = await saveProvider(F.owner, null, { displayName: "dr Neaktivni", color: "#0b6b5c", active: "" });
    expect(inactive.active).toBe(false);
    await expectAppError(saveProvider(F.owner, inactive.id, { displayName: "dr Neaktivni", color: "#0b6b5c", active: "on" }), "PLAN_LIMIT");
  });

  it("Pro allows up to 3 active dentists; deactivating one frees a place", async () => {
    const C = await createFreeClinic("Pro ordinacija");
    await setTenantPlan(P, C.tenantId, { plan: "pro", status: "active", modules: ["clinical", "documents"] });
    const owner = await ctxFor(C.owner.userId, C.tenantId);
    const second = await saveProvider(owner, null, { displayName: "dr Dva", color: "#0b6b5c", active: "on" });
    await saveProvider(owner, null, { displayName: "dr Tri", color: "#0b6b5c", active: "on" });
    await expectAppError(saveProvider(owner, null, { displayName: "dr Četiri", color: "#0b6b5c", active: "on" }), "PLAN_LIMIT");
    await saveProvider(owner, second.id, { displayName: "dr Dva", color: "#0b6b5c", active: "" });
    const fourth = await saveProvider(owner, null, { displayName: "dr Četiri", color: "#0b6b5c", active: "on" });
    expect(fourth.active).toBe(true);
  });
});
