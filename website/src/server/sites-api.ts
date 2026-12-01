import "server-only";

/** The public data of a published clinic site, exactly as the clinic app's /api/public/sites/<slug> returns it. */
/** Monday = "1" … Sunday = "7"; each day a list of HH:mm intervals (empty = closed). */
export type WeeklyHours = Partial<Record<"1" | "2" | "3" | "4" | "5" | "6" | "7", { start: string; end: string }[]>>;

export interface PublicSite {
  slug: string;
  look: "svetao" | "klasican" | "topao";
  colorHex: string;
  clinicName: string;
  about: string | null;
  contact: { address: string | null; phone: string | null; email: string | null; viber: string | null; whatsapp: string | null };
  openingHours: { weekly: WeeklyHours; timezone: string } | null;
  logo: string | null;
  hours: { days: string; time: string }[] | null;
  priceList: { key: string; name: string; anchor: string; fromPrice: string | null; items: { name: string; price: string }[] }[] | null;
  dentists: { name: string; photo: string | null }[] | null;
  acceptsRequests: boolean;
  /** Paths under /sites/ served by this app; null/empty = the look's own stand-in picture. */
  coverPhoto: string | null;
  gallery: string[];
}

/** Cached for a few minutes; the clinic app refreshes a site right away when it is published or hidden. */
export const SITE_CACHE_SECONDS = 300;
export const siteCacheTag = (slug: string) => `site:${slug}`;

function sitesApi() {
  const url = process.env.SITES_API_URL?.replace(/\/$/, "");
  const secret = process.env.SITES_API_SECRET;
  return url && secret ? { url, secret } : null;
}

export const isSitesApiConfigured = () => sitesApi() !== null;

/** null = no such published site. Any other failure throws (the page then shows the error page, not "not found"). */
export async function fetchPublishedSite(slug: string): Promise<PublicSite | null> {
  const api = sitesApi();
  if (!api) return null;
  const res = await fetch(`${api.url}/${encodeURIComponent(slug)}`, {
    headers: { authorization: `Bearer ${api.secret}` },
    next: { revalidate: SITE_CACHE_SECONDS, tags: [siteCacheTag(slug)] },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`sites API answered ${res.status} for site ${slug}`);
  return (await res.json()) as PublicSite;
}

export type SiteRequestResult = "sent" | "invalid" | "rate_limited" | "not_configured" | "failed";

export async function sendSiteRequest(slug: string, body: { name: string; phone: string; preferredTime: string; ipHash: string | null }): Promise<SiteRequestResult> {
  const api = sitesApi();
  if (!api) return "not_configured";
  const res = await fetch(`${api.url}/${encodeURIComponent(slug)}/requests`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${api.secret}` },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  if (res.status === 201) return "sent";
  if (res.status === 400) return "invalid";
  if (res.status === 429) return "rate_limited";
  console.error("[site-request] app answered", { slug, status: res.status });
  return "failed";
}
