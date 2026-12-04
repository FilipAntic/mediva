/**
 * Which clinic site a request is for, from its Host header: "osmeh.mediva.rs" → "osmeh" when the sites root
 * domain is "mediva.rs" ("osmeh.localhost:3200" locally). Only one level below the root counts; reserved names
 * (www, app…) and malformed labels are never a clinic site.
 */
const SITE_SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;
const NOT_A_SITE = new Set(["www", "app", "api", "admin", "mail", "status", "medora", "mediva"]);

export function siteSlugFromHost(host: string | null, rootDomain: string | null | undefined): string | null {
  if (!host || !rootDomain) return null;
  const h = host.toLowerCase();
  const root = rootDomain.toLowerCase();
  if (!h.endsWith(`.${root}`)) return null;
  const label = h.slice(0, -(root.length + 1));
  if (label.includes(".") || NOT_A_SITE.has(label) || !SITE_SLUG_RE.test(label)) return null;
  return label;
}
