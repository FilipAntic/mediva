import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import type { TenantContext } from "@/server/auth/context";
import { tenantDb } from "@/server/db/tenant-db";
import { markGuideItemSeen, ONBOARDING_CHECKLIST_KEY } from "@/server/services/guide";
import { getOnboardingChecklist } from "@/server/services/subscription";
import { createTenant } from "@/server/services/tenants";
import { createUser, ctxFor } from "../helpers";

async function createSelfRegisteredClinic(): Promise<TenantContext> {
  const owner = await createUser("Vlasnik Samostalni");
  const tenant = await createTenant({
    name: "Samostalna ordinacija", slug: `s-${randomUUID().slice(0, 12)}`, origin: "self_signup",
    owner: { userId: owner.id, email: owner.email, fullName: owner.fullName, title: "dr", isProvider: true },
  });
  return ctxFor(owner.id, tenant.id);
}

async function addSecondOwner(owner: TenantContext): Promise<TenantContext> {
  const db = tenantDb(owner.tenantId);
  const user = await createUser("Drugi vlasnik");
  const role = await db.role.findFirstOrThrow({ where: { key: "owner" } });
  const membership = await db.membership.create({ data: { tenantId: owner.tenantId, userId: user.id, status: "active" } });
  await db.membershipRole.create({ data: { tenantId: owner.tenantId, membershipId: membership.id, roleId: role.id } });
  return ctxFor(user.id, owner.tenantId);
}

describe("onboarding checklist", () => {
  let owner: TenantContext;
  beforeEach(async () => { owner = await createSelfRegisteredClinic(); });

  it("is shown to the owner of a new self-registered clinic", async () => {
    expect((await getOnboardingChecklist(owner))?.map((step) => step.key)).toEqual(["clinic", "hours", "patient", "appointment", "team"]);
  });

  it("stays hidden for the member who hid it, and visible to a colleague", async () => {
    const colleague = await addSecondOwner(owner);
    await markGuideItemSeen(owner, ONBOARDING_CHECKLIST_KEY);
    expect(await getOnboardingChecklist(owner)).toBeNull();
    expect(await getOnboardingChecklist(colleague)).not.toBeNull();
  });

  it("is not shown in a support session", async () => {
    expect(await getOnboardingChecklist({ ...owner, support: { expiresAt: new Date(), reason: null } })).toBeNull();
  });
});
