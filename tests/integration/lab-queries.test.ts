import { beforeAll, describe, expect, it } from "vitest";
import { tenantDb } from "@/server/db/tenant-db";
import { createPatient } from "@/server/services/patients";
import { createLabProtocol } from "@/server/services/lab/protocols";
import { listLabProtocols, listPatientLabProtocols } from "@/server/services/lab/queries";
import { createTestLab, expectAppError, patientInput, type TestLab } from "../helpers";

let L: TestLab;
let ana: string;
let petar: string;
let urine: string;
const DAY1 = new Date("2026-12-10T09:00:00Z");
const DAY2 = new Date("2026-12-11T09:00:00Z");

beforeAll(async () => {
  L = await createTestLab("Spisak");
  ana = (await createPatient(L.owner, patientInput({ firstName: "Ana", lastName: "Spisak" }))).id;
  petar = (await createPatient(L.owner, patientInput({ firstName: "Petar", lastName: "Drugi" }))).id;
  urine = (await tenantDb(L.tenantId).labTestType.findFirstOrThrow({ where: { code: "URINOKULTURA" } })).id;
  await createLabProtocol(L.receptionist, { patientId: ana, testTypeIds: [urine] }, DAY1);
  await createLabProtocol(L.receptionist, { patientId: petar, testTypeIds: [urine] }, DAY2);
  await createLabProtocol(L.receptionist, { patientId: ana, testTypeIds: [urine], locationId: L.location2Id }, DAY2);
});

describe("listing protocols", () => {
  it("shows one day of the user's location", async () => {
    const { items } = await listLabProtocols(L.technician, { date: "2026-12-11" });

    expect(items.map((p) => p.patient.firstName)).toEqual(["Petar"]);
  });

  it("shows every location when asked", async () => {
    const { items } = await listLabProtocols(L.technician, { date: "2026-12-11", location: "all" });

    expect(items).toHaveLength(2);
  });

  it("says how many protocols other locations have when the user's own has none that day", async () => {
    const otherLocation = { ...L.technician, locationId: L.location2Id };

    expect(await listLabProtocols(otherLocation, { date: "2026-12-10" })).toMatchObject({ items: [], elsewhereCount: 1 });
    expect((await listLabProtocols(L.technician, { date: "2026-12-01" })).elsewhereCount).toBe(0);
    expect((await listLabProtocols(L.technician, { date: "2026-12-11" })).elsewhereCount).toBe(0);
  });

  it("finds a protocol by number across days", async () => {
    const { items } = await listLabProtocols(L.technician, { q: "1", date: "2026-12-11" });

    expect(items.map((p) => p.patient.firstName)).toEqual(["Ana"]);
  });

  it("finds protocols by patient name", async () => {
    const { items } = await listLabProtocols(L.technician, { q: "ana spisak", location: "all" });

    expect(items).toHaveLength(2);
  });

  it("filters by status", async () => {
    const { items } = await listLabProtocols(L.technician, { date: "2026-12-11", status: "completed" });

    expect(items).toHaveLength(0);
  });

  it("lists a patient's protocols, newest first", async () => {
    const protocols = await listPatientLabProtocols(L.technician, ana);

    expect(protocols.map((p) => p.createdAt)).toEqual([DAY2, DAY1]);
  });

  it("another laboratory sees none of them", async () => {
    const other = await createTestLab("Tuđi spisak");

    expect((await listLabProtocols(other.owner, { q: "ana", location: "all" })).items).toHaveLength(0);
  });

  it("needs lab permission", async () => {
    const { createTestClinic } = await import("../helpers");
    const dental = await createTestClinic("Bez lab spiska");

    await expectAppError(listLabProtocols(dental.owner, {}), "FORBIDDEN");
  });
});
