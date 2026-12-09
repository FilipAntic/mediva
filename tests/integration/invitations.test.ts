import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { INVITE_RESENDS_PER_WINDOW, type InviteResender } from "@/server/services/invitations";
import { inviteStaff, listRoles, resendStaffInvitation, type IdentityAdmin } from "@/server/services/staff";
import { onboardTenant, platformContextFor, resendOwnerInvitation } from "@/server/services/platform";
import { createTestClinic, createUser, expectAppError } from "../helpers";

const APP = "https://app.mediva.rs";
const fakeIdp = (): IdentityAdmin => ({ async inviteUser() { return { userId: randomUUID() }; } });
const fakeResender = (fail = false) => {
  const sent: { email: string; redirectTo: string; data?: Record<string, string> }[] = [];
  const resender: InviteResender = {
    async resendInvite(email, redirectTo, data) {
      if (fail) throw new Error("mail down");
      sent.push({ email, redirectTo, data });
    },
  };
  return { resender, sent };
};

async function invitedStaff() {
  const C = await createTestClinic();
  const roles = await listRoles(C.owner);
  const email = `pozvan.${randomUUID().slice(0, 6)}@test.medora.local`;
  const { membership } = await inviteStaff(C.owner, { email, fullName: "Pozvana Sestra", roleIds: [roles.find((r) => r.key === "assistant")!.id] }, fakeIdp(), APP);
  return { C, membership, email };
}

describe("resending a staff invitation", () => {
  it("sends a new link to the invited person and records who did it", async () => {
    const { C, membership, email } = await invitedStaff();
    const { resender, sent } = fakeResender();
    await resendStaffInvitation(C.owner, membership.id, resender, APP);
    expect(sent).toEqual([{ email, redirectTo: `${APP}/auth/callback?next=/auth/set-password`, data: { full_name: "Pozvana Sestra" } }]);
    const log = await prisma.auditLog.findFirst({ where: { tenantId: C.tenantId, action: "staff.invite_resent", entityId: membership.id } });
    expect(log?.actorUserId).toBe(C.owner.userId);
  });

  it("refuses for someone who is already active", async () => {
    const C = await createTestClinic();
    await expectAppError(resendStaffInvitation(C.owner, C.owner.membershipId, fakeResender().resender, APP), "CONFLICT");
  });

  it("stops after a few repeats in a short time", async () => {
    const { C, membership } = await invitedStaff();
    const { resender, sent } = fakeResender();
    for (let i = 0; i < INVITE_RESENDS_PER_WINDOW; i++) await resendStaffInvitation(C.owner, membership.id, resender, APP);
    await expectAppError(resendStaffInvitation(C.owner, membership.id, resender, APP), "CONFLICT");
    expect(sent).toHaveLength(INVITE_RESENDS_PER_WINDOW);
  });

  it("needs the permission to manage staff, and only works inside the clinic", async () => {
    const { C, membership } = await invitedStaff();
    await expectAppError(resendStaffInvitation(C.receptionist, membership.id, fakeResender().resender, APP), "FORBIDDEN");
    const other = await createTestClinic();
    await expectAppError(resendStaffInvitation(other.owner, membership.id, fakeResender().resender, APP), "NOT_FOUND");
  });

  it("keeps the invitation and the login when the e-mail cannot be sent", async () => {
    const { C, membership, email } = await invitedStaff();
    await expect(resendStaffInvitation(C.owner, membership.id, fakeResender(true).resender, APP)).rejects.toThrow();
    expect(await prisma.membership.findUnique({ where: { id: membership.id } })).toMatchObject({ status: "invited" });
    expect(await prisma.user.count({ where: { email } })).toBe(1);
  });
});

describe("resending a clinic owner's invitation from the platform", () => {
  it("sends a new link to an owner who has not set a password, and logs it in the clinic history", async () => {
    const admin = await createUser("Platform Admin Invites");
    await prisma.user.update({ where: { id: admin.id }, data: { isPlatformAdmin: true } });
    const P = await platformContextFor(admin.id);
    const slug = `inv-${randomUUID().slice(0, 8)}`;
    const ownerEmail = `vlasnik.${randomUUID().slice(0, 6)}@test.medora.local`;
    const { tenant } = await onboardTenant(P, { name: "Ordinacija Pozivnica", slug, ownerEmail, ownerName: "Vlasnik Pozvani", timezone: "Europe/Belgrade", plan: "free", modules: [] }, fakeIdp(), APP);
    const owner = await prisma.membership.findFirstOrThrow({ where: { tenantId: tenant.id } });
    const { resender, sent } = fakeResender();
    await resendOwnerInvitation(P, tenant.id, owner.id, resender, APP);
    expect(sent.map((s) => s.email)).toEqual([ownerEmail]);
    expect(await prisma.auditLog.count({ where: { tenantId: tenant.id, action: "platform.owner_invite_resent" } })).toBe(1);
    await expectAppError(resendOwnerInvitation(P, randomUUID(), owner.id, resender, APP), "NOT_FOUND");
  });
});
