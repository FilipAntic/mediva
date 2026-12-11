import { describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { tenantDb } from "@/server/db/tenant-db";
import { createTestLab } from "../helpers";

describe("creating a laboratory", () => {
  it("gets laboratory roles and no dental roles", async () => {
    const lab = await createTestLab();

    const roleKeys = (await tenantDb(lab.tenantId).role.findMany()).map((r) => r.key).sort();

    expect(roleKeys).toEqual(["accountant", "admin", "lab_technician", "owner", "receptionist"]);
  });

  it("gets no dental defaults (chairs, appointment types, dental price list)", async () => {
    const lab = await createTestLab();
    const db = tenantDb(lab.tenantId);

    expect(await db.resource.count()).toBe(0);
    expect(await db.appointmentType.count()).toBe(0);
    expect(await db.procedure.count()).toBe(0);
  });

  it("records the kind of institution in the audit log", async () => {
    const lab = await createTestLab();

    const entry = await prisma.auditLog.findFirstOrThrow({ where: { tenantId: lab.tenantId, action: "tenant.created" } });

    expect(entry.metadata).toMatchObject({ vertical: "laboratory" });
  });

  it("a lab technician may work with protocols but not change catalogs or staff", async () => {
    const lab = await createTestLab();

    expect(lab.technician.permissions.has("lab.write")).toBe(true);
    expect(lab.technician.permissions.has("lab.catalog")).toBe(false);
    expect(lab.technician.permissions.has("staff.manage")).toBe(false);
  });

  it("reception in a laboratory can open protocols", async () => {
    const lab = await createTestLab();

    expect(lab.receptionist.permissions.has("lab.write")).toBe(true);
    expect(lab.receptionist.permissions.has("appointments.write")).toBe(true);
  });
});
