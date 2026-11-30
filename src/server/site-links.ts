import "server-only";
import { env } from "./env";
import type { SiteCacheRefresher } from "./services/site/site";

/**
 * Where a clinic site is reachable, and how the website app is told to refresh it. Configuration only;
 * the rules live in services/site.
 */
export function publicSiteUrl(slug: string): string | null {
  const root = env.sitesRootDomain;
  if (root) return `${root.startsWith("localhost") ? "http" : "https"}://${slug}.${root}`;
  return env.websiteUrl ? `${env.websiteUrl}/s/${slug}` : null;
}

const REFRESH_TIMEOUT_MS = 5_000;

/**
 * Asks the website app to drop its cached copy of one site. Without configuration nothing is called: the
 * website's cache then expires on its own within minutes.
 */
export const refreshSiteCache: SiteCacheRefresher = async (slug) => {
  if (!env.websiteUrl || !env.sitesApiSecret) return;
  const res = await fetch(`${env.websiteUrl}/api/sites/revalidate`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${env.sitesApiSecret}` },
    body: JSON.stringify({ slug }),
    signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`website cache refresh failed with status ${res.status} for site ${slug}`);
};
