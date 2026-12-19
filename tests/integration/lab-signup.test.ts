import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import { getSignupVertical, registerClinic, startSignup } from "@/server/services/signup";
import { getOnboardingChecklist } from "@/server/services/subscription";
import { getLabCatalog, saveLabTestType } from "@/server/services/lab/catalog";
import { createLabProtocol, getLabProtocol } from "@/server/services/lab/protocols";
import { markLabAnalysisDone, saveLabResult } from "@/server/services/lab/results";
import { createPatient } from "@/server/services/patients";
import type { TenantContext } from "@/server/auth/context";
import { createUser, ctxFor, expectAppError, patientInput } from "../helpers";

const OPTS = { enabled: true, termsVersion: "v1" };
const labForm = { vertical: "laboratory", clinicName: "Mikro Lab", city: "Niš", acceptTerms: "on" };
/** A random hour far from other tests, so the hourly account cap is not shared. */
const isolatedNow = () => new Date(Date.UTC(2200, 0, 1) + Math.floor(Math.random() * 500_000) * 3_600_000);

async function signUp(vertical?: string) {
  const email = `lab-${randomUUID().slice(0, 8)}@test.medora.local`;
  const idp = { inviteUser: async () => ({ userId: randomUUID() }) };
  await startSignup({ fullName: "Vlasnik", email, ...(vertical ? { vertical } : {}) }, { idp, appUrl: "", enabled: true, now: isolatedNow() });
  return prisma.user.findUniqueOrThrow({ where: { email } });
}

describe("a laboratory registering on its own", () => {
  it("gets a working laboratory on Free, with catalogs and no prices", async () => {
    const owner = await createUser("Vlasnik Mikro");

    const tenant = await registerClinic(owner.id, labForm, OPTS);

    const ctx = await ctxFor(owner.id, tenant.id);
    expect(ctx.vertical).toBe("laboratory");
    expect(ctx.plan).toBe("free");
    expect(ctx.permissions.has("lab.catalog")).toBe(true);
    const tests = await prisma.labTestType.findMany({ where: { tenantId: tenant.id } });
    expect(tests.length).toBeGreaterThan(0);
    expect(tests.every((t) => t.price === null)).toBe(true);
  });

  it("names its location after the town, because the name is printed on results", async () => {
    const owner = await createUser("Vlasnik Lokacije");

    const tenant = await registerClinic(owner.id, labForm, OPTS);

    expect((await prisma.location.findFirstOrThrow({ where: { tenantId: tenant.id } })).name).toBe("Niš");
  });

  it("gets no dentist, even when the form says so", async () => {
    const owner = await createUser("Vlasnik Bez Stolice");

    const tenant = await registerClinic(owner.id, { ...labForm, isProvider: "on", title: "dr" }, OPTS);

    expect(await prisma.provider.count({ where: { tenantId: tenant.id } })).toBe(0);
  });

  it("cannot choose a kind of institution that is not offered", async () => {
    const owner = await createUser("Vlasnik Nepoznato");

    await expectAppError(registerClinic(owner.id, { ...labForm, vertical: "physiotherapy" }, OPTS), "VALIDATION");
  });
});

describe("first steps of a new laboratory", () => {
  const doneSteps = async (ctx: TenantContext) => (await getOnboardingChecklist(ctx))?.filter((s) => s.done).map((s) => s.key);

  it("follow the work from prices to the first finished result", async () => {
    const owner = await createUser("Vlasnik Prvi Koraci");
    const tenant = await registerClinic(owner.id, labForm, OPTS);
    const ctx = await ctxFor(owner.id, tenant.id);
    expect((await getOnboardingChecklist(ctx))?.map((s) => s.key)).toEqual(["laboratory", "prices", "patient", "protocol", "result"]);
    expect(await doneSteps(ctx)).toEqual(["laboratory"]);

    const urine = (await getLabCatalog(ctx)).testTypes.find((t) => t.code === "URINOKULTURA")!;
    await saveLabTestType(ctx, urine.id, { name: urine.name, groupName: urine.groupName, price: "1000", active: "on" });
    const patient = await createPatient(ctx, patientInput());
    const { id } = await createLabProtocol(ctx, { patientId: patient.id, testTypeIds: [urine.id] });
    expect(await doneSteps(ctx)).toEqual(["laboratory", "prices", "patient", "protocol"]);

    const [analysis] = (await getLabProtocol(ctx, id)).analyses;
    await saveLabResult(ctx, analysis.id, { result: "negative", comment: "Sterilan." });
    await markLabAnalysisDone(ctx, analysis.id);
    expect(await getOnboardingChecklist(ctx)).toBeNull();
  });
});

describe("the kind of institution chosen at sign-up", () => {
  it("is remembered for the next step", async () => {
    expect(await getSignupVertical((await signUp("laboratory")).id)).toBe("laboratory");
  });

  it("is a dental clinic when nothing was chosen", async () => {
    expect(await getSignupVertical((await signUp()).id)).toBe("dental");
    expect(await getSignupVertical(randomUUID())).toBe("dental");
  });
});
