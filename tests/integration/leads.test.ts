import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { createLead, LEAD_LIMITS, listLeads, purgeExpiredLeads, setLeadStatus } from "@/server/services/leads";
import { platformContextFor, type PlatformContext } from "@/server/services/platform";
import { createUser, expectAppError } from "../helpers";

const base = (over: Record<string, unknown> = {}) => ({
  kind: "demo_request", name: "Test Osoba", email: `${randomUUID().slice(0, 8)}@primer.test`, clinicName: "Ordinacija Test",
  clinicType: "dental", country: "Srbija", message: "Zanima nas demo.", locale: "sr", consentVersion: "2026-11-29", ...over,
});

let P: PlatformContext;
beforeAll(async () => {
  const u = await createUser("Admin");
  await prisma.user.update({ where: { id: u.id }, data: { isPlatformAdmin: true } });
  P = await platformContextFor(u.id);
});

describe("website leads", () => {
  it("stores a valid lead and audits only its kind (no personal data in the log)", async () => {
    const { id, duplicate } = await createLead(base());
    expect(duplicate).toBe(false);
    const log = await prisma.auditLog.findFirst({ where: { action: "platform.lead_received", entityId: id } });
    expect(log?.metadata).toEqual({ kind: "demo_request" });
    expect((await listLeads(P)).some((l) => l.id === id)).toBe(true);
  });

  it("validates input", async () => {
    await expectAppError(createLead(base({ email: "not-an-email" })), "VALIDATION");
    await expectAppError(createLead(base({ name: "" })), "VALIDATION");
    await expectAppError(createLead(base({ kind: "spam" })), "VALIDATION");
    await expectAppError(createLead(base({ message: "x".repeat(2001) })), "VALIDATION");
    await expectAppError(createLead(base({ ipHash: "not-hex" })), "VALIDATION");
  });

  it("deduplicates repeated submissions and rate-limits per IP", async () => {
    const email = "isti@primer.test";
    const a = await createLead(base({ email }));
    const b = await createLead(base({ email }));
    expect(b).toEqual({ id: a.id, duplicate: true });
    const ipHash = randomUUID().replace(/-/g, "");
    for (let i = 0; i < LEAD_LIMITS.perIpPerHour; i++) await createLead(base({ ipHash }));
    const e = await expectAppError(createLead(base({ ipHash })), "CONFLICT");
    expect(e.message).toBe("RATE_LIMITED");
  });

  it("platform admin updates status", async () => {
    const { id } = await createLead(base());
    await setLeadStatus(P, id, { status: "contacted", note: "Pozvan 1.12." });
    expect(await prisma.lead.findUnique({ where: { id } })).toMatchObject({ status: "contacted", note: "Pozvan 1.12." });
  });

  it("deletes requests 24 months after their last change, keeps newer ones", async () => {
    const old = await createLead(base());
    const fresh = await createLead(base());
    // updatedAt is set by Prisma; move the old one back in time with raw SQL.
    await prisma.$executeRaw`UPDATE app."Lead" SET "updatedAt" = now() - interval '25 months' WHERE id = ${old.id}::uuid`;
    expect(await purgeExpiredLeads()).toBeGreaterThanOrEqual(1);
    expect(await prisma.lead.findUnique({ where: { id: old.id } })).toBeNull();
    expect(await prisma.lead.findUnique({ where: { id: fresh.id } })).not.toBeNull();
  });
});
