import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { prisma } from "@/server/db/client";
import {
  checkSlugAvailability, createSiteRequest, getPublishedSite, getSitePreview, getSiteSetup, hideSite, markSiteRequestHandled,
  publishSite, saveSiteSettings, SITE_REQUEST_LIMITS,
} from "@/server/services/site/site";
import { createPatient } from "@/server/services/patients";
import type { Mailer } from "@/server/email/mailer";
import type { EmailContent } from "@/server/email/templates";
import { createFreeClinic, createTestClinic, ctxFor, expectAppError, patientInput } from "../helpers";

const settings = (over: Record<string, unknown> = {}) => ({
  slug: `s-${randomUUID().slice(0, 8)}`, look: "svetao", color: "teal", about: "Porodična ordinacija u centru.",
  showHours: "on", showServices: "on", showTeam: "on", showRequestButton: "on", ...over,
});
const refreshed: string[] = [];
const fakeMailer = (behavior: "ok" | "fail" | "off" = "ok") => {
  const sent: { to: string; content: EmailContent }[] = [];
  const mailer: Mailer = {
    isConfigured: () => behavior !== "off",
    send: async (to, content) => {
      if (behavior === "fail") throw new Error("smtp down");
      sent.push({ to, content });
    },
  };
  return { mailer, sent };
};
const publishedSite = async () => {
  const C = await createTestClinic();
  const s = settings();
  await saveSiteSettings(C.owner, s);
  await publishSite(C.owner, refresh);
  return { C, slug: s.slug as string };
};
const emailOf = async (userId: string) => (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).email;
const refresh = async (slug: string) => { refreshed.push(slug); };

describe("clinic website — setup", () => {
  it("is a Pro feature: a Free clinic gets a plan prompt", async () => {
    const F = await createFreeClinic();
    const err = await expectAppError(getSiteSetup(F.owner), "PLAN_LIMIT");
    expect(err.details).toMatchObject({ feature: "website" });
  });

  it("only people who manage the clinic can set it up", async () => {
    const C = await createTestClinic();
    await expectAppError(getSiteSetup(C.receptionist), "FORBIDDEN");
  });

  it("suggests an address from the clinic name and reports what will be filled in from the app", async () => {
    const C = await createTestClinic("Stomatološka ordinacija Bela Rada");
    const setup = await getSiteSetup(C.owner);
    expect(setup.site).toBeNull();
    expect(setup.suggestedSlug).toBe("bela-rada");
    expect(setup.filledFromApp.services).toBeGreaterThan(0);
    expect(setup.filledFromApp.dentists).toBe(2);
  });

  it("previews every section with the clinic's real public data, even before anything is saved", async () => {
    const C = await createTestClinic("Ordinacija Pregled");
    const preview = await getSitePreview(C.owner);
    expect(preview.clinicName).toBe("Ordinacija Pregled");
    expect(preview.hours).not.toBeNull();
    expect(preview.dentists).toHaveLength(2);
    expect(preview.priceList?.length).toBeGreaterThan(0);
    const F = await createFreeClinic();
    await expectAppError(getSitePreview(F.owner), "PLAN_LIMIT");
  });

  it("rejects reserved, malformed and taken addresses", async () => {
    const A = await createTestClinic();
    const B = await createTestClinic();
    expect(await checkSlugAvailability(A.owner, "admin")).toEqual({ isAvailable: false, reason: "reserved" });
    expect(await checkSlugAvailability(A.owner, "-x")).toEqual({ isAvailable: false, reason: "format" });
    const s = settings();
    await saveSiteSettings(A.owner, s);
    expect(await checkSlugAvailability(A.owner, s.slug as string)).toEqual({ isAvailable: true }); // its own
    expect(await checkSlugAvailability(B.owner, s.slug as string)).toEqual({ isAvailable: false, reason: "taken" });
    const err = await expectAppError(saveSiteSettings(B.owner, settings({ slug: s.slug })), "VALIDATION");
    expect(err.fieldErrors?.slug).toBeTruthy();
    await expectAppError(saveSiteSettings(A.owner, settings({ slug: "www" })), "VALIDATION");
  });
});

describe("clinic website — public site", () => {
  it("is not served before publishing, is served after, and disappears when hidden", async () => {
    const C = await createTestClinic();
    const s = settings();
    await saveSiteSettings(C.owner, s);
    expect(await getPublishedSite(s.slug as string)).toBeNull();
    const r = await publishSite(C.owner, refresh);
    expect(r).toEqual({ slug: s.slug, isCacheRefreshed: true });
    expect(refreshed).toContain(s.slug);
    expect(await getPublishedSite(s.slug as string)).not.toBeNull();
    await hideSite(C.owner, refresh);
    expect(await getPublishedSite(s.slug as string)).toBeNull();
  });

  it("contains only public data and respects the clinic's switches", async () => {
    const C = await createTestClinic("Ordinacija Javni Podaci");
    await createPatient(C.owner, patientInput({ firstName: "Tajna", lastName: "Pacijentkinja" }));
    const s = settings({ showPrices: "", showTeam: "" });
    await saveSiteSettings(C.owner, s);
    await publishSite(C.owner, refresh);
    const site = (await getPublishedSite(s.slug as string))!;
    expect(site.clinicName).toBe("Ordinacija Javni Podaci");
    expect(site.hours?.length).toBeGreaterThan(0);
    expect(site.priceList?.flatMap((c) => c.items).every((x) => x.price === "Cena na upit")).toBe(true); // prices switched off
    expect(site.dentists).toBeNull();
    expect(JSON.stringify(site)).not.toContain("Pacijentkinja");
  });

  it("goes offline when the plan no longer includes it, and keeps the settings", async () => {
    const C = await createTestClinic();
    const s = settings();
    await saveSiteSettings(C.owner, s);
    await publishSite(C.owner, refresh);
    await prisma.subscription.update({ where: { tenantId: C.tenantId }, data: { plan: "free" } });
    expect(await getPublishedSite(s.slug as string)).toBeNull();
    expect(await prisma.clinicSite.findUnique({ where: { tenantId: C.tenantId } })).not.toBeNull();
  });

  it("stays published when the cache refresh fails", async () => {
    const C = await createTestClinic();
    const s = settings();
    await saveSiteSettings(C.owner, s);
    const r = await publishSite(C.owner, async () => { throw new Error("website unreachable"); });
    expect(r.isCacheRefreshed).toBe(false);
    expect(await getPublishedSite(s.slug as string)).not.toBeNull();
  });
});

describe("clinic website — appointment requests", () => {
  it("stores a request, notifies owner and reception, and can be marked handled", async () => {
    const C = await createTestClinic();
    const s = settings();
    await saveSiteSettings(C.owner, s);
    await publishSite(C.owner, refresh);
    const { id } = await createSiteRequest(s.slug as string, { name: "Petar Petrović", phone: "064 111 2233", preferredTime: "morning" }, { ipHash: null });
    const notes = await prisma.notification.findMany({ where: { tenantId: C.tenantId, kind: "site.request" } });
    expect(notes.length).toBe(2); // owner + receptionist
    const log = await prisma.auditLog.findFirst({ where: { tenantId: C.tenantId, action: "site.request_received" } });
    expect(JSON.stringify(log)).not.toContain("Petar");
    await markSiteRequestHandled(C.owner, id);
    await expectAppError(markSiteRequestHandled(C.owner, id), "CONFLICT");
    const other = await createTestClinic();
    await expectAppError(markSiteRequestHandled(other.owner, id), "NOT_FOUND");
  });

  it("e-mails the owner and reception, not dentists, without the visitor's name or phone", async () => {
    const { C, slug } = await publishedSite();
    const { mailer, sent } = fakeMailer();
    await createSiteRequest(slug, { name: "Petar Petrović", phone: "064 111 2233" }, { ipHash: null, mailer });
    expect(sent.map((m) => m.to).sort()).toEqual([await emailOf(C.owner.userId), await emailOf(C.receptionist.userId)].sort());
    expect(sent[0].content.subject).toBe("Novi zahtev za termin sa sajta");
    expect(JSON.stringify(sent)).not.toMatch(/Petar|064 111 2233/);
  });

  it("keeps the request when the e-mail cannot be sent", async () => {
    const { C, slug } = await publishedSite();
    const { id } = await createSiteRequest(slug, { name: "Ana", phone: "064 222 3344" }, { ipHash: null, mailer: fakeMailer("fail").mailer });
    expect(await prisma.siteRequest.count({ where: { id, tenantId: C.tenantId } })).toBe(1);
  });

  it("sends no e-mail when e-mail is not configured", async () => {
    const { slug } = await publishedSite();
    const { mailer, sent } = fakeMailer("off");
    await createSiteRequest(slug, { name: "Ana", phone: "064 222 3344" }, { ipHash: null, mailer });
    expect(sent).toHaveLength(0);
  });

  it("validates input, refuses when the button is off, and limits requests per visitor", async () => {
    const C = await createTestClinic();
    const s = settings();
    await saveSiteSettings(C.owner, s);
    await publishSite(C.owner, refresh);
    await expectAppError(createSiteRequest(s.slug as string, { name: "", phone: "abc" }, { ipHash: null }), "VALIDATION");
    const ipHash = randomUUID().replace(/-/g, "");
    for (let i = 0; i < SITE_REQUEST_LIMITS.perIpPerHour; i++) {
      await createSiteRequest(s.slug as string, { name: `Osoba ${i}`, phone: "064 000 0000" }, { ipHash });
    }
    await expectAppError(createSiteRequest(s.slug as string, { name: "Još", phone: "064 000 0000" }, { ipHash }), "CONFLICT");
    await saveSiteSettings(await ctxFor(C.owner.userId, C.tenantId), settings({ slug: s.slug, showRequestButton: "" }));
    await expectAppError(createSiteRequest(s.slug as string, { name: "X", phone: "064 000 0000" }, { ipHash: null }), "NOT_FOUND");
    await expectAppError(createSiteRequest("ne-postoji-xyz", { name: "X", phone: "064 000 0000" }, { ipHash: null }), "NOT_FOUND");
  });
});
