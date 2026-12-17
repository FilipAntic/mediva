# Mediva — public website

Marketing site, interactive demo and early-access forms. A **separate Next.js app** from the clinic application
(no shared runtime, database credentials or sessions). Plan and audit: `../docs/website/01-audit-and-plan.md`,
SEO strategy: `../docs/website/02-seo-strategy.md`.

## Run locally

```bash
cd website
pnpm install
pnpm dev            # http://127.0.0.1:3200  (/sr and /en)
pnpm check          # typecheck + lint + tests
pnpm build && pnpm exec next start -p 3201 & pnpm audit:site   # crawl the build: links, metadata, hreflang
```

## Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | yes (prod) | Canonical base URL, e.g. the Vercel URL now, the official domain later. Without it Vercel's production URL is used. |
| `NEXT_PUBLIC_ALLOW_INDEXING` | prod only | `true` only on the final domain. Anything else → `noindex` + `robots.txt` disallow (previews are never indexed). |
| `LEADS_API_URL` | for forms | Clinic app endpoint, e.g. `https://medora-five-chi.vercel.app/api/public/leads`. |
| `LEADS_API_SECRET` | for forms | Same value as `LEADS_API_SECRET` in the clinic app (≥ 32 chars). Server-side only. |
| `LEADS_IP_SALT` | recommended | Random salt for hashing visitor IPs (rate limiting; IPs are never stored). |
| `NEXT_PUBLIC_APP_URL` | optional | Clinic app URL → shows "Prijava / Log in" links. |
| `NEXT_PUBLIC_CONTACT_EMAIL` | optional | Public contact e-mail (shown only if set — never invented). |
| `NEXT_PUBLIC_OPERATOR_NAME`, `_ADDRESS`, `_REG_NO`, `_TAX_ID` | before launch | Legal entity in the privacy policy. |
| `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`, `NEXT_PUBLIC_BING_SITE_VERIFICATION` | after launch | Search Console / Bing verification meta tags. |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | optional | Google Analytics 4 measurement id (`G-…`). Set it in Production only. Unset → no analytics cookies and no cookie banner; malformed → the build fails. |

Without `LEADS_API_URL`/`LEADS_API_SECRET` the forms run in an explicit **development mode**: they validate and say
clearly that nothing was sent — never a fake success.

## Deploy on Vercel (second project, same repository)

1. Vercel → **Add New → Project** → import the same GitHub repository.
2. **Root Directory: `website`** (framework Next.js is detected; install `pnpm install`, build `pnpm build`).
3. Set the environment variables above (Production). Generate the secret with `openssl rand -hex 32` and put the
   **same** value into the clinic app project as `LEADS_API_SECRET`.
4. Deploy. The site is served from Vercel's CDN; all pages are prerendered.
5. In the clinic app: apply the `website_leads` migration in production (`prisma migrate deploy`) so form
   submissions can be stored; requests then appear in `/platform/leads`.

## Connect the official domain (later)

1. Buy the domain; in the **website** Vercel project → Settings → Domains → add `example.rs` and `www.example.rs`
   (redirect `www` → apex or the reverse). Vercel issues HTTPS certificates automatically.
2. In the **clinic app** project add `app.example.rs`; update its `APP_URL` and Supabase Auth redirect URLs.
3. Website env: `NEXT_PUBLIC_SITE_URL=https://example.rs`, `NEXT_PUBLIC_APP_URL=https://app.example.rs`,
   `LEADS_API_URL=https://app.example.rs/api/public/leads`, `NEXT_PUBLIC_ALLOW_INDEXING=true`. Redeploy.
4. Google Search Console + Bing Webmaster Tools: verify (env vars above), submit `https://example.rs/sitemap.xml`.

## Before launch (legal and content)

- Legal review of the privacy policy and terms (drafts in `messages/*.json` → `legal`), set operator env vars.
- Analytics: Vercel Web Analytics (no cookies) for every visit; Google Analytics 4 only after consent (`src/components/analytics/`), never on clinic sites.
- Content: clinical articles need a named reviewer before publishing (`src/content/resources.ts`).

## Measured status (live Vercel deployment after the redesign, Lighthouse mobile, simulated slow 4G)

| Page | Performance | Accessibility | Best practices | SEO* | LCP | CLS |
|---|---|---|---|---|---|---|
| `/sr` | 92 | 100 | 100 | 66 | 3.2 s | 0 |
| `/sr/funkcije` | 93 | 100 | 100 | 66 | 3.2 s | 0 |

\* SEO is 66 only because indexing is deliberately disabled outside production (`is-crawlable`). Re-measure on Vercel.
