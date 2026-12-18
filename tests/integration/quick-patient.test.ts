import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { createPatient, quickAddPatient } from "@/server/services/patients";
import { createFreeClinic, createTestClinic, ctxFor, expectAppError, type TestClinic } from "../helpers";

let C: TestClinic;
beforeAll(async () => {
  C = await createTestClinic();
});

/** Letters only, like a real name: each hex digit becomes its own letter, so two names practically never match. */
const uniqueName = () => `Brzi${randomUUID().slice(0, 8).replace(/\d/g, (digit) => "ghijklmnop"[Number(digit)])}`;

describe("quick add of a patient while booking", () => {
  it("creates a patient with only a name and phone, audited like the full form", async () => {
    const lastName = uniqueName();
    const result = await quickAddPatient(C.receptionist, { firstName: "Mila", lastName, phone: "064 555 0101" });
    expect(result.outcome).toBe("created");
    if (result.outcome !== "created") return;
    const saved = await prisma.patient.findUniqueOrThrow({ where: { id: result.patient.id } });
    expect(saved).toMatchObject({ firstName: "Mila", lastName, phone: "064 555 0101", dateOfBirth: null, nationalId: null });
    expect(await prisma.auditLog.count({ where: { tenantId: C.tenantId, action: "patient.created", entityId: saved.id } })).toBe(1);
  });

  it("offers an existing patient with the same name instead of creating a duplicate", async () => {
    const lastName = uniqueName();
    const existing = await createPatient(C.owner, { firstName: "Jovan", lastName });
    const result = await quickAddPatient(C.receptionist, { firstName: "jovan", lastName: lastName.toUpperCase() });
    expect(result).toMatchObject({ outcome: "possible_duplicates", candidates: [{ id: existing.id }] });
    expect(await prisma.patient.count({ where: { tenantId: C.tenantId, lastName } })).toBe(1);
  });

  it("offers an existing patient with the same phone, written differently", async () => {
    const existing = await createPatient(C.owner, { firstName: "Vera", lastName: uniqueName(), phone: "064 777 0202" });
    const result = await quickAddPatient(C.receptionist, { firstName: "Druga", lastName: uniqueName(), phone: "+381647770202" });
    expect(result).toMatchObject({ outcome: "possible_duplicates", candidates: [{ id: existing.id }] });
  });

  it("adds anyway when the front desk confirms it is a different person", async () => {
    const lastName = uniqueName();
    await createPatient(C.owner, { firstName: "Ivan", lastName });
    const result = await quickAddPatient(C.receptionist, { firstName: "Ivan", lastName, ignoreDuplicates: true });
    expect(result.outcome).toBe("created");
    expect(await prisma.patient.count({ where: { tenantId: C.tenantId, lastName } })).toBe(2);
  });

  it("ignores duplicates from another clinic", async () => {
    const lastName = uniqueName();
    const other = await createTestClinic();
    await createPatient(other.owner, { firstName: "Sara", lastName });
    expect((await quickAddPatient(C.receptionist, { firstName: "Sara", lastName })).outcome).toBe("created");
  });

  it("needs a first and last name", async () => {
    await expectAppError(quickAddPatient(C.receptionist, { firstName: "", lastName: "" }), "VALIDATION");
  });
});

describe("quick add follows the same rules as the full patient form", () => {
  it("needs the permission to add patients", async () => {
    await expectAppError(quickAddPatient(C.accountant, { firstName: "Bez", lastName: uniqueName() }), "FORBIDDEN");
  });

  it("respects the plan's patient limit", async () => {
    const F = await createFreeClinic();
    await prisma.subscription.update({ where: { tenantId: F.tenantId }, data: { overrides: { limits: { patients: 1 } } } });
    // The clinic's limits are read when the request context is built, so build it after the change.
    const owner = await ctxFor(F.owner.userId, F.tenantId);
    await quickAddPatient(owner, { firstName: "Prvi", lastName: uniqueName() });
    await expectAppError(quickAddPatient(owner, { firstName: "Drugi", lastName: uniqueName() }), "PLAN_LIMIT");
  });
});
