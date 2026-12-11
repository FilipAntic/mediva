import { prisma } from "../../db/client";
import { tenantDb } from "../../db/tenant-db";
import { assertPermission, planFeatureLocked, type TenantContext } from "../../auth/context";
import { audit, auditSystem } from "../../audit";
import { AppError, conflict, forbidden, notFound, validationError } from "../../errors";
import { parseInput } from "../../validate";
import { siteRequestSchema, siteSettingsSchema, type WorkingHours } from "@/lib/validation";
import { moduleStates } from "../../modules";
import { subscriptionEntitlements } from "../../plans";
import { toPara } from "@/lib/money";
import { env } from "../../env";
import { createResendMailer, mailerConfigFromEnv, type Mailer } from "../../email/mailer";
import { siteRequestEmail } from "../../email/templates";
import { checkSiteSlugFormat, composePublicSite, displayCategoryName, suggestSiteSlug, UNCATEGORIZED, type PublicSite, type PublicSiteSource } from "./public-site";

/**
 * The clinic's public website. Clinic side: set it up, publish, hide, handle appointment requests.
 * Public side: the published site and the "Zatražite termin" form, served to the website app through the
 * secured /api/public/sites endpoints. Only public data ever leaves here.
 */

/** Refreshes the public website's cache for one site (injected; the real one calls the website app). */
export type SiteCacheRefresher = (slug: string) => Promise<void>;

export const SITE_REQUEST_LIMITS = { perIpPerHour: 5 };

export function assertCanManageSite(ctx: TenantContext) {
  assertPermission(ctx, "clinic.settings.manage");
  if (ctx.modules.has("website")) return;
  if (ctx.lockedModules.has("website")) throw planFeatureLocked("website", ctx.plan);
  throw forbidden("Sajt ordinacije nije uključen za ovu ordinaciju.");
}

export type SlugAvailability = { isAvailable: true } | { isAvailable: false; reason: "format" | "reserved" | "taken" };

export async function checkSlugAvailability(ctx: TenantContext, slug: string): Promise<SlugAvailability> {
  assertCanManageSite(ctx);
  const format = checkSiteSlugFormat(slug);
  if (!format.isValid) return { isAvailable: false, reason: format.reason };
  const owner = await prisma.clinicSite.findUnique({ where: { slug }, select: { tenantId: true } });
  if (owner && owner.tenantId !== ctx.tenantId) return { isAvailable: false, reason: "taken" };
  return { isAvailable: true };
}

/** Everything the setup screens need: the site (or a suggestion), what will be filled in, recent requests. */
export async function getSiteSetup(ctx: TenantContext) {
  assertCanManageSite(ctx);
  const db = tenantDb(ctx.tenantId);
  const [site, services, dentistList, primary, requests] = await Promise.all([
    db.clinicSite.findUnique({ where: { tenantId: ctx.tenantId } }),
    db.procedure.groupBy({ by: ["category"], where: { active: true }, _count: { _all: true }, orderBy: { category: "asc" } }),
    db.provider.findMany({ where: { active: true }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true } }),
    db.location.findFirst({ where: { isPrimary: true }, select: { address: true, phone: true } }),
    db.siteRequest.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  return {
    site,
    suggestedSlug: suggestSiteSlug(ctx.tenantName),
    dentists: dentistList,
    priceCategories: services.map((c) => ({ key: c.category?.trim() || UNCATEGORIZED, name: displayCategoryName(c.category ?? ""), count: c._count._all })),
    filledFromApp: { services: services.reduce((n, c) => n + c._count._all, 0), dentists: dentistList.length, hasAddress: !!primary?.address, hasPhone: !!primary?.phone },
    requests,
  };
}

export async function saveSiteSettings(ctx: TenantContext, raw: unknown) {
  assertCanManageSite(ctx);
  const input = parseInput(siteSettingsSchema, raw);
  const availability = await checkSlugAvailability(ctx, input.slug);
  if (!availability.isAvailable) throw validationError({ slug: SLUG_MESSAGES[availability.reason] });
  const data = { ...input, updatedById: ctx.userId };
  try {
    const site = await tenantDb(ctx.tenantId).$transaction(async (tx) => {
      const saved = await tx.clinicSite.upsert({ where: { tenantId: ctx.tenantId }, create: { tenantId: ctx.tenantId, ...data }, update: data });
      await audit(ctx, { action: "site.saved", entityType: "ClinicSite", entityId: ctx.tenantId, metadata: { slug: input.slug, look: input.look } }, tx);
      return saved;
    });
    return site;
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") throw validationError({ slug: SLUG_MESSAGES.taken });
    throw e;
  }
}

const SLUG_MESSAGES = {
  format: "Adresa mora imati 3–30 znakova: mala slova, brojevi i crtica (ne na početku ni kraju).",
  reserved: "Ova adresa je rezervisana. Izaberite drugu.",
  taken: "Ova adresa je zauzeta. Izaberite drugu.",
} as const;

/** Publish (or republish). The page cache is refreshed; if that fails the site is still published and shows up within minutes. */
export async function publishSite(ctx: TenantContext, refreshCache: SiteCacheRefresher) {
  return setSiteStatus(ctx, "published", refreshCache);
}

export async function hideSite(ctx: TenantContext, refreshCache: SiteCacheRefresher) {
  return setSiteStatus(ctx, "hidden", refreshCache);
}

async function setSiteStatus(ctx: TenantContext, status: "published" | "hidden", refreshCache: SiteCacheRefresher) {
  assertCanManageSite(ctx);
  const db = tenantDb(ctx.tenantId);
  const site = await db.clinicSite.findUnique({ where: { tenantId: ctx.tenantId } });
  if (!site) throw notFound("Sajt još nije podešen.");
  await db.$transaction(async (tx) => {
    await tx.clinicSite.update({
      where: { tenantId: ctx.tenantId },
      data: { status, ...(status === "published" ? { publishedAt: new Date() } : {}), updatedById: ctx.userId },
    });
    await audit(ctx, { action: status === "published" ? "site.published" : "site.hidden", entityType: "ClinicSite", entityId: ctx.tenantId, metadata: { slug: site.slug } }, tx);
  });
  let isCacheRefreshed = true;
  try {
    await refreshCache(site.slug);
  } catch {
    isCacheRefreshed = false;
    console.warn("[site] cache refresh failed; the site updates when its cache expires", { slug: site.slug });
  }
  return { slug: site.slug, isCacheRefreshed };
}

/** After a photo change: if the site is live, let the website show it right away. */
export async function refreshSiteIfPublished(ctx: TenantContext, refreshCache: SiteCacheRefresher) {
  assertCanManageSite(ctx);
  const site = await tenantDb(ctx.tenantId).clinicSite.findUnique({ where: { tenantId: ctx.tenantId }, select: { slug: true, status: true } });
  if (site?.status !== "published") return;
  try {
    await refreshCache(site.slug);
  } catch {
    console.warn("[site] cache refresh failed; the site updates when its cache expires", { slug: site.slug });
  }
}

export async function markSiteRequestHandled(ctx: TenantContext, requestId: string) {
  assertCanManageSite(ctx);
  const db = tenantDb(ctx.tenantId);
  const request = await db.siteRequest.findUnique({ where: { id: requestId }, select: { status: true } });
  if (!request) throw notFound("Zahtev nije pronađen.");
  if (request.status === "handled") throw conflict("Zahtev je već obrađen.");
  await db.$transaction(async (tx) => {
    await tx.siteRequest.update({ where: { id: requestId }, data: { status: "handled", handledAt: new Date(), handledById: ctx.userId } });
    await audit(ctx, { action: "site.request_handled", entityType: "SiteRequest", entityId: requestId }, tx);
  });
}

// ── Public side (no clinic session; called by the website app with a shared secret) ─────────────────

/** A published site of a clinic whose plan includes the website, or null (unknown, hidden, draft, plan lapsed). */
export async function findLiveSite(slug: string) {
  const site = await prisma.clinicSite.findUnique({
    where: { slug },
    include: { tenant: { select: { name: true, status: true, vertical: true, modules: true, subscription: true } } },
  });
  if (!site || site.status !== "published" || site.tenant.status !== "active") return null;
  const entitled = subscriptionEntitlements(site.tenant.subscription).modules;
  const isWebsiteActive = moduleStates(site.tenant.vertical, site.tenant.modules, entitled).some((m) => m.module === "website" && m.active);
  return isWebsiteActive ? site : null;
}

type SiteSettings = Pick<PublicSiteSource, "slug" | "look" | "color" | "about" | "showHours" | "showServices" | "showPrices" | "showTeam" | "showRequestButton" | "hiddenCategories" | "viberPhone" | "whatsappPhone">;

/** The clinic's public data (contact, hours, price list, dentists): the only clinic data a site ever shows. */
async function loadPublicSource(tenantId: string, clinicName: string, settings: SiteSettings): Promise<PublicSiteSource> {
  const db = tenantDb(tenantId);
  const [clinic, primary, procedures, providers, photos] = await Promise.all([
    db.tenantSettings.findUnique({ where: { tenantId }, select: { address: true, phone: true, email: true, timezone: true } }),
    db.location.findFirst({ where: { isPrimary: true }, select: { address: true, phone: true, workingHours: true } }),
    db.procedure.findMany({ where: { active: true }, orderBy: [{ category: "asc" }, { name: "asc" }], select: { name: true, category: true, defaultPrice: true } }),
    db.provider.findMany({ where: { active: true }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true } }),
    db.sitePhoto.findMany({ where: { status: "ready" }, orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }], select: { id: true, kind: true, providerId: true } }),
  ]);
  const dentistPhoto = new Map(photos.filter((p) => p.kind === "dentist").map((p) => [p.providerId, p.id]));
  return {
    ...settings,
    clinicName,
    address: primary?.address ?? clinic?.address ?? null,
    phone: primary?.phone ?? clinic?.phone ?? null,
    email: clinic?.email ?? null,
    timezone: clinic?.timezone ?? "Europe/Belgrade",
    logoPhotoId: photos.find((p) => p.kind === "logo")?.id ?? null,
    workingHours: (primary?.workingHours as WorkingHours | undefined) ?? null,
    services: procedures.map((p) => ({ name: p.name, category: p.category, pricePara: p.defaultPrice === null ? null : toPara(p.defaultPrice) })),
    dentists: providers.map((p) => ({ name: p.displayName, photoId: dentistPhoto.get(p.id) ?? null })),
    coverPhotoId: photos.find((p) => p.kind === "cover")?.id ?? null,
    galleryPhotoIds: photos.filter((p) => p.kind === "gallery").map((p) => p.id),
  };
}

const pickSettings = (site: SiteSettings): SiteSettings => ({
  slug: site.slug, look: site.look, color: site.color, about: site.about, showHours: site.showHours,
  showServices: site.showServices, showPrices: site.showPrices, showTeam: site.showTeam, showRequestButton: site.showRequestButton,
  hiddenCategories: site.hiddenCategories,
  viberPhone: site.viberPhone, whatsappPhone: site.whatsappPhone,
});

export async function getPublishedSite(slug: string): Promise<PublicSite | null> {
  const site = await findLiveSite(slug);
  if (!site) return null;
  return composePublicSite(await loadPublicSource(site.tenantId, site.tenant.name, pickSettings(site)));
}

/**
 * Everything a site could show, with every section switched on: the setup screens hide sections locally as the
 * owner flips switches, so the preview never waits for the server.
 */
export async function getSitePreview(ctx: TenantContext): Promise<PublicSite> {
  assertCanManageSite(ctx);
  const everything: SiteSettings = {
    slug: suggestSiteSlug(ctx.tenantName), look: "svetao", color: "teal", about: null,
    showHours: true, showServices: true, showPrices: true, showTeam: true, showRequestButton: true,
    hiddenCategories: [], viberPhone: null, whatsappPhone: null,
  };
  return composePublicSite(await loadPublicSource(ctx.tenantId, ctx.tenantName, everything));
}

/** Where the clinic sees and handles website requests. */
const SITE_REQUESTS_PATH = "/settings/site";

export interface SiteRequestOptions {
  /** SHA-256 of the visitor IP (rate limiting); null when unknown. */
  ipHash: string | null;
  now?: Date;
  /** Sends the "new request" e-mail; defaults to Resend from the environment (not configured = no e-mail). */
  mailer?: Mailer;
}

/**
 * "Zatražite termin": stores the request, notifies the owner and reception in the app and by e-mail.
 * Rate limited per visitor IP hash. The e-mail carries no patient data and never fails the request.
 */
export async function createSiteRequest(slug: string, raw: unknown, visitor: SiteRequestOptions) {
  const site = await findLiveSite(slug);
  if (!site || !site.showRequestButton) throw notFound("Sajt nije pronađen.");
  const input = parseInput(siteRequestSchema, raw);
  const now = visitor.now ?? new Date();
  if (visitor.ipHash) {
    const recent = await prisma.siteRequest.count({ where: { ipHash: visitor.ipHash, createdAt: { gte: new Date(now.getTime() - 3_600_000) } } });
    if (recent >= SITE_REQUEST_LIMITS.perIpPerHour) throw new AppError("CONFLICT", "RATE_LIMITED");
  }
  const db = tenantDb(site.tenantId);
  const recipients = await db.membership.findMany({
    where: { status: "active", roles: { some: { role: { key: { in: ["owner", "receptionist"] } } } } },
    select: { id: true, user: { select: { email: true } } },
  });
  const request = await db.$transaction(async (tx) => {
    const created = await tx.siteRequest.create({ data: { tenantId: site.tenantId, ...input, ipHash: visitor.ipHash } });
    if (recipients.length) {
      await tx.notification.createMany({
        data: recipients.map((r) => ({
          tenantId: site.tenantId, recipientMembershipId: r.id, kind: "site.request",
          title: "Novi zahtev za termin sa sajta", body: "Pozovite pacijenta i dogovorite termin.", link: SITE_REQUESTS_PATH,
        })),
      });
    }
    return created;
  });
  // No personal data in the audit log.
  await auditSystem({ action: "site.request_received", tenantId: site.tenantId, entityType: "SiteRequest", entityId: request.id });
  await emailSiteRequest(visitor.mailer ?? createResendMailer(mailerConfigFromEnv()), {
    recipients: recipients.map((r) => r.user.email), clinicName: site.tenant.name, requestId: request.id,
  });
  return { id: request.id };
}

/** Best effort: the request is already saved and shown in the app, so a failed e-mail is logged, not thrown. */
async function emailSiteRequest(mailer: Mailer, input: { recipients: string[]; clinicName: string; requestId: string }) {
  if (!mailer.isConfigured() || input.recipients.length === 0) return;
  const content = siteRequestEmail({ clinicName: input.clinicName, url: `${env.appUrl}${SITE_REQUESTS_PATH}` });
  const results = await Promise.allSettled(input.recipients.map((to) => mailer.send(to, content)));
  const failed = results.filter((r) => r.status === "rejected").length;
  if (failed > 0) console.error("[email] site request e-mail failed", { requestId: input.requestId, failed, total: results.length });
}
