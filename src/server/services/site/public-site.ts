import { SITE_COLORS, SITE_SLUG_RE, type SiteColor } from "@/lib/validation";
import type { WorkingHours } from "@/lib/validation";

/**
 * Pure rules for the clinic's public website: address names, the hours summary and what a published site shows.
 * No I/O here: the service passes the data in.
 */

/** Names that would collide with Mediva's own addresses or mislead visitors. */
export const RESERVED_SITE_SLUGS = new Set([
  "www", "app", "api", "admin", "mail", "email", "smtp", "medora", "mediva", "status", "blog", "help", "podrska", "support",
  "docs", "static", "assets", "cdn", "dev", "staging", "test", "demo", "login", "prijava", "platform", "sajt",
]);

export type SlugCheck = { isValid: true } | { isValid: false; reason: "format" | "reserved" };

export function checkSiteSlugFormat(slug: string): SlugCheck {
  if (!SITE_SLUG_RE.test(slug)) return { isValid: false, reason: "format" };
  if (RESERVED_SITE_SLUGS.has(slug)) return { isValid: false, reason: "reserved" };
  return { isValid: true };
}

/** A suggested address from the clinic's name: "Stomatološka ordinacija Osmeh" → "osmeh". */
export function suggestSiteSlug(clinicName: string): string {
  const generic = new Set(["stomatoloska", "ordinacija", "stomatologija", "dental", "studio", "centar", "klinika", "dr"]);
  const words = clinicName
    .normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "dj")
    .toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
  const meaningful = words.filter((w) => !generic.has(w));
  const slug = (meaningful.length ? meaningful : words).join("-").slice(0, 30).replace(/-+$/, "");
  return checkSiteSlugFormat(slug).isValid ? slug : "ordinacija";
}

const DAY_LABELS = ["Ponedeljak", "Utorak", "Sreda", "Četvrtak", "Petak", "Subota", "Nedelja"];

export interface HoursLine {
  days: string;
  time: string;
}

/** Consecutive days with the same hours become one line: "Ponedeljak – Petak · 09:00 – 17:00". */
export function summarizeWorkingHours(hours: WorkingHours): HoursLine[] {
  const perDay = DAY_LABELS.map((_, i) => {
    const slots = hours[String(i + 1) as keyof WorkingHours] ?? [];
    return slots.length ? slots.map((s) => `${s.start} – ${s.end}`).join(", ") : "Zatvoreno";
  });
  const lines: HoursLine[] = [];
  let start = 0;
  for (let i = 1; i <= perDay.length; i++) {
    if (i < perDay.length && perDay[i] === perDay[start]) continue;
    const days = start === i - 1 ? DAY_LABELS[start] : `${DAY_LABELS[start]} – ${DAY_LABELS[i - 1]}`;
    lines.push({ days, time: perDay[start] });
    start = i;
  }
  return lines;
}

export interface PublicSiteSource {
  slug: string;
  look: "svetao" | "klasican" | "topao";
  color: string;
  about: string | null;
  showHours: boolean;
  showServices: boolean;
  showPrices: boolean;
  showTeam: boolean;
  showRequestButton: boolean;
  hiddenCategories: string[];
  viberPhone: string | null;
  whatsappPhone: string | null;
  logoPhotoId: string | null;
  timezone: string;
  coverPhotoId: string | null;
  galleryPhotoIds: string[];
  clinicName: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  workingHours: WorkingHours | null;
  services: { name: string; category: string | null; pricePara: bigint | null }[];
  dentists: { name: string; photoId: string | null }[];
}

export interface PublicSite {
  slug: string;
  look: PublicSiteSource["look"];
  colorHex: string;
  clinicName: string;
  about: string | null;
  contact: {
    address: string | null;
    phone: string | null;
    email: string | null;
    /** International digits without "+" (381641234567), for viber:// and wa.me links. */
    viber: string | null;
    whatsapp: string | null;
  };
  hours: HoursLine[] | null;
  /** Raw weekly hours and the clinic's time zone, so the site can say "Otvoreno sada" live. */
  openingHours: { weekly: WorkingHours; timezone: string } | null;
  logo: string | null;
  /** The whole public price list, grouped by category; null when the clinic switched services off. */
  priceList: PriceCategory[] | null;
  dentists: { name: string; photo: string | null }[] | null;
  acceptsRequests: boolean;
  /** Paths on the website (/site-photos/<slug>/<photoId>); null/empty = the look's own picture. */
  coverPhoto: string | null;
  gallery: string[];
}

/** Where the website serves an uploaded photo (it fetches the bytes from the app and caches them). */
export const sitePhotoPath = (slug: string, photoId: string) => `/site-photos/${slug}/${photoId}`;

export interface PriceCategory {
  /** The category exactly as in the price list (what the clinic hides by). */
  key: string;
  name: string;
  /** In-page anchor on the price-list page. */
  anchor: string;
  /** Lowest price in the category ("od 2.500 RSD"), null when no service has a price. */
  fromPrice: string | null;
  items: { name: string; price: string }[];
}

export const UNCATEGORIZED = "Ostale usluge";
export const PRICE_ON_REQUEST = "Cena na upit";

/** Whole dinars, exact (integer division of para). */
export const formatRsd = (para: bigint) => `${new Intl.NumberFormat("sr-Latn-RS").format(para / BigInt(100))} RSD`;

/** "1 Pregledi" → "Pregledi": an optional leading number orders categories and is never shown. */
export const displayCategoryName = (category: string) => category.replace(/^\s*\d+[.)]?\s+/, "").trim() || UNCATEGORIZED;

const toAnchor = (name: string) =>
  name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "dj").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "usluge";

/**
 * Services grouped by price-list category (sorted by the category as written, so "1 …", "2 …" order them),
 * without categories the clinic hid. Prices are exact; a service without a price says so.
 */
export function groupPriceList(services: PublicSiteSource["services"], hiddenCategories: string[]): PriceCategory[] {
  const hidden = new Set(hiddenCategories);
  const byCategory = new Map<string, PublicSiteSource["services"]>();
  for (const s of services) {
    const key = s.category?.trim() || UNCATEGORIZED;
    if (hidden.has(key)) continue;
    byCategory.set(key, [...(byCategory.get(key) ?? []), s]);
  }
  return [...byCategory.entries()]
    .sort(([a], [b]) => (a === UNCATEGORIZED ? 1 : b === UNCATEGORIZED ? -1 : a.localeCompare(b, "sr", { numeric: true })))
    .map(([key, items]) => {
      const prices = items.map((i) => i.pricePara).filter((p): p is bigint => p !== null);
      const lowest = prices.length ? prices.reduce((min, p) => (p < min ? p : min)) : null;
      const name = displayCategoryName(key);
      return {
        key,
        name,
        anchor: toAnchor(name),
        fromPrice: lowest === null ? null : `od ${formatRsd(lowest)}`,
        items: items.map((i) => ({ name: i.name, price: i.pricePara === null ? PRICE_ON_REQUEST : formatRsd(i.pricePara) })),
      };
    });
}

const SERBIA_COUNTRY_CODE = "381";

/**
 * A phone number as international digits for chat links: "064 123 4567" → "381641234567",
 * "+381 64…" / "00381 64…" kept. Null when it is not a plausible number.
 */
export function toInternationalDigits(phone: string | null): string | null {
  if (!phone) return null;
  const trimmed = phone.trim();
  let digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) { /* already international */ }
  else if (digits.startsWith("00")) digits = digits.slice(2);
  else if (digits.startsWith("0")) digits = SERBIA_COUNTRY_CODE + digits.slice(1);
  return digits.length >= 8 && digits.length <= 15 ? digits : null;
}

/** What a visitor sees. Anything the clinic switched off is null, never sent. */
export function composePublicSite(src: PublicSiteSource): PublicSite {
  const colorHex = SITE_COLORS[src.color as SiteColor] ?? SITE_COLORS.teal;
  return {
    slug: src.slug,
    look: src.look,
    colorHex,
    clinicName: src.clinicName,
    about: src.about,
    contact: {
      address: src.address, phone: src.phone, email: src.email,
      viber: toInternationalDigits(src.viberPhone), whatsapp: toInternationalDigits(src.whatsappPhone),
    },
    hours: src.showHours && src.workingHours ? summarizeWorkingHours(src.workingHours) : null,
    openingHours: src.showHours && src.workingHours ? { weekly: src.workingHours, timezone: src.timezone } : null,
    logo: src.logoPhotoId ? sitePhotoPath(src.slug, src.logoPhotoId) : null,
    priceList: src.showServices
      ? groupPriceList(src.showPrices ? src.services : src.services.map((s) => ({ ...s, pricePara: null })), src.hiddenCategories)
      : null,
    dentists: src.showTeam ? src.dentists.map((d) => ({ name: d.name, photo: d.photoId ? sitePhotoPath(src.slug, d.photoId) : null })) : null,
    acceptsRequests: src.showRequestButton,
    coverPhoto: src.coverPhotoId ? sitePhotoPath(src.slug, src.coverPhotoId) : null,
    gallery: src.galleryPhotoIds.map((id) => sitePhotoPath(src.slug, id)),
  };
}
