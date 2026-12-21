/**
 * Tell IndexNow engines (Bing, Yandex, Seznam, Naver…) about every page in the live sitemap. Run after a deploy
 * that changed page content:
 *   INDEXNOW_KEY=<same value as in Vercel> node scripts/indexnow.mjs https://www.mediva.rs [--dry-run]
 * Checks first that the deployed key file matches the key, so a missing or different key never gets submitted.
 */
const ENDPOINT = "https://api.indexnow.org/indexnow";
/** IndexNow accepts at most 10,000 URLs per request. */
const MAX_URLS_PER_REQUEST = 10_000;

function fail(message) {
  console.error(`indexnow: ${message}`);
  process.exit(1);
}

const args = process.argv.slice(2);
const isDryRun = args.includes("--dry-run");
const siteArg = args.find((a) => !a.startsWith("--")) ?? fail("give the site URL, e.g. https://www.mediva.rs");
const site = new URL(siteArg).origin;
const key = process.env.INDEXNOW_KEY?.trim() || fail("INDEXNOW_KEY is not set");
const keyLocation = `${site}/indexnow-key.txt`;

const deployedKey = await fetch(keyLocation).then((r) => (r.ok ? r.text() : null));
if (deployedKey?.trim() !== key) fail(`${keyLocation} does not serve this key (set INDEXNOW_KEY in Vercel and redeploy)`);

const sitemap = await fetch(`${site}/sitemap.xml`).then((r) => (r.ok ? r.text() : fail(`sitemap: HTTP ${r.status}`)));
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => new URL(u).origin === site);
if (urlList.length === 0) fail("the sitemap has no URLs on this host");
if (urlList.length > MAX_URLS_PER_REQUEST) fail(`${urlList.length} URLs, more than one request allows`);

if (isDryRun) {
  console.log(`indexnow: would submit ${urlList.length} URLs for ${new URL(site).host}`);
  process.exit(0);
}

const response = await fetch(ENDPOINT, {
  method: "POST",
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: new URL(site).host, key, keyLocation, urlList }),
});
// 200 = submitted, 202 = received, key check pending. Anything else is an error worth reading.
if (response.status !== 200 && response.status !== 202) fail(`HTTP ${response.status} ${await response.text()}`);
console.log(`indexnow: submitted ${urlList.length} URLs (HTTP ${response.status})`);
