import { randomUUID } from "node:crypto";
import { prisma } from "@/server/db/client";
import { createTenant } from "@/server/services/tenants";
import { resolveTenantContext } from "@/server/auth/tenant-context";
import { tenantDb } from "@/server/db/tenant-db";
import type { TenantContext } from "@/server/auth/context";
import type { SystemRoleKey } from "@/server/auth/permissions";

/** Synthetic users only — ids are random, no Supabase Auth involved. */
export async function createUser(name = "Test Korisnik") {
  const id = randomUUID();
  return prisma.user.create({ data: { id, email: `${id.slice(0, 8)}@test.medora.local`, fullName: name } });
}

export async function ctxFor(userId: string, tenantId: string): Promise<TenantContext> {
  const r = await resolveTenantContext(userId, tenantId);
  if (r.kind !== "ok") throw new Error(`no context: ${r.kind}`);
  return r.ctx;
}

export interface TestClinic {
  tenantId: string;
  owner: TenantContext;
  dentist: TenantContext;
  assistant: TenantContext;
  receptionist: TenantContext;
  accountant: TenantContext;
  providerId: string;
  provider2Id: string;
  chairId: string;
  chair2Id: string;
  typeId: string;
  /** Primary location. */
  locationId: string;
}

/** A complete clinic with one user per role, two doctors and two chairs. */
export async function createTestClinic(name = "Test ordinacija"): Promise<TestClinic> {
  const owner = await createUser("Vlasnik Test");
  const tenant = await createTenant({
    plan: "business", // existing tests exercise every module; plan limits have their own tests
    name,
    slug: `t-${randomUUID().slice(0, 12)}`,
    timezone: "Europe/Belgrade",
    owner: { userId: owner.id, email: owner.email, fullName: owner.fullName, title: "dr", isProvider: true },
  });
  const db = tenantDb(tenant.id);
  const roles = await db.role.findMany();
  const roleId = (k: SystemRoleKey) => roles.find((r) => r.key === k)!.id;

  const members: Partial<Record<SystemRoleKey, string>> = {};
  for (const key of ["dentist", "assistant", "receptionist", "accountant"] as const) {
    const u = await createUser(`${key} test`);
    const m = await db.membership.create({ data: { tenantId: tenant.id, userId: u.id, status: "active" } });
    await db.membershipRole.create({ data: { tenantId: tenant.id, membershipId: m.id, roleId: roleId(key) } });
    if (key === "dentist") await db.provider.create({ data: { tenantId: tenant.id, membershipId: m.id, displayName: "dr Dentist" } });
    members[key] = u.id;
  }
  const primary = await db.location.findFirstOrThrow({ where: { isPrimary: true } });
  await db.resource.create({ data: { tenantId: tenant.id, locationId: primary.id, name: "Stolica 2", kind: "chair" } });

  const providers = await db.provider.findMany({ orderBy: { createdAt: "asc" } });
  const chairs = await db.resource.findMany({ orderBy: { name: "asc" } });
  const type = await db.appointmentType.findFirstOrThrow({ where: { name: "Pregled" } });

  return {
    tenantId: tenant.id,
    owner: await ctxFor(owner.id, tenant.id),
    dentist: await ctxFor(members.dentist!, tenant.id),
    assistant: await ctxFor(members.assistant!, tenant.id),
    receptionist: await ctxFor(members.receptionist!, tenant.id),
    accountant: await ctxFor(members.accountant!, tenant.id),
    providerId: providers[0].id,
    provider2Id: providers[1].id,
    chairId: chairs[0].id,
    chair2Id: chairs[1].id,
    typeId: type.id,
    locationId: primary.id,
  };
}

export interface TestLab {
  tenantId: string;
  owner: TenantContext;
  technician: TenantContext;
  receptionist: TenantContext;
  /** Primary location ("Preševo"). */
  locationId: string;
  /** Second location ("Bujanovac"). */
  location2Id: string;
}

/** A laboratory with two locations, a lab technician and a receptionist. */
export async function createTestLab(name = "Test laboratorija"): Promise<TestLab> {
  const owner = await createUser("Vlasnik Lab");
  const tenant = await createTenant({
    plan: "business",
    vertical: "laboratory",
    name,
    slug: `l-${randomUUID().slice(0, 12)}`,
    timezone: "Europe/Belgrade",
    owner: { userId: owner.id, email: owner.email, fullName: owner.fullName },
  });
  const db = tenantDb(tenant.id);
  const roles = await db.role.findMany();
  const addMember = async (roleKey: SystemRoleKey) => {
    const u = await createUser(`${roleKey} lab`);
    const m = await db.membership.create({ data: { tenantId: tenant.id, userId: u.id, status: "active" } });
    await db.membershipRole.create({ data: { tenantId: tenant.id, membershipId: m.id, roleId: roles.find((r) => r.key === roleKey)!.id } });
    return u.id;
  };
  const technicianId = await addMember("lab_technician");
  const receptionistId = await addMember("receptionist");
  const primary = await db.location.update({ where: { id: (await db.location.findFirstOrThrow({ where: { isPrimary: true } })).id }, data: { name: "Preševo" } });
  const second = await db.location.create({ data: { tenantId: tenant.id, name: "Bujanovac", workingHours: {} } });
  return {
    tenantId: tenant.id,
    owner: await ctxFor(owner.id, tenant.id),
    technician: await ctxFor(technicianId, tenant.id),
    receptionist: await ctxFor(receptionistId, tenant.id),
    locationId: primary.id,
    location2Id: second.id,
  };
}

/** Enters a price into the lab's catalog (a new laboratory has none) and returns the test type's id. */
export async function setTestPrice(lab: TestLab, code: string, price: string): Promise<string> {
  const db = tenantDb(lab.tenantId);
  const { id } = await db.labTestType.findFirstOrThrow({ where: { code }, select: { id: true } });
  await db.labTestType.update({ where: { id }, data: { price } });
  return id;
}

/** Expect an AppError with a given code. */
/** A clinic exactly as self-registration creates it: no plan given → Free, owner only. */
export async function createFreeClinic(name = "Free ordinacija") {
  const owner = await createUser("Vlasnik Free");
  const tenant = await createTenant({
    name, slug: `f-${randomUUID().slice(0, 12)}`,
    owner: { userId: owner.id, email: owner.email, fullName: owner.fullName, title: "dr", isProvider: true },
  });
  return { tenantId: tenant.id, owner: await ctxFor(owner.id, tenant.id) };
}

/** A laboratory on the Free plan, owner only. */
export async function createFreeLab(name = "Free laboratorija") {
  const owner = await createUser("Vlasnik Free Lab");
  const tenant = await createTenant({
    name, slug: `fl-${randomUUID().slice(0, 12)}`, vertical: "laboratory",
    owner: { userId: owner.id, email: owner.email, fullName: owner.fullName },
  });
  return { tenantId: tenant.id, ownerId: owner.id, owner: await ctxFor(owner.id, tenant.id) };
}

export async function expectAppError(p: Promise<unknown>, code: string) {
  try {
    await p;
  } catch (e) {
    const err = e as { code?: string; name?: string };
    if (err.code !== code) throw new Error(`Expected AppError ${code}, got ${err.name}:${err.code} ${(e as Error).message}`);
    return e as { code: string; message: string; fieldErrors?: Record<string, string>; details?: Record<string, unknown> };
  }
  throw new Error(`Expected AppError ${code}, but promise resolved`);
}

export const patientInput = (over: Record<string, unknown> = {}) => ({
  firstName: "Petar",
  lastName: "Petrović",
  dateOfBirth: "1980-05-10",
  sex: "male",
  phone: "064 123 4567",
  ...over,
});

/** In-memory FileStorage for tests (simulates the browser uploading directly to storage). */
import type { FileStorage } from "@/server/storage/types";
export function memoryStorage() {
  const files = new Map<string, Uint8Array>();
  const removed: string[] = [];
  const storage: FileStorage & { files: Map<string, Uint8Array>; removed: string[] } = {
    files,
    removed,
    async createUploadUrl(key) {
      return { signedUrl: `memory://upload/${key}`, token: "t" };
    },
    async read(key) {
      return files.get(key) ?? null;
    },
    async signedDownloadUrl(key, ttl) {
      return `memory://download/${key}?ttl=${ttl}`;
    },
    async remove(key) {
      files.delete(key);
      removed.push(key);
    },
  };
  return storage;
}

export const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
export const PDF_BYTES = new TextEncoder().encode("%PDF-1.7\n%synthetic test document\n");
