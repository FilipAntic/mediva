import { beforeAll, describe, expect, it } from "vitest";
import { tenantDb } from "@/server/db/tenant-db";
import { allocateProtocolNumber, raiseProtocolCounter } from "@/server/services/lab/numbering";
import { createTestLab, type TestLab } from "../helpers";

let L: TestLab;
beforeAll(async () => {
  L = await createTestLab("Numeracija");
});

const allocate = (locationId: string, year: number) =>
  tenantDb(L.tenantId).$transaction((tx) => allocateProtocolNumber(tx, L.tenantId, locationId, year));

describe("allocating protocol numbers", () => {
  it("starts at 1 and counts up", async () => {
    expect(await allocate(L.locationId, 2030)).toBe(1);
    expect(await allocate(L.locationId, 2030)).toBe(2);
  });

  it("gives twenty concurrent requests twenty different numbers with no gaps", async () => {
    const numbers = await Promise.all(Array.from({ length: 20 }, () => allocate(L.locationId, 2031)));

    expect([...numbers].sort((a, b) => a - b)).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });

  it("keeps a separate sequence per location", async () => {
    await allocate(L.locationId, 2032);
    await allocate(L.locationId, 2032);

    expect(await allocate(L.location2Id, 2032)).toBe(1);
  });

  it("starts again at 1 in a new year", async () => {
    await allocate(L.locationId, 2033);

    expect(await allocate(L.locationId, 2034)).toBe(1);
  });

  it("does not use a number when the transaction that took it fails", async () => {
    await expect(
      tenantDb(L.tenantId).$transaction(async (tx) => {
        await allocateProtocolNumber(tx, L.tenantId, L.locationId, 2035);
        throw new Error("create failed");
      }),
    ).rejects.toThrow("create failed");

    expect(await allocate(L.locationId, 2035)).toBe(1);
  });
});

describe("continuing numbers after an import", () => {
  it("the next number follows the last imported one", async () => {
    await tenantDb(L.tenantId).$transaction((tx) => raiseProtocolCounter(tx, L.tenantId, L.locationId, 2036, 184));

    expect(await allocate(L.locationId, 2036)).toBe(185);
  });

  it("never lowers the counter", async () => {
    await tenantDb(L.tenantId).$transaction((tx) => raiseProtocolCounter(tx, L.tenantId, L.locationId, 2037, 50));
    await tenantDb(L.tenantId).$transaction((tx) => raiseProtocolCounter(tx, L.tenantId, L.locationId, 2037, 10));

    expect(await allocate(L.locationId, 2037)).toBe(51);
  });
});
