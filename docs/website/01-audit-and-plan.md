# MEDORA website — technical audit and implementation plan

## 1. Audit of the existing repository

| Area | Finding |
|---|---|
| Framework | Next.js 16.4.6 (App Router, `proxy.ts` instead of middleware, typed `PageProps`), React 19.3, TypeScript strict |
| Styling | Tailwind CSS 4.3 via `@tailwindcss/turbopack`; no component library; small in-house UI kit (`src/components/ui`) in teal/slate |
| Data | Supabase Postgres via Prisma 6 (`app` schema, RLS deny-all, tenant-scoped client); Supabase Auth with invitation-only sign-up |
| What the repo is | The **clinic application** (authenticated, multi-tenant, health data). Every route except `/login`, `/auth/*`, `/api/cron/*` requires a session (`src/proxy.ts`). `cacheComponents` is off on purpose: nothing is cached across users. |
| UI language | Serbian Latin only (`src/i18n/sr-Latn.ts`). No English UI. |
| Tests | Vitest (unit + integration against a real local Postgres), 166 tests |
| Deployment | Vercel project `medora` (app), Supabase cloud project; daily Vercel Cron |
| Public website | **None.** No marketing pages, no `public/` assets, no sitemap/robots. |
| Self-service sign-up | **None, by design.** Clinics are onboarded by the platform admin (`/platform`), staff by invitation. |

### Actual product status (source of truth for all marketing copy)

| Capability | Status in the app |
|---|---|
| Clinic management (staff, roles & permissions, settings, multiple locations, modules per clinic, audit log) | **Available** |
| Patient management (records, contact data, consents, anamnesis, search, archive) | **Available** |
| Appointment scheduling (day/week/month, conflict prevention, free-slot suggestions, statuses) | **Available** |
| Dental records (odontogram FDI, treatment plans, visits, clinical notes with signing & version history, documents/X-rays) | **Available** |
| AI voice documentation (dictation → transcript → structured draft with source quotes → dentist reviews & signs) | **Available**, opt-in per clinic; Serbian; audio not stored |
| Patient follow-up (missed/cancelled appointments, recall, unfinished plans, unpaid balances, task inbox, message drafts) | **Available** — messages are **not sent automatically** |
| Automatic SMS / Viber / e-mail sending | **In development / planned** |
| Financial management (charges, payments, balances, expenses, fiscal receipt number recording) | **Available** — MEDORA does **not** issue fiscal receipts itself |
| Business reports (revenue, services, expenses, receivables, CSV export) | **Available** |
| AI business assistant (questions in natural language) | **Planned** |
| Inventory, patient portal, AI receptionist, accounting assistance, website builder for clinics | **Planned** |
| Other healthcare verticals (general practice, physiotherapy, labs…) | **Planned** (data model has a `vertical` field; only dental is implemented) |
| English application UI | **Not available** (Serbian only) |

Nothing in the repo supports claims about customers, certifications, compliance audits or performance statistics — the website makes none.

## 2. Architecture decision: a separate website app

The website lives in **`website/`** as an independent Next.js app (same framework version, own `package.json` and lockfile) and is deployed as a **second Vercel project** (root directory `website`).

Why not add pages to the clinic app:

1. **Separation from health data.** The clinic app holds patient records; the public site should not share its runtime, database credentials, session cookies or attack surface. A bug on a marketing page can then never reach tenant data.
2. **Different rendering model.** The website is static/prerendered and cacheable (SEO, Core Web Vitals); the app deliberately disables caching.
3. **Different domains later.** Marketing on the main domain, the app on an `app.` subdomain — two projects map cleanly to two domains.
4. **No conflicts.** The app's `proxy.ts` requires auth on `/`; the site needs `/` → `/sr|/en` locale routing.

## 3. Forms and "registration"

- There is no public self-registration in the product, so **"Get started" = early-access request** (honest, matches onboarding by the platform admin).
- Demo request, contact and early-access forms are validated on the client and server (zod), have a honeypot field and per-IP rate limiting.
- **Delivery:** the website's server action calls a narrow endpoint in the clinic app, `POST /api/public/leads`, server-to-server with a shared secret (`LEADS_API_SECRET`). The app stores the lead in a platform-level table (no tenant, no patient data) and lists it in `/platform`. The browser never talks to the app's API.
- **Without configuration** (no `LEADS_API_URL`/secret) the forms run in a clearly labelled **development mode** and never show a fake success.

## 4. Stack for the website

- Next.js 16.4.6, React 19.3, TypeScript, Tailwind 4.3 (same toolchain as the app)
- `next-intl` 4 (compatible with Next 16; routing in `proxy.ts`), locales `sr` (default) and `en`; structure ready for `sr-Cyrl`
- `motion` (Motion for React) for animations, with `prefers-reduced-motion` support
- Fonts: Manrope (headings) + Inter (body) via `next/font` (self-hosted, `latin-ext` for Serbian)
- Content (resources/blog): typed content files in the repo (no CMS yet), with SEO fields and status/indexing flags
- Tests: Vitest (+ Testing Library for components) and Playwright smoke tests where practical

## 5. Phases

1. Foundation — scaffold, design tokens, typography, layout, header/footer, i18n, responsive navigation
2. Marketing pages + SEO — home, platform, features (+ feature pages), dental solution, solutions overview, pricing, about, contact, legal, 404, metadata, sitemap, robots, hreflang, structured data, keyword research doc
3. Interactive demo — dashboard, calendar, patient profile, odontogram, voice-AI simulation, business insights (deterministic, fictional data)
4. Conversion — early access, demo request, contact; app endpoint + platform list
5. Polish — animations, accessibility, performance, tests, deployment and domain documentation

Every phase ends with lint, typecheck, tests and a production build.
