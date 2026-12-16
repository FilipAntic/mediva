import { prisma } from "../db/client";
import { tenantDb } from "../db/tenant-db";
import { assertPermission, type TenantContext } from "../auth/context";
import { isPermission, OWNER_LOCKED_PERMISSIONS, type Permission } from "../auth/permissions";
import { audit } from "../audit";
import { AppError, conflict, forbidden, notFound, validationError } from "../errors";
import { parseInput } from "../validate";
import { inviteStaffSchema, roleSchema, updateStaffSchema } from "@/lib/validation";
import { assertWithinLimit } from "./usage";
import { sendPendingInvitation, type InviteResender } from "./invitations";

/**
 * Identity provider operations needed by staff management. Implemented with the Supabase
 * Auth admin API in production (src/server/auth/supabase-admin.ts) and faked in tests.
 */
export interface IdentityAdmin {
  /**
   * Send an invitation e-mail and return the auth user id (creates the auth user).
   * `data` becomes user metadata; the e-mail template uses `signup` to word a self-registration differently.
   */
  inviteUser(email: string, redirectTo: string, data?: Record<string, string>): Promise<{ userId: string }>;
}

export async function listStaff(ctx: TenantContext) {
  assertPermission(ctx, "staff.manage");
  return tenantDb(ctx.tenantId).membership.findMany({
    include: {
      user: { select: { id: true, email: true, fullName: true, lastLoginAt: true } },
      roles: { include: { role: { select: { id: true, name: true, key: true } } } },
      provider: { select: { id: true, active: true } },
    },
    orderBy: [{ status: "asc" }, { createdAt: "asc" }],
  });
}

async function assertRolesInTenant(ctx: TenantContext, roleIds: string[]) {
  const count = await tenantDb(ctx.tenantId).role.count({ where: { id: { in: roleIds } } });
  if (count !== new Set(roleIds).size) throw validationError({ roleIds: "Nepoznata uloga." });
}

async function ownerRoleId(ctx: TenantContext) {
  const r = await tenantDb(ctx.tenantId).role.findUnique({ where: { tenantId_key: { tenantId: ctx.tenantId, key: "owner" } } });
  return r?.id ?? null;
}

/** Only an owner may grant or revoke the owner role. */
async function assertOwnerRoleChangeAllowed(ctx: TenantContext, before: string[], after: string[]) {
  const ownerId = await ownerRoleId(ctx);
  if (!ownerId) return;
  const touchesOwner = before.includes(ownerId) !== after.includes(ownerId);
  if (touchesOwner && !ctx.roleKeys.includes("owner")) throw forbidden("Samo vlasnik može dodeliti ili oduzeti ulogu vlasnika.");
}

async function activeOwnerCount(ctx: TenantContext, excludingMembershipId?: string) {
  const ownerId = await ownerRoleId(ctx);
  if (!ownerId) return 0;
  return tenantDb(ctx.tenantId).membershipRole.count({
    where: {
      roleId: ownerId,
      membershipId: excludingMembershipId ? { not: excludingMembershipId } : undefined,
      membership: { status: "active" },
    },
  });
}

export async function inviteStaff(ctx: TenantContext, raw: unknown, idp: IdentityAdmin, appUrl: string) {
  assertPermission(ctx, "staff.manage");
  const input = parseInput(inviteStaffSchema, raw);
  await assertRolesInTenant(ctx, input.roleIds);
  await assertOwnerRoleChangeAllowed(ctx, [], input.roleIds);
  const db = tenantDb(ctx.tenantId);

  let user = await prisma.user.findUnique({ where: { email: input.email } });
  if (user) {
    const existing = await db.membership.findUnique({ where: { tenantId_userId: { tenantId: ctx.tenantId, userId: user.id } } });
    if (existing) throw conflict("Ova osoba je već član ordinacije.");
  }
  // Cheap pre-check before an invitation e-mail is sent; the locked check below is the one that counts.
  await assertWithinLimit(prisma, ctx, "users");
  // New identity → invitation e-mail with a link to set a password.
  // Existing identity (works in another clinic) → simply gets access; logs in with their password.
  const isNewIdentity = !user;
  if (!user) {
    const { userId } = await idp.inviteUser(input.email, `${appUrl}/auth/callback?next=/auth/set-password`, { full_name: input.fullName });
    user = await prisma.user.create({ data: { id: userId, email: input.email, fullName: input.fullName } });
  }

  const membership = await db.$transaction(async (tx) => {
    await assertWithinLimit(tx, ctx, "users");
    const m = await tx.membership.create({
      data: { tenantId: ctx.tenantId, userId: user.id, title: input.title, status: isNewIdentity ? "invited" : "active" },
    });
    await tx.membershipRole.createMany({ data: input.roleIds.map((roleId) => ({ tenantId: ctx.tenantId, membershipId: m.id, roleId })) });
    if (input.isProvider) {
      await assertWithinLimit(tx, ctx, "dentists");
      await tx.provider.create({
        data: { tenantId: ctx.tenantId, membershipId: m.id, displayName: [input.title, input.fullName].filter(Boolean).join(" ") },
      });
    }
    await audit(ctx, { action: "staff.invited", entityType: "Membership", entityId: m.id, metadata: { roleIds: input.roleIds } }, tx);
    return m;
  });
  return { membership, invitationSent: isNewIdentity };
}

/** Sends a new invitation link to a staff member who has not set a password yet. */
export async function resendStaffInvitation(ctx: TenantContext, membershipId: string, sender: InviteResender, appUrl: string) {
  assertPermission(ctx, "staff.manage");
  const db = tenantDb(ctx.tenantId);
  const member = await db.membership.findUnique({
    where: { id: membershipId },
    select: { id: true, tenantId: true, status: true, user: { select: { email: true, fullName: true } } },
  });
  if (!member) throw notFound("Zaposleni nije pronađen.");
  await sendPendingInvitation(member, sender, appUrl);
  await audit(ctx, { action: "staff.invite_resent", entityType: "Membership", entityId: member.id });
}

export async function updateStaff(ctx: TenantContext, membershipId: string, raw: unknown) {
  assertPermission(ctx, "staff.manage");
  const input = parseInput(updateStaffSchema, raw);
  const db = tenantDb(ctx.tenantId);
  const m = await db.membership.findUnique({ where: { id: membershipId }, include: { roles: true, provider: true, user: true } });
  if (!m) throw notFound("Zaposleni nije pronađen.");
  await assertRolesInTenant(ctx, input.roleIds);
  const before = m.roles.map((r) => r.roleId);
  await assertOwnerRoleChangeAllowed(ctx, before, input.roleIds);

  const ownerId = await ownerRoleId(ctx);
  if (ownerId && before.includes(ownerId) && !input.roleIds.includes(ownerId) && (await activeOwnerCount(ctx, membershipId)) === 0) {
    throw conflict("Ordinacija mora imati bar jednog aktivnog vlasnika.");
  }

  // Name belongs to the global user; only update if this user has no other clinic memberships. Counted before the
  // transaction: production runs one database connection per request, so a global query inside it would wait forever.
  const otherMemberships = await prisma.membership.count({ where: { userId: m.userId, tenantId: { not: ctx.tenantId } } });

  await db.$transaction(async (tx) => {
    await tx.membership.update({ where: { id: membershipId }, data: { title: input.title } });
    if (otherMemberships === 0 && m.user.fullName !== input.fullName) {
      await tx.user.update({ where: { id: m.userId }, data: { fullName: input.fullName } });
    }
    await tx.membershipRole.deleteMany({ where: { membershipId } });
    await tx.membershipRole.createMany({ data: input.roleIds.map((roleId) => ({ tenantId: ctx.tenantId, membershipId, roleId })) });

    const displayName = [input.title, input.fullName].filter(Boolean).join(" ");
    if (input.isProvider && !m.provider) {
      await assertWithinLimit(tx, ctx, "dentists");
      await tx.provider.create({ data: { tenantId: ctx.tenantId, membershipId, displayName } });
    } else if (m.provider && m.provider.active !== input.isProvider) {
      if (input.isProvider) await assertWithinLimit(tx, ctx, "dentists");
      // Providers are deactivated rather than deleted: historical appointments reference them.
      await tx.provider.update({ where: { id: m.provider.id }, data: { active: input.isProvider } });
    }
    await audit(ctx, { action: "staff.updated", entityType: "Membership", entityId: membershipId, metadata: { roleIds: input.roleIds } }, tx);
  });
}

export async function setStaffStatus(ctx: TenantContext, membershipId: string, status: "active" | "disabled") {
  assertPermission(ctx, "staff.manage");
  if (membershipId === ctx.membershipId) throw conflict("Ne možete deaktivirati sopstveni nalog.");
  const db = tenantDb(ctx.tenantId);
  const m = await db.membership.findUnique({ where: { id: membershipId }, include: { roles: true } });
  if (!m) throw notFound("Zaposleni nije pronađen.");
  const ownerId = await ownerRoleId(ctx);
  const isOwner = !!ownerId && m.roles.some((r) => r.roleId === ownerId);
  if (isOwner && !ctx.roleKeys.includes("owner")) throw forbidden("Samo vlasnik može menjati status vlasnika.");
  if (m.status === "invited" && status === "active") throw conflict("Pozvani korisnik postaje aktivan kada postavi lozinku.");
  await db.$transaction(async (tx) => {
    // Re-activating a disabled team member counts against the plan's user limit.
    if (status === "active" && m.status === "disabled") await assertWithinLimit(tx, ctx, "users");
    await tx.membership.update({ where: { id: membershipId }, data: { status } });
    await audit(ctx, { action: "staff.status_changed", entityType: "Membership", entityId: membershipId, metadata: { status } }, tx);
  });
}

// ── Roles ────────────────────────────────────────────────────────────────────

export async function listRoles(ctx: TenantContext) {
  assertPermission(ctx, "staff.manage");
  return tenantDb(ctx.tenantId).role.findMany({
    include: { permissions: true, _count: { select: { members: true } } },
    orderBy: [{ isSystem: "desc" }, { name: "asc" }],
  });
}

function cleanPermissions(list: string[]): Permission[] {
  const unknown = list.filter((p) => !isPermission(p));
  if (unknown.length) throw validationError({ permissions: "Nepoznata dozvola." });
  return [...new Set(list)] as Permission[];
}

export async function createRole(ctx: TenantContext, raw: unknown) {
  assertPermission(ctx, "staff.manage");
  const input = parseInput(roleSchema, raw);
  const permissions = cleanPermissions(input.permissions);
  const db = tenantDb(ctx.tenantId);
  const key = `custom-${crypto.randomUUID().slice(0, 8)}`;
  return db.$transaction(async (tx) => {
    const role = await tx.role.create({
      data: {
        tenantId: ctx.tenantId, key, name: input.name, description: input.description, isSystem: false,
        permissions: { create: permissions.map((permission) => ({ permission })) },
      },
    });
    await audit(ctx, { action: "role.created", entityType: "Role", entityId: role.id, metadata: { permissions } }, tx);
    return role;
  });
}

export async function updateRole(ctx: TenantContext, roleId: string, raw: unknown) {
  assertPermission(ctx, "staff.manage");
  const input = parseInput(roleSchema, raw);
  const permissions = cleanPermissions(input.permissions);
  const db = tenantDb(ctx.tenantId);
  const role = await db.role.findUnique({ where: { id: roleId } });
  if (!role) throw notFound("Uloga nije pronađena.");
  if (role.key === "owner") {
    if (!ctx.roleKeys.includes("owner")) throw forbidden("Samo vlasnik može menjati ulogu vlasnika.");
    if (OWNER_LOCKED_PERMISSIONS.some((p) => !permissions.includes(p))) {
      throw new AppError("VALIDATION", "Uloga vlasnika mora zadržati upravljanje zaposlenima.", { permissions: "Obavezna dozvola za vlasnika." });
    }
  }
  await db.$transaction(async (tx) => {
    await tx.role.update({ where: { id: roleId }, data: { name: input.name, description: input.description } });
    await tx.rolePermission.deleteMany({ where: { roleId } });
    await tx.rolePermission.createMany({ data: permissions.map((permission) => ({ tenantId: ctx.tenantId, roleId, permission })) });
    await audit(ctx, { action: "role.updated", entityType: "Role", entityId: roleId, metadata: { permissions } }, tx);
  });
}

export async function deleteRole(ctx: TenantContext, roleId: string) {
  assertPermission(ctx, "staff.manage");
  const db = tenantDb(ctx.tenantId);
  const role = await db.role.findUnique({ where: { id: roleId }, include: { _count: { select: { members: true } } } });
  if (!role) throw notFound("Uloga nije pronađena.");
  if (role.isSystem) throw conflict("Sistemske uloge se ne mogu obrisati.");
  if (role._count.members > 0) throw conflict("Uloga je dodeljena zaposlenima. Prvo im promenite ulogu.");
  await db.$transaction(async (tx) => {
    await tx.role.delete({ where: { id: roleId } });
    await audit(ctx, { action: "role.deleted", entityType: "Role", entityId: roleId }, tx);
  });
}
