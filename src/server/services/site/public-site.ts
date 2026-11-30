import { SITE_COLORS, SITE_SLUG_RE, type SiteColor } from "@/lib/validation";
import type { WorkingHours } from "@/lib/validation";

/**
 * Pure rules for the clinic's public website: address names, the hours summary and what a published site shows.
 * No I/O here: the service passes the data in.
 */

/** Names that would collide with MEDORA's own addresses or mislead visitors. */
export const RESERVED_SITE_SLUGS = new Set([
  "www", "app", "api", "admin", "mail", "email", "smtp", "medora", "status", "blog", "help", "podrska", "support",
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
  contact: { address: string | null; phone: string | null; email: string | null };
  hours: HoursLine[] | null;
  services: { name: string; price: string | null }[] | null;
  dentists: { name: string; photo: string | null }[] | null;
  acceptsRequests: boolean;
  /** Paths on the website (/site-photos/<slug>/<photoId>); null/empty = the look's own picture. */
  coverPhoto: string | null;
  gallery: string[];
}

export const MAX_PUBLIC_SERVICES = 12;
/** Where the website serves an uploaded photo (it fetches the bytes from the app and caches them). */
export const sitePhotoPath = (slug: string, photoId: string) => `/site-photos/${slug}/${photoId}`;

/** Whole dinars, exact (integer division of para; a price list shows "od" amounts without para). */
const formatPriceRsd = (para: bigint) =>
  `od ${new Intl.NumberFormat("sr-Latn-RS").format(para / BigInt(100))} RSD`;

/** What a visitor sees. Anything the clinic switched off is null, never sent. */
export function composePublicSite(src: PublicSiteSource): PublicSite {
  const colorHex = SITE_COLORS[src.color as SiteColor] ?? SITE_COLORS.teal;
  return {
    slug: src.slug,
    look: src.look,
    colorHex,
    clinicName: src.clinicName,
    about: src.about,
    contact: { address: src.address, phone: src.phone, email: src.email },
    hours: src.showHours && src.workingHours ? summarizeWorkingHours(src.workingHours) : null,
    services: src.showServices
      ? src.services.slice(0, MAX_PUBLIC_SERVICES).map((s) => ({
          name: s.name,
          price: src.showPrices && s.pricePara !== null ? formatPriceRsd(s.pricePara) : null,
        }))
      : null,
    dentists: src.showTeam ? src.dentists.map((d) => ({ name: d.name, photo: d.photoId ? sitePhotoPath(src.slug, d.photoId) : null })) : null,
    acceptsRequests: src.showRequestButton,
    coverPhoto: src.coverPhotoId ? sitePhotoPath(src.slug, src.coverPhotoId) : null,
    gallery: src.galleryPhotoIds.map((id) => sitePhotoPath(src.slug, id)),
  };
}
