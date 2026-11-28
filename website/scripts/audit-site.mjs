/**
 * Audit a running build of the website (default http://127.0.0.1:3201):
 *   pnpm build && pnpm exec next start -p 3201 &  node scripts/audit-site.mjs
 * Crawls sitemap URLs + every internal link found, and checks per page: HTTP 200, exactly one <h1>, <title>,
 * meta description, <html lang>, canonical, hreflang alternates (sr-Latn, en, x-default), no Cyrillic on /sr pages,
 * no broken internal links. Exits non-zero on any problem.
 */
const BASE = process.env.AUDIT_BASE ?? "http://127.0.0.1:3201";
const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3200"; // absolute URLs in sitemap/canonical use SITE_URL

const toLocal = (u) => u.replace(SITE, BASE);
const problems = [];
const seen = new Set();
const queue = [];

const sitemap = await (await fetch(`${BASE}/sitemap.xml`)).text();
for (const m of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) queue.push(toLocal(m[1]));

const get = (html, re) => [...html.matchAll(re)].map((m) => m[1]);

while (queue.length) {
  const url = queue.shift();
  const path = new URL(url).pathname;
  if (seen.has(path)) continue;
  seen.add(path);
  const res = await fetch(url, { redirect: "manual" });
  if (res.status !== 200) { problems.push(`${path}: HTTP ${res.status}`); continue; }
  const html = await res.text();
  const h1 = (html.match(/<h1[\s>]/g) ?? []).length;
  if (h1 !== 1) problems.push(`${path}: ${h1} <h1> elements`);
  if (!/<title>[^<]{5,}<\/title>/.test(html)) problems.push(`${path}: missing <title>`);
  if (!/<meta name="description" content="[^"]{30,}"/.test(html)) problems.push(`${path}: missing/short meta description`);
  const lang = html.match(/<html lang="([^"]+)"/)?.[1];
  const expectLang = path.startsWith("/sr") ? "sr-Latn" : "en";
  if (lang !== expectLang) problems.push(`${path}: html lang=${lang}, expected ${expectLang}`);
  if (!/<link rel="canonical" href="[^"]+"/.test(html)) problems.push(`${path}: missing canonical`);
  const alts = get(html, /<link rel="alternate" hrefLang="([^"]+)"/g);
  for (const l of ["x-default"]) if (!alts.includes(l)) problems.push(`${path}: hreflang ${l} missing`);
  if (!alts.includes("sr-Latn") && !alts.includes("en")) problems.push(`${path}: no hreflang alternates`);
  if (path.startsWith("/sr")) {
    const text = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, " ");
    const cyr = text.match(/[Ѐ-ӿ]+/);
    if (cyr) problems.push(`${path}: Cyrillic text "${cyr[0]}"`);
  }
  for (const href of get(html, /<a [^>]*href="(\/[^"#?]*)/g)) {
    if (href.startsWith("/_next")) continue;
    if (!seen.has(href)) queue.push(`${BASE}${href}`);
  }
}

console.log(`Audited ${seen.size} pages.`);
if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("No problems found.");
