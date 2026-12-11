import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { resolveTenantContext } from "@/server/auth/tenant-context";
import { platformContextFor, type PlatformContext } from "@/server/services/platform";
import { SUPPORT_MEMBERSHIP_ID, endSupportSession, startSupportSession } from "@/server/services/platform-support";
import { createPatient } from "@/server/services/patients";
import { createTestClinic, createUser, expectAppError, patientInput, type TestClinic } from "../helpers";

const NOW = new Date("2026-12-11T10:00:00Z");
const LATER = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);
const withSecondFactor = { supportAllowed: true };

let C: TestClinic;
let P: PlatformContext;
let adminId: string;

beforeAll(async () => {
  C = await createTestClinic("Podrška");
  const admin = await createUser("Admin Podrška");
  await prisma.user.update({ where: { id: admin.id }, data: { isPlatformAdmin: true } });
  adminId = admin.id;
  P = await platformContextFor(admin.id);
});

describe("support mode", () => {
  it("a platform admin without a session has no access to the clinic", async () => {
    await endSupportSession(adminId, NOW);

    expect((await resolveTenantContext(adminId, C.tenantId, withSecondFactor, null, NOW)).kind).toBe("no_access");
  });

  it("with a session the admin works in the clinic with the owner's permissions", async () => {
    await startSupportSession(P, C.tenantId, { reason: "Vlasnik ne vidi nalaz" }, NOW);

    const r = await resolveTenantContext(adminId, C.tenantId, withSecondFactor, null, LATER(5));

    expect(r.kind).toBe("ok");
    if (r.kind !== "ok") return;
    expect(r.ctx.support).toMatchObject({ reason: "Vlasnik ne vidi nalaz" });
    expect(r.ctx.membershipId).toBe(SUPPORT_MEMBERSHIP_ID);
    expect(r.ctx.permissions.has("patients.write")).toBe(true);
    await expect(createPatient(r.ctx, patientInput({ firstName: "Podrška" }))).resolves.toBeTruthy();
  });

  it("needs a verified second factor", async () => {
    await startSupportSession(P, C.tenantId, { reason: "Provera" }, NOW);

    expect((await resolveTenantContext(adminId, C.tenantId, {}, null, LATER(5))).kind).toBe("no_access");
  });

  it("ends by itself after an hour", async () => {
    await startSupportSession(P, C.tenantId, { reason: "Provera" }, NOW);

    expect((await resolveTenantContext(adminId, C.tenantId, withSecondFactor, null, LATER(61))).kind).toBe("no_access");
  });

  it("ends when the admin leaves, and the clinic's audit log shows both, with the reason", async () => {
    await startSupportSession(P, C.tenantId, { reason: "Popravka cenovnika" }, NOW);
    await endSupportSession(adminId, LATER(10));

    expect((await resolveTenantContext(adminId, C.tenantId, withSecondFactor, null, LATER(11))).kind).toBe("no_access");
    const started = await prisma.auditLog.findFirstOrThrow({ where: { tenantId: C.tenantId, action: "platform.support_started" }, orderBy: { createdAt: "desc" } });
    expect(started.metadata).toMatchObject({ reason: "Popravka cenovnika" });
    expect(await prisma.auditLog.count({ where: { tenantId: C.tenantId, action: "platform.support_ended" } })).toBeGreaterThan(0);
  });

  it("needs a reason", async () => {
    await expectAppError(startSupportSession(P, C.tenantId, { reason: "" }, NOW), "VALIDATION");
  });

  it("a session in one clinic does not open another", async () => {
    const other = await createTestClinic("Druga ordinacija");
    await startSupportSession(P, C.tenantId, { reason: "Provera" }, NOW);

    expect((await resolveTenantContext(adminId, other.tenantId, withSecondFactor, null, LATER(5))).kind).toBe("no_access");
  });

  it("someone who is not a platform admin cannot start one", async () => {
    const user = await createUser("Nije admin");

    await expect(platformContextFor(user.id)).rejects.toThrow();
  });

  it("an ordinary member keeps their own access as before", async () => {
    const r = await resolveTenantContext(C.receptionist.userId, C.tenantId, {}, null, NOW);

    expect(r.kind === "ok" && r.ctx.support).toBe(null);
  });
});
