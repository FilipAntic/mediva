import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { tenantDb } from "@/server/db/tenant-db";
import { createPatient } from "@/server/services/patients";
import { createTestClinic, patientInput, type TestClinic } from "../helpers";

/**
 * Guarantees the database itself gives for laboratory data, even if application code has a bug:
 * protocol numbers cannot repeat within a location and year, and nothing links across tenants.
 */
let A: TestClinic;
let B: TestClinic;
let patientA: string;
let patientB: string;
let secondLocationA: string;

beforeAll(async () => {
  A = await createTestClinic("Lab šema A");
  B = await createTestClinic("Lab šema B");
  patientA = (await createPatient(A.owner, patientInput({ firstName: "LabA" }))).id;
  patientB = (await createPatient(B.owner, patientInput({ firstName: "LabB" }))).id;
  secondLocationA = (
    await prisma.location.create({ data: { tenantId: A.tenantId, name: "Bujanovac", workingHours: {} } })
  ).id;
});

const protocol = (tenantId: string, locationId: string, patientId: string, year: number, number: number) =>
  prisma.labProtocol.create({ data: { tenantId, locationId, patientId, year, number } });

describe("lab protocol numbers", () => {
  it("rejects a second protocol with the same number at the same location in the same year", async () => {
    await protocol(A.tenantId, A.locationId, patientA, 2026, 1);

    await expect(protocol(A.tenantId, A.locationId, patientA, 2026, 1)).rejects.toThrow();
  });

  it("allows the same number at another location or in another year", async () => {
    await protocol(A.tenantId, A.locationId, patientA, 2026, 2);

    await expect(protocol(A.tenantId, secondLocationA, patientA, 2026, 2)).resolves.toBeTruthy();
    await expect(protocol(A.tenantId, A.locationId, patientA, 2027, 2)).resolves.toBeTruthy();
  });
});

describe("lab tenant isolation", () => {
  it("the database rejects a protocol pointing at another clinic's patient", async () => {
    await expect(protocol(B.tenantId, B.locationId, patientA, 2026, 1)).rejects.toThrow();
  });

  it("the database rejects an analysis whose test type belongs to another clinic", async () => {
    const testTypeA = await prisma.labTestType.create({
      data: { tenantId: A.tenantId, code: "URINOKULTURA", name: "Urinokultura", groupName: "Urinokultura" },
    });
    const protocolB = await protocol(B.tenantId, B.locationId, patientB, 2026, 10);

    await expect(
      prisma.labAnalysis.create({ data: { tenantId: B.tenantId, protocolId: protocolB.id, testTypeId: testTypeA.id } }),
    ).rejects.toThrow();
  });

  it("the tenant-scoped client does not see another clinic's protocols", async () => {
    const protocolA = await protocol(A.tenantId, A.locationId, patientA, 2026, 20);

    expect(await tenantDb(B.tenantId).labProtocol.findUnique({ where: { id: protocolA.id } })).toBeNull();
  });
});

describe("lab results", () => {
  it("one antibiotic appears only once per isolate", async () => {
    const testType = await prisma.labTestType.create({
      data: { tenantId: A.tenantId, code: "URINOKULTURA-2", name: "Urinokultura", groupName: "Urinokultura" },
    });
    const p = await protocol(A.tenantId, A.locationId, patientA, 2026, 30);
    const analysis = await prisma.labAnalysis.create({ data: { tenantId: A.tenantId, protocolId: p.id, testTypeId: testType.id } });
    const isolate = await prisma.labIsolate.create({
      data: { tenantId: A.tenantId, analysisId: analysis.id, organismName: "Escherichia coli" },
    });
    await prisma.labSusceptibilityResult.create({
      data: { tenantId: A.tenantId, isolateId: isolate.id, antibioticName: "Ampicilin", value: "R" },
    });

    await expect(
      prisma.labSusceptibilityResult.create({
        data: { tenantId: A.tenantId, isolateId: isolate.id, antibioticName: "Ampicilin", value: "S" },
      }),
    ).rejects.toThrow();
  });
});
