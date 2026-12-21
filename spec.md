# Mediva: product spec and project state

> **Living document.** Read this first in every new chat. Update it in the same commit as any feature, plan,
> limit, environment variable or deployment change. Section 10 (changelog) gets one line per change.
> No secrets in this file: environment variables are listed by name only.

_Last updated: 2026-12-21_

## 1. Product

Mediva is a multi-tenant SaaS for Serbian dental clinics. Its UI is in Serbian (Latin script). An early spec called it MEDFLOW and it was later called MEDORA; since 2026-12-04 the product name is **Mediva** (domain `mediva.rs`, email `office@mediva.rs`). Internal technical names still say `medora` on purpose: the test database `medora_test`, the auth cookie, the local Supabase project id, `@demo.medora.local` demo logins, the current Vercel addresses and the git remote.

The app covers:
- patients;
- calendar;
- visits;
- odontogram;
- treatment plans;
- signed notes;
- documents;
- finance;
- patient follow-up;
- business reporting;
- AI dictation;
- a public website for each clinic.

## 2. Apps and hosting

| | Clinic app | Marketing website + clinic sites |
|---|---|---|
| Code | repo root | `website/` |
| Stack | Next.js 16 (Turbopack), Prisma, Supabase (Postgres, Auth, Storage) | Next.js 16, next-intl (sr/en) |
| Vercel | https://app.mediva.rs (project `medora`, region **fra1**) | https://www.mediva.rs (project `medora-z8bt`) |
| Local port | 3100 (use `127.0.0.1:3100` in Chrome) | 3200 |

- **Repo:** git@github.com:FilipAntic/mediva.git, branch `main`.
- **Local Supabase** uses ports 553xx (mail UI at 55324).
- **Authorization** is checked on the server. Every tenant table is accessed through `tenantDb(tenantId)`, which uses the `TENANT_MODELS` guard.
- **Hand-written SQL** (`$queryRaw`/`$executeRaw`) names the schema itself (`app."Table"`): the production connection pooler does not guarantee the `?schema=app` search_path. A unit test (`tests/unit/raw-sql-schema.test.ts`) rejects unqualified tables.
- **RLS:** every migration ends with the RLS-hardening block.
- **Audit log** is append-only. A database trigger blocks DELETE.

## 3. Plans and limits

Source of truth: `src/server/plans.ts`. Platform admins can override limits per clinic.

| | Free | Pro (€20/mo or €220/yr, final price, no VAT) | Business, shown as "Klinika" (on request) |
|---|---|---|---|
| Modules | clinical, documents, laboratory | + finance, followup, business, ai_dictation, website | all |
| Users | 2 | 10 | ∞ |
| Dentists (active) | 1 | 3 | ∞ |
| Patients | 100 | ∞ | ∞ |
| Locations | 1 | 1 | ∞ |
| Storage | 250 MB | 10 GB | 50 GB |
| AI minutes/month | 0 | 300 | 1000 |
| Site gallery photos | 0 | 12 | 30 |

- Limits are enforced with `assertWithinLimit(tx, ctx, limit, amount)` under an advisory lock.
- A plan lists modules for every kind of institution; each gets only those that exist for it (section 4), so `laboratory` in Free and Pro changes nothing for dental clinics. Laboratories pay the same Pro price (user, 2026-12-18) and see only the limits that apply to them (`limitKeysFor`).
- On Free a laboratory sees no amounts or payment state in protocols and reports (`canSeeLabAmounts`): payments start with Pro.
- A locked module shows `UpgradePrompt`.
- Self-registration is **open in production** since 2026-12-04 (`PUBLIC_SIGNUP_ENABLED=true`): honeypot field, at most 5 sign-ups per hour per IP hash, and at most 20 new accounts per hour from all addresses together (then sign-up pauses for everyone until the hour has passed; `SIGNUP_LIMITS` in `src/server/services/signup.ts`). A sign-up records where it came from: `/signup?izvor=meta` (only values listed in `src/lib/signup-source.ts`) adds `source` to `signup_started` and `signup_completed`.
- Sign-up asks "Šta vodite?" (stomatološka ordinacija or mikrobiološka laboratorija). `/signup?za=laboratorija` (for the website's laboratory page) preselects the laboratory; the choice is kept in the `signup_completed` event, so it holds when the e-mail link is opened on another device. A laboratory skips working hours and chairs and opens on Pregled with its own first steps (prices, patient, protocol, finished result).
- Result e-mails on Free: at most 20 per laboratory in 24 hours (`LAB_RESULT_EMAILS_PER_DAY`), because anyone can open a Free account; the PDF download is not limited.
- Payments are not built yet.

## 4. Modules (`src/server/modules.ts`)

Each module lists the kinds of institution (`Tenant.vertical`) it exists for. Outside them it is never available, its permissions are blocked and it is hidden from module settings, the role editor and the platform checkboxes.

| Key | Label | For |
|---|---|---|
| `clinical` | Karton i terapije | dental |
| `documents` | Dokumenti i snimci | dental, laboratory |
| `finance` | Finansije pacijenata | dental, laboratory |
| `followup` | Praćenje pacijenata | dental |
| `business` | Poslovanje | dental, laboratory |
| `website` | Sajt ordinacije | dental |
| `ai_dictation` | AI diktiranje | dental |
| `laboratory` | Laboratorija | laboratory |

## 5. Features built

- **Foundation:**
  - **Branding:** the Mediva mark (same SVG as the website, `src/components/brand/logo-mark.tsx`) in the app menu, sign-in pages and platform header; browser icon `src/app/icon.svg`, home-screen icon `src/app/apple-icon.tsx` (public path in `src/proxy.ts`). The clinic's own logo (uploaded for its website) is shown under it in the menu, served by `/clinic-logo/<photoId>` to members of that clinic only (private cache, one day).
  - tenants, roles and permissions, staff, several locations per clinic;
  - audit log;
  - **Content-Security-Policy** (`src/lib/content-security-policy.ts`, set in `src/proxy.ts`): scripts only with a fresh per-request nonce (`'strict-dynamic'`, no inline handlers, no `javascript:` links, `eval` in development only); styles allow `'unsafe-inline'` (React `style` attributes); the only other origin is Supabase (`img-src`, `connect-src`); `object-src 'none'`, `base-uri 'none'`, `form-action 'self'`, `frame-ancestors 'none'`. The root layout reads the nonce (`x-nonce`) for its boot script, which also makes every page render per request. A new third-party script or origin must be added to this policy.
  - **Sign-in throttle** (`src/server/services/login-throttle.ts`): before asking Supabase, sign-in is refused while an address has 10 failed attempts, or an IP 30, in the last 15 minutes (counted from `auth.login_failed` in the audit log; refused attempts are audited as `auth.login_throttled`). Needed because sign-in runs on our server, so Supabase only sees our address.
  - platform admin panel (`/platform`, `scripts/platform-admin.ts`). A platform admin without a clinic is redirected to /platform.
  - **Second factor for platform admins** (`/platform/mfa`, required for the panel: session `aal2`): authenticator app (TOTP), set up first, always the fallback; then, **only where `PLATFORM_PASSKEYS_ENABLED=true` (local; off in production: hosted Supabase refuses WebAuthn MFA, 422 on enroll)**, any number of **passkeys** (Supabase WebAuthn MFA, experimental in `@supabase/auth-js`) under Platforma → Bezbednost (`/platform/security`): passkeys on the device itself (Touch ID, Face ID, Windows Hello; synced by iCloud Keychain or Google Password Manager), not USB security keys (Supabase's default is overridden in `src/lib/passkey.ts`), always with biometrics or device PIN; add with a device name (unique, max 40 characters), remove with a second click, never the last second factor; audit `platform.passkey_enrolled` / `platform.passkey_removed`. With a passkey, `/platform/mfa` offers "Potvrdi passkey-jem" first and the app code under "Koristi kod iz aplikacije". A passkey works only on the address it was added on (local and production are separate). Needs WebAuthn MFA enabled in Supabase Auth and the WebAuthn relying party set there (the server uses it, not the browser's values): local `supabase/config.jsonc` (RP ID `localhost`, origin `http://localhost:3100`; never 127.0.0.1); production in the dashboard (RP ID = the app's domain, origin = its https address).
- **Clinical:**
  - patients, calendar and appointments, visits, odontogram;
  - treatment plans, signed notes;
  - documents in a private bucket, uploaded with signed URLs and checked by magic bytes.
  - **Quick add while booking:** in Novi termin, "Dodaj novog pacijenta" adds a patient with just name and phone (prefilled from the search) and selects them; same name or same phone shows "Možda je ovo već vaš pacijent" first. Same permission, plan limit and audit as the full form. Patients without a date of birth or phone show "Nepotpun karton" (list and record header, link "Dopuni podatke").
- **Form templates ("Obrasci", `/forms`):** five blank forms (medical history questionnaire, two consents, treatment plan, post-operative instructions) to print (PDF) or adapt (Word). Every member of a dental clinic, every plan; not in laboratories. Link also on the patient's Dokumenti tab. The files live only on the website (`website/public/obrasci`, address from `WEBSITE_URL`, otherwise www.mediva.rs). Forms are not filled with clinic or patient data.
- **Finance and business:**
  - patient finance;
  - expenses, reports, accountant export, fiscal receipt numbers.
- **Follow-up:**
  - rules engine, task inbox, contacts, notifications.
- **AI dictation:**
  - Serbian dictation becomes a draft clinical note.
  - Enable it under Podešavanja → Ordinacija.
  - Note writer: **Claude Haiku 5.5** by default (`src/server/ai/extraction-model.ts`; override with `CLAUDE_EXTRACTION_MODEL`), effort `low` by default (override with `CLAUDE_EXTRACTION_EFFORT`). Eval: `scripts/ai-eval` (100 synthetic Serbian dictations, 100/100). About $0.00075 per note; speech-to-text (ElevenLabs Scribe) about $0.0037 per minute.
  - Two steps: the transcript is shown as soon as speech-to-text finishes ("AI popunjava polja beleške…"), then the note fields fill in. Each step's duration is in the audit log (`durationMs` on `ai.transcribed`, `ai.extracted`, `ai.extraction_failed`, `ai.transcription_failed`), never the text.
  - Every AI field needs a quote from the dictation, or it is dropped. The quote's words must match consecutive dictated words; word endings may differ (Serbian cases, e.g. "bol" ↔ "bola"), but numbers and short words must match exactly. The dictation's own words are kept as the quote (`src/lib/ai/evidence.ts`).
- **In-app guidance:**
  - Each member turns tours, tips and news on or off for themselves under Moj nalog (`/account`, link in the menu, no permission needed; all on by default). Not available in a support session.
  - **News:** entries in code (`src/lib/guide/whats-new.ts`), shown only to members who can use the feature and joined before it was published. Gift icon with the unread count in the header, page `/news` (opening it marks everything as seen), and one highlighted item as a card on Početna, after the "Početak rada" list. With news off: no count and no card, the page stays readable. First entries: the guide itself, Google Calendar (doctors), quick add of a patient.
  - **Tips:** one card on Početna about a feature that is not used yet (`src/lib/guide/tips.ts`, `src/server/services/tips.ts`), after the "Početak rada" list and highlighted news. At least 10 days between two tips, after a closed news item, and before a new member's first tip. A tip stays until closed or followed ("Pokaži mi") and never comes back. Order: treatment plans, Google Calendar, clinic website, follow-up, AI dictation.
  - **Tours:** own component (`src/components/guide/tour-overlay.tsx`): dims the page except one element (`data-tour="…"`) and explains it in a bubble; "Dalje", "Preskoči", Escape. Steps whose element is not on screen are skipped. Tours are in `src/lib/guide/tours.ts`. "Dobrodošli" starts on Početna for members who joined on or after its `introducedOn` day (`TOURS_INTRODUCED_ON`). Further tours: Kalendar, patient record (overview tab only, never during a visit) and patient finance. "Pokreni ponovo" on Moj nalog starts them all again, also for long-time members (`GuidePreferences.toursRestartedAt`). Dental clinics only so far.
  - Tables `GuidePreferences` (one per membership) and `GuideSeenItem` (member + item key); service `src/server/services/guide.ts`.
- **Freemium:**
  - plans, quotas, upgrade flow, funnel events.
- **Performance:**
  - Prisma `relationJoins`;
  - request context carries the admin flag, clinic count and tenant origin;
  - a cached count of open tasks.
  - A dashboard request went from about 3.0 s to about 1.1 s.
- **Marketing website (`website/`):**
  - sr/en pages, interactive demo with fictional data, lead forms (presentation, contact), articles, pricing;
  - main call to action everywhere is "Počnite besplatno" → app sign-up (`NEXT_PUBLIC_SIGNUP_URL`, `START_FREE_HREF`); "Zakažite prezentaciju" stays as the secondary one. The early-access form is retired: `/sr/rani-pristup` and `/en/early-access` redirect permanently to sign-up; earlier `early_access` leads stay in the app;
  - leads go to the app through `/api/public/leads` (Bearer secret);
  - **GEO (visibility in AI search tools such as ChatGPT, Perplexity, Gemini):** the SoftwareApplication markup (home, pricing, laboratory page) carries the public plan prices from `website/src/content/plans.ts` (Free and Pro in EUR, monthly and yearly; "Klinika" is on request and left out), Serbia as the market and, for clinics, the available modules (`website/src/lib/software-ld.ts`). Organization and WebSite markup is on every page (locale layout), so articles name Mediva as author and publisher by `@id`. The first sentence of the home, pricing and about pages (and the site-wide description in the footer) says plainly what Mediva is, for whom, in which country and at what price; About ends with "Mediva ukratko". `website/tests/plain-facts.test.ts` checks the prices in these texts against `content/plans.ts`. `/llms.txt` (`website/src/app/llms.txt/route.ts`, built at deploy) is a Markdown summary for AI tools made only from the site's own texts: facts and prices, main pages, features, articles, free forms, English pages. IndexNow: `/indexnow-key.txt` plus `pnpm indexnow` (section 7) tell Bing, which feeds ChatGPT search and Copilot, about changed pages;
  - analytics: Vercel Web Analytics (no cookies) for every visit; Google Analytics 4 only after the visitor accepts in the cookie banner (`website/src/components/analytics/`). Never in the app or on clinic sites.
  - **Free forms page** (Serbian only, `/sr/besplatni-obrasci-za-stomatoloske-ordinacije`): preview of every page in a dialog (page images, loaded when opened), direct downloads without registration, one ZIP, FAQ. Text of the forms is in `website/scripts/forms/content.mjs`; `pnpm forms:build` (in `website/`, macOS, needs Chrome, `zip` and `swift`) makes the Word, PDF, ZIP and preview files. GA events, only with consent: `form_preview` (form), `form_download` (form, format), `demo_click` and `signup_click` (placement).
- **Clinic website (Pro and Business):**
  - Setup at Podešavanja → Sajt ordinacije: a wizard with Izgled → Sadržaj → Fotografije → Adresa i objava, a live phone preview, draft, publish and hide.
  - Three looks: Svetao, Klasičan, Topao. Five colours.
  - Content is assembled live from app data: name, address, phone, working hours of the primary location, price list, dentists. Switches control each section.
  - **Price list:**
    - every active service, grouped by `Procedure.category`;
    - an optional leading number orders the categories ("1 Pregledi") and is not shown;
    - exact RSD prices, or "Cena na upit" when a service has no price;
    - the clinic can hide categories (`ClinicSite.hiddenCategories`).
    - The home page shows the categories with their lowest price. `/cenovnik` has the full list with folding sections.
  - **Photos:**
    - cover, gallery (up to the plan limit) and one photo per dentist;
    - private bucket `site-photos`;
    - the browser resizes to about 2000 px and re-encodes, which strips EXIF and GPS data;
    - the server checks the real file type and a 5 MB maximum;
    - photo sizes count toward storage.
  - **Appointment requests:**
    - a public form with name, phone and preferred time, rate-limited to 5 per hour per IP hash;
    - stored as `SiteRequest`, with notifications to the owner and receptionist;
    - the clinic marks each request as handled.
  - **Addresses:** each site is served at `<slug>.<SITES_ROOT_DOMAIN>` or `/s/<slug>` by `website/src/proxy.ts`.
  - **Caching:**
    - pages are cached for 300 s with tag `site:<slug>`;
    - the app calls `POST /api/sites/revalidate` after a publish or photo change;
    - photos are served at `/site-photos/<slug>/<id>` and cached for one day.
  - JSON-LD `Dentist` markup is included.
  - **Premium package 1 (done 2026-12-01):**
    - Svetao has a full-screen hero with a slow photo zoom; all three looks reveal the hero text line by line.
    - Sections and cards reveal on scroll (`RevealOnScroll`, `data-reveal`); a glass header shrinks on scroll.
    - Gallery is a swipeable strip on phones; a tap opens a full-screen view.
    - Contact: a bottom bar on phones and a floating bubble on desktop with Call · Viber · WhatsApp · Termin. Plain links only. `ClinicSite.viberPhone`/`whatsappPhone`; numbers are converted to international form (`toInternationalDigits`).
    - A live "Otvoreno sada" badge (`website/src/lib/open-now.ts`), in the clinic's time zone, worked out in the browser so the cached page is never stale.
    - Logo upload (`SitePhotoKind.logo`, PNG, up to 600 px): shown in the header, as the favicon and in the Open Graph image.
    - All motion turns off with `prefers-reduced-motion`.

## 6. Environment variables (names only)

- **App:**
  - `DATABASE_URL`, `DIRECT_URL`;
  - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`;
  - `SEED_DEFAULT_PASSWORD`, `PUBLIC_SIGNUP_ENABLED`;
  - `PLATFORM_PASSKEYS_ENABLED` (`"true"` = passkeys as the platform second factor; off in production, hosted Supabase does not support WebAuthn MFA; `"true"` in `.env.local`);
  - `SITES_ROOT_DOMAIN`, `WEBSITE_URL`, `SITES_API_SECRET` (at least 32 characters, the same value in both apps).
  - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_TOKEN_ENCRYPTION_KEY` (32 bytes, base64): Google Calendar sync. All three or none (none = feature off); a partial or malformed set is a configuration error (`src/server/google/config.ts`). Changing the key disconnects every doctor.
- **Website:**
  - `SITES_API_URL` (`<app>/api/public/sites`), `SITES_API_SECRET`, `SITES_ROOT_DOMAIN`;
  - `NEXT_PUBLIC_GA_MEASUREMENT_ID` (optional, Production only): Google Analytics 4; unset = no GA and no cookie banner, malformed = the build fails;
  - `INDEXNOW_KEY` (optional, 8–128 letters, digits or dashes): served at `/indexnow-key.txt` for IndexNow; unset = the file answers 404 and `pnpm indexnow` refuses to run;
  - plus the lead API settings.
- **Production still needs:**
  - app: `SITES_API_SECRET`, `WEBSITE_URL`;
  - website: `SITES_API_URL`, `SITES_API_SECRET`;
  - both: `SITES_ROOT_DOMAIN` once a domain exists. A wildcard domain on Vercel needs Vercel nameservers.

## 7. Commands and gotchas

- **Checks:** run `pnpm check` (typecheck, lint, tests) in both the root and `website/`.
  - For app tests, run `env -u DATABASE_URL -u DIRECT_URL pnpm check`. A sourced `.env` would otherwise override `.env.test`.
- **IndexNow (website):** after a deploy that changed page content, in `website/`: `INDEXNOW_KEY=<value from Vercel> pnpm indexnow https://www.mediva.rs` (add `--dry-run` to only count). It checks that the live key file matches, then submits every sitemap URL to Bing and the other IndexNow engines.
- **Migrations:**
  - `prisma migrate diff`, then `migrate deploy` on the local and test databases;
  - the production migration only after asking.
- **Stale Prisma client in the dev server** after `prisma generate`: stop it, `rm -rf .next/dev`, restart.
- **Biohem import:** (1) in `~/workspace/biohem-2/functions`: `GOOGLE_APPLICATION_CREDENTIALS=<service-account.json> node ../scripts/export-for-mediva.mjs <file.json> --database-url <realtime-db-url>` (read-only; the file holds patient data, delete it afterwards); (2) here: `pnpm exec dotenv -e .env -- tsx scripts/import-biohem.ts --file <file.json> --tenant <slug>` (dry run, counts only), then again with `--apply`. Local databases only. Matches patients by evidencioni broj, skips protocols already imported, keeps deleted analyses as cancelled, COVID tests read-only, unknown test kinds as switched-off catalog entries; protocol and patient counters continue after Biohem's.
- **Local demo laboratory:** `pnpm exec dotenv -e .env -e .env.local -- tsx scripts/seed-lab-demo.ts` (Node 22) creates "Laboratorija Demo" (Preševo, Bujanovac, Biohem catalogs, fictional protocols). Logins `lab-vlasnik@`, `lab-tehnicar@`, `lab-recepcija@demo.medora.local`; password `LOCAL_DEMO_LAB_PASSWORD` in `.env.local` (local only). Refuses non-local databases; safe to rerun.
- **Local demo site:** `pnpm exec dotenv -e .env -- tsx scripts/seed-site-demo.ts` publishes http://belarada.localhost:3200. It refuses to run against a non-local database.
- **Production demo:** the demo clinic is on Business. The owner is `vlasnik@demo.medora.local`. Patient #1 has odontogram data.

## 8. Working rules (summary; full rules in `~/.claude/CLAUDE.md`)

- Workflow and quality:
  - Plan before code and wait for approval.
  - Small steps, tests for every change; report as Changed / Why / Tested / Open.
  - Ask before adding dependencies.
  - Money as integer minor units (`pricePara` bigint), never floats.
- Approval and data:
  - Ask before any push, production migration, external setting or account creation.
  - Never print secrets.
  - Synthetic data only; no fake reviews or testimonials.

## 9. Backlog / next

000. **In-app guidance (approved by the user 2026-12-18).** Short tours per module, tips for features not used yet, and news about new features.
   - **Decisions:** own tour component, no new dependency; each user switches it off only for themselves (no clinic-wide switch); no "available in Pro" news for Free clinics for now; rules in code, no AI; at most one item on screen, never in a patient record or during dictation.
   - **Steps:** (1) stored state and the Moj nalog page ✔ (migration `20261218120000_guide_state`, in production since 2026-12-18) · (2) "Početak rada" list hidden on the server instead of per browser ✔ · (3) news ✔ · (4) tips ✔ (migration `20261218130000_guide_item_closed`) · (5) tours: (5a) component and "Dobrodošli" ✔ · (5b) Kalendar, Karton and Finansije tours, and "Pokreni ponovo" on Moj nalog ✔ (migration `20261218140000_tours_restarted`) · (6) feature usage overview in `/platform` (open) · (7) website Features card ✔.

00. **Rebrand to Mediva (in progress, 2026-12-04).** Code and texts renamed. Still to do:
   - **The user:** rename the GitHub repo to `mediva`; point the `mediva.rs` nameservers to Vercel; add domains in Vercel (`mediva.rs` and `www` → website, `app.mediva.rs` → app, `*.mediva.rs` → website for clinic sites); create a Resend account, verify the domain and set `RESEND_API_KEY`; in Supabase set Site URL and redirects to `https://app.mediva.rs`; claim social handles.
   - **Code, done 2026-12-04:** our own Serbian e-mails through Resend (`src/server/email/`): invitation (staff, clinic owner, self-registration) and password reset, with links to `/auth/confirm`; at most 3 reset e-mails per address per 15 minutes; without `RESEND_API_KEY`, Supabase's e-mails are used as before. Done 2026-12-06: a website request also e-mails the owner and reception (no patient data in the e-mail, link to the requests; best effort, never fails the request). Still to do in code: the production environment values for the domain, and the git remote after the GitHub rename.
   - **Known flaky test:** `subscriptions.test.ts` "patient limit" sometimes fails, because `free_limit_reached` is tracked fire-and-forget; it passes when rerun.
1. **Google Calendar sync (built; in production since 2026-12-12, switched on 2026-12-16 (`GOOGLE_*` set in Vercel, confirmed by the user); Google app published 2026-12-16, no verification needed).** One-way, real time: each doctor connects their own Google account; Mediva creates a "Mediva – <clinic>" calendar there and mirrors that doctor's appointments. Decided with the user: event title "Termin – <full patient name>" (no diagnosis, notes, phone or date of birth); doctors only (no clinic-wide calendar yet); all plans; no new package (Google's REST API via fetch); Vercel Hobby, so retries run on the next change for that doctor, the daily cron and a "Pošalji ponovo" button.
   - **Google Cloud (user, done 2026-12-12):** project, Calendar API, consent screen in testing mode (test users only, connections expire after 7 days), scopes `openid`, `userinfo.email`, `calendar.app.created`, web client with redirect URIs `http://localhost:3100/api/google/callback` and `https://app.mediva.rs/api/google/callback`. All three scopes are non-sensitive. Published ("In production") on 2026-12-16: any Google account can connect, connections no longer expire after 7 days, data-access verification not required. Brand verification done and published the same day: Google's consent screen shows the Mediva name and logo.
   - **Steps:** (1) schema and configuration ✔; (2) token encryption ✔; (3) Google API client ✔; (4) appointment → event mapping ✔; (5) which calendars an appointment change touches ✔; (6) connect/disconnect (6a service ✔, 6b routes ✔, tested live 2026-12-12); (7) job processor with retries ✔; (8) hooks in the appointment service ✔; (9) initial 90-day push and cron retries ✔; (10) connection card on the doctor's calendar page (`/calendar`; doctors usually have no settings permissions), with disconnect ✔; (11) privacy policy text ✔, manual test and Google verification (checklist and texts in `docs/google-calendar.md`; manual test and submission open).
   - **Data:** `GoogleCalendarConnection` (one per membership: account e-mail, AES-256-GCM encrypted refresh token, calendar id, status `active`/`reconnect_required`, last sync and error). `CalendarSyncJob`: "make appointment X's event in calendar C match Mediva", at most one pending per pair; the processor reads the current appointment, so one job covers create, change and removal. Google event ids are derived from the appointment id, so retries never duplicate events.
0. **Instagram reel (parked by the user on 2026-12-01; brief kept).** 30–60 s vertical promo video for potential clients.
   - **Format:**
     - 1080×1920, 30 fps, about 38 s, H.264 MP4, plus a 1:1 cover frame.
     - Serbian captions, no voice; works with the sound off.
     - The user adds music in Instagram.
   - **Hook:** for dentists, about paperwork: AI dictation in the first seconds.
   - **Data:** local demo clinic Osmeh only (app and its site `osmeh-demo`), fictional. Bela Rada was dropped: its owner has no login, so the request notification could not be shown.
     - Local Osmeh data tidied through the app's own forms (2026-12-01): name without "(DEMO)", no `.local` e-mail, a clean site intro, prices shown on the site (wizard switch "Cene uz usluge"), site republished. The phone stays `021 000 000` (a made-up but real-looking number could belong to someone).
     - No made-up statistics, no fake testimonials.
     - The dictation shot is a real run if the local AI key works. Otherwise use a real note draft, with the dictation text animated over it.
   - **Build:**
     - a new `video/` folder with its own `package.json` (Playwright 1.65, Apache-2.0); the app's dependencies stay untouched;
     - scripts are plain Node ESM (`.mjs`, `// @ts-check`), tested with `node --test`; `video/` is excluded from the root typecheck and lint;
     - a capture script drives the local apps in Chrome and saves real screens and clicks;
     - an HTML composition is timed frame by frame and rendered to PNG frames, then ffmpeg encodes it (`brew install ffmpeg`, the user installs it);
     - style: white and teal like the website, Manrope and Inter fonts (bundled in `video/fonts`, OFL), quick zooms and slides.
   - **Progress:** pipeline done (`pnpm capture`, `pnpm render`, `pnpm encode`, see `video/README.md`). The first draft was rejected as hard to read (whole pages in a card). **Rebuild in progress** in the bold style: one real element per moment, cropped from 3× captures, white and teal, kinetic captions, final quality only.
     - Rebuild step 1 done: 3× captures, karton screen, `--only=<group>` partial capture, crop boxes for the note fields.
     - Next: Batch A (hook + dictation), B (karton/odontogram, plan), C (calendar, follow-up, finance), D (site, montage, outro), then final render + 1:1 cover. Each batch is shown to the user as a short clip plus stills. Dictation shot: real run with a macOS `say` clip (voice Lana), works locally.
   - **Capture env:** `SEED_DEFAULT_PASSWORD` (local demo password). Uses the installed Google Chrome.
   - **Saving tokens:** a quick low-resolution draft first, about 5 frame checks, then one batch of notes from the user, then the final render.
   - **Storyboard:**

     | Time | Scene | On-screen text |
     |---|---|---|
     | 0.0–1.5 | Black screen, line types out, hard cut | „Još pišete kartone posle radnog vremena?“ |
     | 1.5–7 | Mic waveform, Serbian dictation scrolls, real note draft fills in, zoom on fields | **Vi pričate. Mediva piše.** |
     | 7–11 | Patient karton, then the odontogram, teeth marked, fast zoom-ins | Ceo zubni status, u par klikova |
     | 11–14 | Treatment plan, prices add up | Plan terapije sa cenom, odmah |
     | 14–17 | Team calendar, swipe between days | Kalendar za ceo tim |
     | 17–21 | Follow-up inbox, "pozovite pacijenta" tasks pop in | Pacijenti se vraćaju. Sami od sebe. |
     | 21–24 | Finance and business reports, numbers count up | Prihodi, troškovi, izveštaj za knjigovođu |
     | 24–31 | Phone mockup: Osmeh site, price list, request sent, notification in the app | Sajt ordinacije za 10 minuta |
     | 31–35 | Montage of all screens, 0.4 s cuts, speeding up | Sve na jednom mestu. |
     | 35–38 | Mediva logo and call to action | **Besplatno za početak · Zakažite demo** |

0b. Premium clinic sites: later packages (not approved): request form as a bottom sheet, static map card, dentist specialty and bio, "Dobro je znati" chips, clinic-edited FAQ, English version for dental tourism, online booking of free slots.
0a. **Laboratory module (merged to `main` and deployed 2026-12-11; production migrations `20261211120000_laboratory`, `20261211130000_lab_payments`, `20261211140000_lab_result_footer` applied; started 2026-12-11).** Goal: the Biohem microbiology lab (Preševo and Bujanovac) moves fully from its Firebase app (`~/workspace/biohem-2`) to Mediva. Mockups: https://claude.ai/artifact/BGUCxeQNyzY7ksSUo9tz26 (screens 1–24, private).
   - **Decisions (user, 2026-12-11):** protocol numbers per lab location and year, six digits, restarting at 000001 on 1 January, continuing from Biohem's last number; results finished as in Biohem today (no separate biologist sign-off yet); phase 1 = only what Biohem does (microbiology, protocols, PDF result, e-mail, reports, protocol book, data import); import everything from Firebase (the user runs the export); result PDF by e-mail through Resend on a button; old COVID analyses read-only; protocols are cancelled with a reason, never deleted; local only until the user says otherwise; `pdf-lib` approved for the server-side PDF.
   - **Steps:** 1 module and permissions (done) · 2 schema (done; migration `20261211120000_laboratory`, local and test databases only) · 3 protocol numbers (done) · 4 protocol service (done) · 5 catalogs from Biohem (done; settings screen comes with step 6) · 6 screens (done) · 7 payments (done; migration `20261211130000_lab_payments`) · 8 result PDF and e-mail (done; migration `20261211140000_lab_result_footer`) · 9 reports and protocol book (done) · 10 Firebase import (done; scripts ready, real import not run yet).
   - **Self-registration for microbiology laboratories (plan 2026-12-18):** 1 no Biohem prices in new catalogs (done) · 2 module in Free (100 patients) and Pro (done) · 3 kind of institution at sign-up, limit on result e-mails (done) · 4 first steps for a laboratory (done) · 5 website page for microbiology laboratories, dental pages stay dental (done) · 6 (postponed, user 2026-12-19) Biohem logo on that page (consent given, user 2026-12-18; logo only, no text) · then the Biohem data import in production.
0c. **Open question from the user (answer later):** how Mediva can help dental technicians (zubni tehničari / zubotehničke laboratorije).
   - Starting idea: a clinic↔lab link. The dentist sends a lab order from the patient's record; the lab gets a free or cheap account for orders, phases, deadlines and invoicing the clinic.
   - Regional lab software found: alpinLab (€18–31), IS Tehnika, Moj laboratorij; Odontoa has a lab module.
   - Other markets researched 2026-12-02: aesthetic clinics and private specialists fit best (about 80% reuse); vets and physio are possible; medical labs (LIS) are not a fit.
1. **"Naši radovi"** (before/after photos): needs recorded patient consent ("Saglasnost za objavljivanje fotografija"), automatic removal when consent is withdrawn, and a lawyer check of the advertising rules.
2. Push the local commits and run the production migrations (clinic sites, photos, price list; `audit_action_index` and `google_calendar_sync` were applied in production on 2026-12-12, before the push). Set the production environment variables (section 6). Note for future deploys: booking, editing and status changes read `GoogleCalendarConnection`, so that table must exist wherever the code runs. Without the `GOOGLE_*` variables the feature stays off (no card, no sync).
3. Domain for clinic sites (wildcard) and adding domains through the Vercel API.
4. Fill the production demo data (waiting for OK).
5. Payments; data export; Turnstile on public forms; Supabase email template.
6. English article versions; legal texts reviewed by a lawyer.
7. Possible later: EUR column on the price list, promo prices, a page per service.

## 10. Changelog

- 2026-12-21: **GEO, step 4a: comparison article re-checked and extended to 13 programs** (website, sr, not pushed). Every competitor fact re-read on the vendor's own site on 21 Dec 2026 (Odontoa now lists SMS, says it issues no fiscal receipts; Dentio plans are by users and chairs, with a one-month trial). Added Odonta360, eStomatolog, Dentalino, IS Ordinacija, Klinika na klik and eDental, a "Kratak odgovor" list at the top, and updated recommendations and FAQ. A test keeps the number of compared programs equal to the description. No migration.
- 2026-12-21: **GEO, step 6: IndexNow** (website, not pushed). `/indexnow-key.txt` serves `INDEXNOW_KEY` (404 while unset); `pnpm indexnow <site>` checks the live key file and submits every sitemap URL to IndexNow (Bing, Yandex, Seznam, Naver). Not active yet: production needs `INDEXNOW_KEY` in Vercel, then a run after each content deploy. No migration.
- 2026-12-21: **GEO, step 7: `/llms.txt`** (website, not pushed). A Markdown summary of Mediva for AI tools (llmstxt.org layout), built from texts already on the site, so it stays in sync: what Mediva is, prices, the main pages, features and articles (Serbian), free forms and English pages. Before, `/llms.txt` answered with an error page. No migration.
- 2026-12-21: **Ad landing page `/sr/za-ordinacije`** (website, Serbian only, not pushed) for the Meta campaign: paper chart → electronic chart, what the app does, three start steps, Free and Pro, data access, four FAQ, sign-up and demo buttons (tracked as `signup_click`/`demo_click` with placement `landing_*`). noindex, not in the menu or sitemap, so its visits in Vercel are campaign visits; English path answers 404. "Start free" opens the app's sign-up with `?izvor=meta`, and the app records `source: meta` on the sign-up events (unknown values are dropped). Text in `website/src/content/clinic-landing.ts`; claims only what spec and the website FAQ already state (no patient-record export claim: there is none). App tests: 728, website tests: 127. No migration. To do after deploy: point the ad to https://www.mediva.rs/sr/za-ordinacije.
- 2026-12-21: **GEO, step 3: plain facts at the top of the main pages** (website, sr and en, not pushed). New lead texts on the home, pricing and about pages and a new site-wide description: what Mediva is, for whom (private dental practices and microbiology laboratories in Serbia), Free up to 100 patients, Pro €20 a month or €220 a year. About ends with "Mediva ukratko" (also what Mediva does not do: fiscal receipts, automatic SMS/Viber still in development). A test keeps the prices in these texts equal to `content/plans.ts`. No migration.
- 2026-12-21: **GEO, step 2: Mediva named on every page** (website, not pushed). Organization and WebSite markup moved from the home page to the layout of every page; articles by "Mediva tim" name the organization as author (by `@id`, with the About page), belong to the website and carry their URL. No migration.
- 2026-12-21: **GEO, step 1: prices and features in the product markup** (website, not pushed). SoftwareApplication on the home, pricing and laboratory pages now lists Free and Pro as offers in EUR (monthly and yearly), Serbia as the market and the available dental modules, so AI search tools can quote them. Prices come from `content/plans.ts`, the same source as the pricing page. No migration.
- 2026-12-19: **Free forms page: preview without a download.** "Pogledajte" on every card opens the pages of the form in a dialog, with the Word and PDF links. Website tests: 115. No migration.
- 2026-12-19: **Form templates on the website and in the app**. Free forms page, "Obrasci" in the app, Features card, Free plan line and in-app news. Based on documents supplied by the user, who confirmed permission to share them; names and contacts of the original practices removed, reference to the Law on Patients' Rights corrected, advance consent to any change of plan replaced, photo consent separated. Left out: the anaphylaxis protocol (drug doses) and the English implant consent. Open: review by a dentist (and a lawyer for the consents), a check of the Word files in Word. No migration.
- 2026-12-19: **Website: Instagram link in the footer**, below Facebook, on every page in both languages; opens in a new tab. No migration.
- 2026-12-19: **Fix: protocol list looked empty**. Choosing a day or laboratory loads the list at once (before, only after "Prikaži"), and an empty day says how many protocols other locations have, with a button to show them. The development warning about `<html>` attributes (start-up script for the splash screen) is marked as expected.
- 2026-12-19: **Website: Facebook link in the footer** (column "Kompanija"), on every page in both languages; opens in a new tab. No migration.
- 2026-12-19: **Laboratories for everyone released** (steps 1–5 below): `feature/lab-self-signup` merged into `main` and pushed; no migration. `pnpm dev` (app and website) accepts request headers up to 64 KB: cookies of all local projects share `localhost` and passed Node's 16 KB limit (HTTP 431).
- 2026-12-19: **Laboratories for everyone, step 5: website page for microbiology laboratories**. `/sr/resenja/mikrobioloske-laboratorije` and `/en/solutions/microbiology-laboratories`: path of a sample with four screens, what is and is not covered, plans, FAQ, own share image and structured data, in the sitemap. Every "start free" link on it opens `/signup?za=laboratorija`. Also: Rešenja shows both programs, a card on the Features page, one question each in the home and pricing FAQ, footer link and text. The home page headline and main menu stay dental. In the app, a self-registered laboratory's location is named after its town (it is printed on results), and a result does not repeat a town already in the address. No migration.
- 2026-12-19: **Laboratories for everyone, step 4: first steps for a laboratory**. "Početak rada" on Pregled: own prices, first patient, first protocol, first finished result; ticked from real data, hidden per member as in a clinic. No migration.
- 2026-12-18: **Laboratories for everyone, step 3: a laboratory can register on its own**. "Šta vodite?" at sign-up, `/signup?za=laboratorija`, laboratory wording in the form and in the e-mail to platform admins, e-mail footer "softver za ordinacije i laboratorije". At most 20 result e-mails in 24 hours on Free. No migration. Tests: 714.
- 2026-12-18: **Laboratories for everyone, step 2: Free and Pro include the laboratory module**. Protocols, results, reports and catalogs on Free (100 patients); amounts and payments from Pro (€20, the same as clinics). The plan and module pages show a laboratory only its own modules and limits. No migration.
- 2026-12-18: **Laboratories for everyone, step 1: no Biohem prices**. A new laboratory gets the ready-made analyses, organisms, antibiotics and comments, but every price is empty and it enters its own. Without a price the app says "cena nije uneta" (picker, protocol, protocol list, catalog) instead of 0 RSD or "plaćeno", and warns before the protocol is saved. The Biohem import fills Biohem's prices only into Biohem's catalog, where none is entered yet. No migration.
- 2026-12-18: **Fix (website): content was invisible for visitors with reduced motion**. The server sends scroll-in content hidden; with `prefers-reduced-motion` the browser rendered a plain element that never showed it. `Reveal`/`Stagger` now leave reduced motion to `MotionConfig` (`website/src/components/motion/reveal.tsx`). Website tests: 82.
- 2026-12-18: **In-app guidance released.** Production migrations `guide_state`, `guide_item_closed` and `tours_restarted` applied first (additive, RLS on), then `main` pushed. Website (sr, en): Features card "Vodič koji pokazuje gde se šta nalazi", module `guide`, one line in the Free plan. App tests: 692, website tests: 80.
- 2026-12-18: **In-app guidance, step 5b: tours for Kalendar, the patient record and patient finance, and "Pokreni ponovo"**.
- 2026-12-18: **In-app guidance, step 5a: tour component and the "Dobrodošli" tour**. Starts by itself once, only for new members; finishing or skipping is remembered on every device.
- 2026-12-18: **In-app guidance, step 4: tips**. One dashboard card at a time about an unused feature, at most one new tip per 10 days (user decision); `GuideSeenItem.closedAt` (migration `20261218130000_guide_item_closed`).
- 2026-12-18: **In-app guidance, step 3: news**. Gift icon with unread count, `/news` page and a dashboard card; `src/lib/guide/whats-new.ts`, `src/server/services/news.ts`. New rule in `CLAUDE.md`: every new user-facing feature gets a news entry in the same change.
- 2026-12-18: **In-app guidance, step 2: "Početak rada" hidden per member**. Hiding the dashboard list is stored in `GuideSeenItem` (`checklist.onboarding`), so it holds on every device; it was kept in the browser before (an earlier hide does not carry over). The list is no longer shown in support sessions.
- 2026-12-18: **In-app guidance, step 1: personal settings**. New page Moj nalog (`/account`) with switches for tours, tips and news; tables `GuidePreferences` and `GuideSeenItem` (migration `20261218120000_guide_state`).
- 2026-12-18: **Passkeys off in production** (not pushed). Hosted Supabase does not support WebAuthn as an MFA factor (dashboard offers only TOTP and phone; the Management API refuses it), so adding a passkey failed with 422. New `PLATFORM_PASSKEYS_ENABLED` (default off): without it there is no Bezbednost link or page, the passkey actions refuse, and `/platform/mfa` shows only the app code. Local: `"true"` in `.env.local`. Turn on in production once Supabase supports it. Tests: 632.
- 2026-12-18: **Passkeys for platform admins** (not pushed). Platforma → Bezbednost: add passkeys (device name) and remove them (never the last second factor); `/platform/mfa` confirms with a passkey first, the authenticator app code stays the fallback, and new admins still set up the app first. Browser ceremony via `mfa.webauthn` (`src/lib/supabase-browser.ts`, now also used by `/auth/callback`); the server checks the result and audits it (`src/server/services/platform-passkeys.ts`, `src/server/auth/supabase-mfa.ts`, `src/server/auth/mfa-factors.ts`). Local WebAuthn MFA enabled in `supabase/config.jsonc`. Passkeys live on the device (Touch ID, iCloud Keychain, Google Password Manager), not USB keys; biometrics or device PIN required. Tested by hand on localhost (add, sign in). Before deploying: enable WebAuthn MFA and set the WebAuthn RP ID and origin in the production Supabase dashboard. Tests: 629.
- 2026-12-18: **Website: early access removed, free sign-up is the main call to action** (sr, en). Every "Rani pristup" button, the hero badge, the home section and the FAQ now point to free registration (name and e-mail, Free up to 100 patients); header and mobile menu: "Počnite besplatno" first, "Zakažite prezentaciju" second. The presentation page has a "Ne morate da čekate prezentaciju" box with the sign-up button. Lead form: presentation or general question only. Early-access page deleted; old URLs redirect to sign-up (`next.config.ts`). Privacy policy unchanged (it still covers requests already sent). Website tests: 80.
- 2026-12-17: **Laboratory protocol on phones, sign-in tagline.** On a phone the price, result and status of an analysis sit below its name (they overlapped long names). The sign-in pages say "Softver za ordinacije i laboratorije" (`t.app.tagline`).
- 2026-12-17: **Website: Features page lists the clinic website and Google Calendar as available** (sr, en; one card each, the website moved out of "planned"). New rule in `CLAUDE.md`: every new user-facing feature gets a Features page card in the same change; `website/tests/modules.test.ts` fails when an available module has no card. Website tests: 75.
- 2026-12-17: **Website: Google Analytics 4 with consent**. `NEXT_PUBLIC_GA_MEASUREMENT_ID` set in Vercel (user, 2026-12-17). GA account and property "Mediva" created (Serbia time zone, RSD, data sharing with Google off, web stream `https://www.mediva.rs`). GA loads only after "Prihvatam"; the footer link "Podešavanje kolačića" withdraws consent, stops GA and deletes its cookies. Cookies stay on the website's host (not sent to the app or clinic sites); advertising features off. Privacy policy updated (sr, en), so `LEGAL_UPDATED` (the consent version stored with forms) is now 2026-12-17. Website tests: 69.
- 2026-12-17: **Website articles: readable tables.** On phones every table row is a card (`website/src/components/marketing/article-table.tsx`); a block can keep the table shape with `phoneLayout: "scroll"` (treatment plan template). On desktop, tables with up to 5 columns stay inside the text column. The cost table in the opening-a-practice article is split into three. Website tests: 58.
- 2026-12-17: **Website article: how to open a dental practice in Serbia** (sr, `/sr/resursi/kako-otvoriti-stomatolosku-ordinaciju-u-srbiji`, `website/src/content/article-opening-clinic-sr.ts`). Founder conditions, registration, tax, space/staff/equipment, X-ray, waste, fiscalization, records, data protection, cost categories (no amounts), FAQ and sources. Health, tax and records rules checked against the consolidated laws on 2026-12-17. Article link blocks can now also point to the home page. Meta description limit in the content test raised from 160 to 200 characters (user decision). Website tests: 55.
- 2026-12-16: **Website: Google Calendar on the site** (sr, en). Scheduling page: a fifth "how it works" step and a FAQ entry (one-way, each doctor connects their own account), meta description; Features card, home "Za stomatologe" card, the FAQ list of available features, and the Free plan list (available on all plans). Text polished by the user. New content test (`tests/google-calendar-copy.test.ts`). The feature is on in production (user confirmed 2026-12-16). Website tests: 52.
- 2026-12-16: **Fix: "Prima pacijente" on an existing staff member failed in production** ("Došlo je do neočekivane greške", Prisma P2028). `updateStaff` counted the user's other clinics on the global client inside its transaction; production has one connection per request (`connection_limit=1`), so the count waited until the transaction expired. The count now runs before the transaction. `tests/global-setup.ts` now runs the tests with `connection_limit=1` like production, so this class of bug fails locally too (the whole suite passes that way). Tests: 597.
- 2026-12-16: **Google branding verified and published:** logo (120×120) uploaded, Google verified the brand at once; the consent screen shows the Mediva name and logo. `docs/google-calendar.md` updated.
- 2026-12-16: **Google app published.** Google Cloud: all three scopes are non-sensitive, so no data-access verification is needed; publishing status set to "In production" (any Google account can connect; no 7-day expiry). Brand verification (name and logo on the consent screen) not done yet. `docs/google-calendar.md` updated.

- 2026-12-12: **Security, step 3: Content-Security-Policy for the clinic app** (main XSS defence). Per-request nonce from `src/proxy.ts`, `'strict-dynamic'`, Supabase as the only other origin, no plugins, `<base>`, foreign form targets or framing. Checked on a local production build in Chrome: sign-in, Početna, Kalendar, Pacijenti, odontogram and documents with no violations; an injected `onerror` handler and a `javascript:` link are blocked; requests to other sites are blocked, Supabase is allowed. Known limit: the static `_global-error` page has no nonce, so if the root layout itself fails, its "try again" button does not work (the page still shows). A generic rate limit for costly actions was left out: AI minutes, users and storage already have plan limits checked before the work starts. Tests: 596.

- 2026-12-12: **Security, step 2: hourly cap on new accounts.** At most 20 accounts per hour from all addresses together (counted from `signup_completed`), so a bot that rotates addresses cannot create accounts and send invitation e-mails without end; on top of the existing 5 per hour per IP. `startSignup` and `trackEvent` take an injected clock, so the sign-up tests no longer depend on earlier runs. Tests: 589.

- 2026-12-12: **Pushed `main`** (sign-in throttle and Google Calendar sync) after applying the production migrations `google_calendar_sync` and `audit_action_index`. Google Calendar stays off in production until `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GOOGLE_TOKEN_ENCRYPTION_KEY` are set in Vercel.

- 2026-12-12: **Google Calendar sync merged into `main`** (not pushed). App 587 and website 46 tests pass on `main`. Before deploying: migration `google_calendar_sync` (bookings depend on it), then optionally the `GOOGLE_*` variables (backlog item 2, `docs/google-calendar.md`).

- 2026-12-12: **Google Calendar sync, step 11: privacy policy and launch notes** (branch, not pushed). Website privacy policy (sr, en): new section "Google Kalendar" (what Mediva may do in the doctor's Google account, what is sent and not sent, encrypted token, deletion on disconnect, Limited Use sentence required by Google); the lead says this section concerns the app. `docs/google-calendar.md`: manual test (14 cases, incl. the API assumptions), production steps (env, `APP_URL`, test users) and Google verification texts (scope justification, demo video script, data handling). Open: a clinic-level switch for the owner; lawyer review of the new section. Website tests: 46.

- 2026-12-12: **Google Calendar sync, step 10: card on the calendar page** (branch, not pushed). Below the calendar, doctors (not other staff, not support sessions) see "Google Kalendar": "Poveži Google Kalendar" when not connected; when connected "Povezano kao …", last send time, appointments waiting and failed so far with the last error, "Pošalji ponovo" (makes all waiting jobs due now, also those that gave up, and sends them in the background) and "Prekini vezu" (second click to confirm; deletes the Mediva calendar in Google). A connection that needs a reconnect shows the reason and "Ponovo poveži". The `?google=` result after connecting is shown at the top. Hidden when the feature is not configured; a partial configuration is logged and the calendar keeps working (`isGoogleCalendarAvailable`). Service: `getGoogleCalendarStatus`, `retryGoogleCalendarSync`. Checked in Chrome at 1280 and 390 px. Known, unrelated: a hydration warning on `<html>` class (dev only).

- 2026-12-12: **Google Calendar sync, step 9: initial push and daily retries** (branch, not pushed). A (re)connect queues the doctor's appointments that have not ended and start within 90 days (not cancelled/no-show; already queued ones are kept) and sends them right after the redirect (`syncConnectionAfterResponse`). `processCalendarSyncJobsWithinBudget` runs batches of 50 until the queue is empty, a batch fails, or 25 s are used. The daily cron (`/api/cron/follow-up`) also runs due calendar jobs, separately from follow-ups (a failure in one never stops the other); its JSON reports `calendarSync`. The clock (`now`) is now part of the Google dependencies.

- 2026-12-12: **Google Calendar sync, step 8: bookings sync in real time** (branch, not pushed). Create, update and status change call `queueCalendarSync` inside their transaction: one query finds the connected calendars of the affected doctors (both when the doctor changes, also connections waiting for a reconnect) and re-arms one job each (attempts reset). The appointment server actions then call `syncAppointmentCalendarsAfterResponse` (`src/server/google/sync-after-response.ts`, Next `after()`): once the response is sent, it runs the jobs of those doctors including their waiting retries. Missing or broken configuration and Google failures are only logged; a booking never fails because of Google.

- 2026-12-12: **Google Calendar sync, step 7: job processor** (branch, not pushed). `src/server/services/google-calendar-sync.ts` `processCalendarSyncJobs(deps, { connectionIds?, limit? })`: runs due jobs (or, for given doctors, also jobs waiting for a retry), at most 50 per run, one access token per connection. Per job: replace the event, insert when missing, replace again on a race; or delete when the appointment is cancelled/no-show or now belongs to another doctor. A finished job is deleted only if it was not queued again meanwhile. Failures (`classifySyncFailure`): revoked access, unreadable token or a deleted Mediva calendar set the connection to `reconnect_required` (`lastError` `auth_revoked`/`token_unreadable`/`calendar_missing`) and keep the job; other errors retry the job after 1 min, 5 min, 15 min, 1 h, 3 h, 6 h, 12 h, 24 h, then wait for "Pošalji ponovo". Reconnecting after `calendar_missing` creates a new calendar.

- 2026-12-12: **Google connect: readable failure log.** The callback logs one text line (error class; for Google errors the operation, HTTP status and reason) because the dev log dropped the logged object. First live test failed because the dev server predated the new tables (restart `pnpm dev` after migrations).

- 2026-12-12: **Google Calendar sync, step 6b: connect routes** (branch, not pushed). `GET /api/google/connect` (signed-in doctor only) puts a random nonce plus the clinic id in an httpOnly, SameSite=Lax cookie (`mf_google_connect`, path `/api/google`, 10 minutes) and redirects to Google's sign-in with the nonce as `state`. `GET /api/google/callback` accepts Google's answer only if the state matches the cookie (timing-safe) and the doctor is still in the same clinic, completes the connect, deletes the cookie and returns to `/calendar?google=<connected|denied|invalid|forbidden|scope_missing|failed|unavailable>`. Failures are logged with error class and status only. `env.googleCalendar` reads the configuration; plan change: the connection card goes on the calendar page, not settings.

- 2026-12-12: **Google Calendar sync, step 6a: connect/disconnect service** (branch, not pushed). `src/server/services/google-calendar.ts`: only an active doctor's own login may connect (not reception, not support sessions); after Google's redirect it checks that calendar access was granted, reads the account e-mail, creates "Mediva – <clinic>" in the clinic's time zone (reused when the same Google account reconnects), stores the refresh token encrypted, audit `google_calendar.connected`. Disconnect deletes Mediva's calendar in Google, revokes access (best effort: works even if access was already revoked or Google is down), deletes the connection and its pending jobs, audit `google_calendar.disconnected`. OAuth client: sign-in link (`access_type=offline`, `prompt=consent`, scopes `openid email calendar.app.created`) and granted scopes. Tests use an in-memory fake Google (`tests/fakes/google.ts`).

- 2026-12-12: **Google Calendar sync, step 5: sync decisions** (branch, not pushed). `src/server/google/sync-plan.ts` (pure): cancelled and no-show appointments leave Google, all other statuses (also completed) stay; a change syncs the doctor's calendar, and both calendars when the appointment moves to another doctor; a job upserts only if the appointment exists, is shown and belongs to that calendar's doctor, otherwise removes.

- 2026-12-12: **Google Calendar sync, step 4: appointment → event** (branch, not pushed). `src/server/google/event-mapping.ts` (pure): title "Termin – <first> <last>", exact start/end with the clinic's time zone, location name and address, description with the chair and a link back to `/appointments/<id>`, event id = appointment UUID without hyphens (valid base32hex, so retries never duplicate). Appointment type, notes, phone and date of birth are not sent.

- 2026-12-12: **Google Calendar sync, step 3: Google API client** (branch, not pushed). `src/server/google/`: `http.ts` (injected fetch, 10 s timeout, `GoogleApiError` with status and Google's reason only; rate limits, 5xx and network failures are retryable), `oauth-client.ts` (code exchange requiring a refresh token, access-token refresh, revoke, account e-mail; a dead refresh token is `GoogleAuthRevokedError`), `calendar-api.ts` (create/delete Mediva's calendar; insert, replace, delete events with Mediva-chosen ids: 409 = already exists, 404/410 = not there). Plain REST via fetch, no package. To confirm in the manual test: replacing a deleted event with `status: confirmed` restores it.

- 2026-12-12: **Google Calendar sync, step 2: token encryption** (branch, not pushed). `src/server/google/token-crypto.ts`: AES-256-GCM with a random IV per value, stored as `v1.<iv>.<tag>.<ciphertext>` (base64url); a wrong key or a changed value fails with `TokenDecryptionError`, never with the value in the message. Node's built-in crypto, no package.

- 2026-12-12: **Google Calendar sync, step 1: schema and configuration** (branch `feature/google-calendar`, not pushed). Migration `google_calendar_sync`: `GoogleCalendarConnection` and `CalendarSyncJob` (composite tenant keys, RLS on, both tenant-scoped in `tenantDb()`). `readGoogleCalendarConfig` validates the three `GOOGLE_*` variables (all or none, client id format, 32-byte key). Backlog item 1 holds the plan and decisions.

- 2026-12-12: **Security, step 1: sign-in throttle** (branch `feature/security`, not pushed). Sign-in is refused for 15 minutes after 10 failed attempts on one address or 30 from one IP (same message whether or not the account exists), audited as `auth.login_throttled`. Migration `20261212200000_audit_action_index`: index on `AuditLog(action, createdAt)` for the throttles (local and test databases only; production after asking). Spec fix: self-registration is open in production. Tests: 478.

- 2026-12-11: **PWA: normal status bar instead of "black-translucent"** (user saw a white fade over the menu on iPhone, most likely iOS 26's edge effect over content under the status bar). The app now starts below a normal status bar; the navy strip and top safe-area padding are gone (bottom padding for the home indicator stays). The launch image still fills the screen, so the boot script measures the status bar (`screen.height - innerHeight`) and raises the splash logo by half of it (`--splash-shift`); checked in emulation: logo centre equal to the launch image's.

- 2026-12-11: **Fix (PWA, production): menu links showed an error/404 until a reload, and the page looked empty under the header after opening the app.** The splash hider removed `#app-splash` from the page by hand; the element belongs to React's tree (root layout), so the next client-side navigation crashed ("This page couldn't load"). The splash is now hidden (`is-gone`), never removed. Reproduced and verified with Playwright emulating an installed iPhone (4 menu navigations in a row, with the service worker active).

- 2026-12-11: **PWA (installable app) with an iPhone launch screen.** `src/app/manifest.ts` (standalone, navy `#153B53`), icons `/pwa/icon/{192,512,maskable-512}.png` and iPhone launch images `/pwa/splash/<w>x<h>` generated with `next/og` from the shared mark (`src/components/brand/mark-glyph.tsx`); 12 iPhone screens × portrait/landscape with exact media queries (`src/lib/pwa/splash.ts`), plus Apple's `apple-mobile-web-app-capable` tag (Next only writes the newer one). Status bar `black-translucent`, `viewport-fit=cover`, a navy strip under the status bar and safe-area padding; sticky headers sit below it. HTML splash `#app-splash` in the root layout: same navy and logo size/position as the PNG (checked: identical centre), spinner below, fades out when the app is interactive (`SplashHider`), only in the installed app and only on the first load of a session (inline boot script; 8 s CSS safety net). Minimal service worker `public/sw.js`: caches only `/offline.html` ("Nema internet veze"), never pages or data; registered in production only; served with no-cache headers. PWA paths are public in `src/proxy.ts`. Not done: iPhone "Add to Home Screen" hint, push notifications.

- 2026-12-11: **Support mode: platform admins can enter a clinic.** Platform → clinic page → "Podrška" → "Uđi u ordinaciju": the admin works in the clinic with the owner's permissions for 60 minutes (`SupportSession`, `src/server/services/platform-support.ts`), only with a verified second factor (aal2, like the platform panel). **For now, at the user's request (testing with clinics):** no reason is asked and entering/leaving is not written to the clinic's audit log (the `SupportSession` table is the record); every change made inside is in the clinic's audit log under the admin's name. To revisit later: require a reason and show the entry to the clinic. An amber "Režim podrške Medive" bar shows on every page with "Završi podršku". A support context has no membership (nil id): "my tasks" stay empty and follow-up contacts are not assigned to it. Context building in `tenant-context.ts` refactored into `buildContext`. Migrations `20261211150000_support_sessions`, `20261211151000_support_reason_optional`. Tests: 465.

- 2026-12-11: **E-mail to platform admins when a clinic registers through the website** ("Nova ordinacija se registrovala: <naziv>": clinic, city, owner name and e-mail, link to the platform page; no patient data). Sent to every platform admin after the clinic is created; best effort, a failed e-mail never fails the registration (`registerClinic` takes an injectable mailer; template `newClinicRegisteredEmail`).

- 2026-12-11: **Fix: inviting staff without a role showed an English validation text** ("Invalid input… undefined"). When no checkbox is ticked the browser sends no field; such groups now say "Izaberite bar jednu ulogu." / "Izaberite bar jednu analizu." (`checkedIds` in `src/lib/validation.ts`), and a role with no permission ticked is saved as a role without permissions.

- 2026-12-11: **Laboratory module released:** `feature/lab-module` merged into `main` and pushed (Vercel deploys); the three laboratory migrations applied to production first (additive, RLS on all eight new tables, checked). Not done in production yet: creating the laboratory itself (platform → Nova ordinacija → Vrsta ustanove: Laboratorija), its locations, and the Biohem data import.

- 2026-12-11: **UI fixes (user feedback).** (1) Date and time fields overflowed their cards (Novi termin: Datum/Početak; Novi pacijent: Datum rođenja): the shared form field and input now allow shrinking (`min-w-0` in `FieldShell`/`inputBase`, `src/components/form.tsx`), which fixes every form; the appointment time row gives the date a wider column. (2) The menu (narrow screens) and the protocol "Više" menu stayed open after a click: new `DropdownMenu` (`src/components/shell/dropdown-menu.tsx`) closes after a link is used, when the page changes, on a click outside and on Escape. Checked headless at 1440 and 820 px wide.

- 2026-12-11: **Fix: location switcher in the menu jumped back.** The switch worked (cookie set), but React resets a form after a form action, so the select showed the old location and the page did not refresh. New `LocationSwitcher` (`src/components/shell/location-switcher.tsx`): controlled select, calls the action and refreshes the page; plain form kept for no-JavaScript. Applies to every institution with more than one location. Checked in the browser.

- 2026-12-11: **Protocol data can be corrected; antibiogram classes open by default.** "Izmeni podatke" in the protocol header edits diagnosis, "Ko šalje" and **Trudnica** (pregnancy belongs to the protocol, i.e. the visit, not the patient record), while the protocol is not cancelled (`updateLabProtocolDetails`, audit `lab.protocol_updated` with the changed field names only). A pregnant protocol shows a "Trudnica" badge in the header and a "trudnica" mark in the protocol list. Antibiogram classes are all open by default (each can still be folded; search stays). Tests: 449.

- 2026-12-11: **Protocol page redesigned** (user feedback: everything stacked and muddled). Header with number, status, patient, location, time, referred by, diagnosis and the actions (Nalaz PDF, Pošalji e-mailom, "Više" → storno with reason). Analyses as a folded list (one open at a time, `<details name>`), each row showing a one-line result summary, price and status; the first analysis waiting for a result opens by itself. Antibiogram: search ("cipro"), classes folded unless they have values, entered/total per class. "Sačuvaj i završi" saves and marks the analysis done in one step. "Dodaj analize" opens the same searchable picker as a new protocol and adds several at once (`addLabAnalyses`; the single-analysis service and the dropdown were removed). Right column: Naplata (summary, "Naplati" opens the payment form) and Istorija (`getLabProtocolHistory`, from the audit log). Shared picker `src/components/lab/test-type-picker.tsx`. Tests: 446.

- 2026-12-11: **Logo in the institution settings:** a "Logo" card on Podešavanja → Ordinacija/Ustanova uploads, replaces or removes the institution's logo (same private bucket, browser resize to PNG, magic-byte check). Managing the logo needs only `clinic.settings.manage`; other website photos still need the website module. The upload helper is shared with the site wizard (`src/components/site-photo-upload.ts`). The logo shows in the menu, on patient treatment plans and on laboratory results (a damaged logo is skipped, the result is still issued). For a laboratory the settings form hides scheduling (slot step, double booking) and speaks of "ustanova". Tests: 444.

- 2026-12-11: **Settings for a laboratory:** the dental-only tabs (Sajt ordinacije, Kalendar, Cenovnik) are hidden and the first tab is called "Ustanova" (`settingsTabsFor`). Tests: 437.

- 2026-12-11: **Laboratory overview ("Pregled")**, ported from Biohem's uncommitted dashboard (user: those changes are valid). `/lab/overview`, first in the laboratory menu and its start page: year chips; tiles for analyses this year and this month, value of analyses (at ordering prices, `finance.read` only), analyses in work, share of positive finished results; grouped bar charts per month and lab (count, value), per lab, per kind of analysis; a monthly table. Charts are plain SVG (`src/components/lab/charts.tsx`, no chart library), categorical colors validated, legend and table because the second color is below 3:1 contrast. Aggregation in `src/lib/lab/overview.ts` (months in Belgrade time). Biohem's other uncommitted changes need nothing here (two organisms already in the catalog; HTML escaping in its e-mail does not apply to the PDF). Tests: 435.

- 2026-12-11: **Protocol list filters** in the same style as the reports page: large day, search and lab fields, quick days (Danas, Juče) and status chips (`src/app/(app)/lab/filters.tsx`; shared field styles in `src/components/lab/filter-styles.ts`).

- 2026-12-11: **Laboratory reports page** (user feedback: a Biohem report was missing, reports could not be printed separately, filters too small). `/lab/book` is now "Izveštaji" with Biohem's three reports, one at a time, each with its own printed heading (lab, location, report, period, generated at) and print button: "Knjiga protokola" (daily report, CSV export), **"Analize po pacijentima"** (new; Biohem's "Analize u vremenskom okviru": per patient each protocol with analyses and "Direktiva", without cancelled ones; `getAnalysesByPatient`) and "Broj analiza po vrsti" (with total). New filter panel: large report cards, large date and lab fields, quick periods (Danas, Juče, Ova nedelja, Ovaj mesec, Prošli mesec). Tests: 430.

- 2026-12-11: **Laboratory module, step 10: Biohem import** (branch, not pushed). `src/lib/lab/biohem-import.ts` validates the export and maps it (names title-cased, invalid JMBG dropped and counted, deleted patients archived, deleted analyses cancelled, COVID tests as read-only history, year of the protocol number in Belgrade time). `src/server/services/lab/biohem-import.ts` imports in one transaction (dry run = rolled back), re-runnable (`legacyId`, patients by evidencioni broj), skips protocols without a number, without a known lab or whose number is taken, cancels protocols whose analyses were all deleted, raises protocol counters past the last imported number and Biohem's own counter, raises the patient-number counter; audit `lab.biohem_imported` (counts only). Scripts: `scripts/import-biohem.ts` (local only, prints counts) and `~/workspace/biohem-2/scripts/export-for-mediva.mjs` (new file there, not committed). Tests: 429.

- 2026-12-11: **Laboratory module, step 9: protocol book and reports** (branch, not pushed). `/lab/book` ("Knjiga protokola" in the menu; needs `lab.read` and `patients.read`): every protocol of a period in number order per location and year, cancelled ones included with their reason, results in words, prices for users with `finance.read`, total without cancelled protocols; per sequence the first and last number, count, cancelled count and any missing numbers (possible only from imported data). "Broj analiza po vrsti" for the period. CSV export (`/lab/book/export`, one line per analysis, audited as `report.exported`), print button. CSV helper moved to `src/lib/csv.ts` (shared with the accountant export). Tests: 411.

- 2026-12-11: **Laboratory result PDF redesigned** after user feedback ("the live PDF does not look like the mockup"): it now follows mockup screen 5. Header with logo, lab name and contact on the left and "PROTOKOL BR. 000184 / 2026" on the right, teal rule, centred title "NALAZ MIKROBIOLOŠKOG ISPITIVANJA", grey patient box in two columns (name, evidencioni broj, date of birth, sex, JMBG, referred by, diagnosis, received, issued), numbered analyses with a hairline, bold result, antibiogram in two columns with dashed lines and the S/I/R legend, comment, signature block with the lab's footer text, "Stranica X od Y" on every page. Bold is drawn by outlining the one bundled font weight. The demo lab seed sets placeholder contact and footer text. No QR code yet (needs a verification link).

- 2026-12-11: **Laboratory module, step 8: result PDF and e-mail** (branch, not pushed). New dependencies `pdf-lib` and `@pdf-lib/fontkit` (approved; fontkit is needed to embed a font with č, ć, š, ž, đ). Font: Geist Regular (OFL) in `src/server/lab-fonts/`, included in deployments via `outputFileTracingIncludes`; characters it lacks (β) are written out. `/lab/[id]/nalaz`: A4 PDF laid out like Biohem's (lab contact and logo, patient data, protocol number and date, result per analysis, antibiogram by class in catalog order, S/I/R legend, footer text) for a completed protocol only. "Pošalji e-mailom" sends the PDF to the patient's address through Resend on a button press (attachments added to the mailer); audit `lab.result_emailed` without the address. Migration `20261211140000_lab_result_footer`: `TenantSettings.labResultFooter` (e.g. who verifies results), edited on Analize i šifarnici. Tests: 399.

- 2026-12-11: **Laboratory module, step 7: payments** (branch, not pushed). Migration `20261211130000_lab_payments`: `Payment.labProtocolId` (optional, composite FK; local and test databases only). A protocol is charged the sum of its analyses that are not removed; a cancelled protocol is charged nothing. Protocols count in the patient's balance (finance tab lists "Laboratorija – protokol …") and in receivables (business report; aging by the latest charge). Protocol page: "Naplata" card (charged, paid, due, payments, payment form for `finance.write`); protocol list: "Naplata" column for users with `finance.read`. A payment can only be linked to an open protocol of the same patient. Tests: 385.

- 2026-12-11: **Laboratory module, step 6: screens** (branch, not pushed). Menu for a laboratory: Protokoli, Pacijenti, Analize i šifarnici (no dashboard or calendar; `/` opens `/lab`). `/lab`: protocols of a day at the user's location (or all locations), status filter, search by number or patient name. `/lab/new`: pick a patient, then diagnosis, "Ko šalje", pregnant and analyses with a running total. `/lab/[id]`: protocol header, each analysis with its result form (negative/positive, isolates with organism and colony count suggestions, R/I/S antibiogram by Biohem's classes, ready-made comments, "Direktiva"), "Gotovo" / "Vrati u rad", remove an analysis without a result, add an analysis, cancel the protocol with a reason. `/lab/catalog`: prices and names, organisms, antibiotics and comments, switch entries off. Patient record: "Protokoli" card with "Novi protokol"; no "Zakaži termin" in a laboratory. Fix: a protocol's `createdAt` is the service's clock. Local demo laboratory script. Tests: 377.

- 2026-12-11: **Laboratory module, step 5: catalogs** (branch, not pushed). A new laboratory gets Biohem's catalogs (`src/lib/lab/biohem-catalog.ts`): every orderable test combination with Biohem's name and price (per type, sub-type or culture; codes `TYPE[:SUB[:CULTURE]]` for the import; two stool sub-types Biohem no longer offers are kept switched off), 46 organisms, antibiotics in Biohem's 25 classes and order, and Biohem's ready-made comments. Service `src/server/services/lab/catalog.ts`: read (`lab.read`); edit a test type and price, add organism, antibiotic or comment, switch entries off (never deleted) with `lab.catalog`; audited as `lab.catalog_changed`. Tests: 369.

- 2026-12-11: **Laboratory module, step 4: protocol service** (branch, not pushed). `src/server/services/lab/`: `createLabProtocol` (patient, location, diagnosis, pregnant, referred by, one or more analyses; price copied at ordering; archived patients, inactive and archive-only test types rejected), `addLabAnalysis`, `cancelLabAnalysis` (only without a result; kept as cancelled), `cancelLabProtocol` (reason required; number stays used; no changes afterwards), `saveLabResult` (negative/positive, comment, "Direktiva", isolates with antibiogram; re-saving replaces isolates; a finished analysis must be reopened first), `markLabAnalysisDone` (needs a result; protocol completed when all remaining analyses are done), `reopenLabAnalysis`, `getLabProtocol`. Every change is in the audit log (no patient data in metadata). Permissions: `lab.write` to change, `lab.read` to view. Tests: 352.

- 2026-12-11: **Laboratory module, step 3: protocol numbers** (branch, not pushed). `allocateProtocolNumber` (`src/server/services/lab/numbering.ts`): one atomic upsert on `TenantCounter` with key `lab_protocol:<locationId>:<year>`, inside the creating transaction, so concurrent protocols never share a number and a failed create uses none. The year is the calendar year in the lab's time zone. `raiseProtocolCounter` (for the Biohem import) moves the counter up to the last imported number, never down. Shown as six digits (`000184 / 2026`, `src/lib/lab/protocol-number.ts`). Tests: 327.

- 2026-12-11: **Laboratory module, step 2b** (branch, not pushed): the platform chooses the kind of institution when creating one ("Vrsta ustanove": stomatološka ordinacija or laboratorija; recorded in the audit log). System roles per kind (`SYSTEM_ROLES_BY_VERTICAL`): a laboratory gets Vlasnik, Administrator, **Laboratorijski tehničar** (new: patients, protocols and results, documents, read finance), Recepcija (now also `lab.read`/`lab.write`) and Knjigovođa (now also `lab.read`). A laboratory gets no chairs, appointment types or dental price list. Tests: 315.

- 2026-12-11: **Laboratory module, step 2: schema** (branch `feature/lab-module`, not pushed). Migration `20261211120000_laboratory` (8 tables, RLS block; applied to the local and test databases only). Catalogs: `LabTestType` (one row per orderable combination, price, kind `culture` or read-only `covid_legacy`), `LabCommentTemplate`, `LabOrganism`, `LabAntibiotic` (with class). Results: `LabProtocol` (location, year, number unique per location and year, diagnosis, pregnant, referred by, status open/completed/cancelled, cancel reason, `legacyId` for a re-runnable import) → `LabAnalysis` (price at ordering, result, comment, Biohem's "Direktiva", done, cancelled) → `LabIsolate` (organism and colony count as text) → `LabSusceptibilityResult` (antibiotic name, R/I/S). Results keep names as text so an issued result never changes when a catalog entry is renamed. All in `TENANT_MODELS`, composite foreign keys. Tests: 310.

- 2026-12-11: **Laboratory module, step 1** (branch `feature/lab-module`, not pushed): modules now list the kinds of institution they exist for (`verticals`); new module `laboratory` (Laboratorija) for `Tenant.vertical = laboratory`, with permissions `lab.read`, `lab.write`, `lab.catalog` (`lab.read` stays readable when the plan lapses). A laboratory gets laboratory, documents, finance and business; dental-only modules (clinical, followup, website, AI dictation) are never available to it, and lab permissions never to a dental clinic. `TenantContext.vertical` added; module settings, role editor and platform checkboxes show only the modules of the institution's kind. No migration. Tests: 304.

- 2026-12-11: **New article** `/sr/resursi/plan-terapije-za-pacijenta-sablon` ("Plan terapije za pacijenta: šta treba da sadrži (sa šablonom)"): what a patient-facing plan should contain, plus a copyable template; no clinical advice. Text edited by the user. Three meta descriptions shortened to at most 160 characters; new content test (unique slugs, related articles exist, meta length). Website tests: 46.
- 2026-12-11: **SEO: company data for search engines.** The home page's Organization markup now has the Mediva logo (`/mediva-logo.png`), `sameAs` links to the LinkedIn, Instagram and Facebook profiles, the founder (Filip Antić, LinkedIn) and the contact e-mail when `NEXT_PUBLIC_CONTACT_EMAIL` is set. Goal: Google ties the profiles and the brand to mediva.rs (the query "mediva" ranked about 40th). Website tests: 42.
- 2026-12-10: The patient version of a treatment plan (print / PDF) shows the clinic's logo next to its name when the clinic has uploaded one (same logo and members-only route as the menu).
- 2026-12-10: **AI dictation feels faster:** dictation is now two steps (transcript shown first, then the note fields), and the audit log records how long each step took. Eval (100 dictations, same run): Haiku 5.5 at effort `medium` 100/100, median 4.7 s; at `low` 100/100, median 2.2 s (on one long real dictation: about 11 s → 8 s). Default effort is now `low`. Tests: 297.
- 2026-12-10: **Fix (AI dictation):** "Razlog dolaska" was dropped when the AI changed a word ending in its quote ("bol" for dictated "bola"). Quote matching now accepts different Serbian word endings (numbers and short words still exact) and keeps the dictation's own words; the prompt also asks for exact endings. Tests: 294.
- 2026-12-10: **Fix (production):** the home page (dashboard counts) and adding a patient (patient number) failed with `relation "Appointment"/"TenantCounter" does not exist` because hand-written SQL relied on the pooler's search_path; all raw SQL now names the `app` schema. Tests: 284.
- 2026-12-10: **Branding in the app:** Mediva mark in the menu, sign-in pages, platform, browser and home-screen icons (Next default favicon removed); the clinic's logo in the menu (members only). Tests: 283.
- 2026-12-09: **Quick add of a patient while booking** (name + phone, duplicate check by name and phone, inline in the appointment form) and the **"Nepotpun karton"** badge (no date of birth or phone). Tests: 280.
- 2026-12-09: **Resend an invitation:** "Pošalji pozivnicu ponovo" for invited clinic owners (platform → clinic page) and invited staff (Podešavanja → Tim → zaposleni). Sends a fresh link in our Serbian e-mail; if the person already opened an earlier link (address confirmed, no password yet), a set-password (recovery) link is sent instead (checked on local Supabase). Only for invited members, at most 3 per person per 15 minutes, audited (`staff.invite_resent`, `platform.owner_invite_resent`), never deletes the login on failure. Tests: 267.
- 2026-12-06: Product video "Jedan pacijent, jedan dan" (~52 s, 1920×1080): `video/story/record-story.mjs` really performs the story in the local demo (site request, booking, chart, odontogram, dictation, plan, balance, follow-up) and `render-story.mjs` composes it with cursor, camera, clock and captions → `video/out/mediva-jedan-dan.mp4`. Local demo reception login also has a local-only password in `.env.local`.
- 2026-12-06: Website hero video: `video/` can render a 15 s 1920×1080 loop (`pnpm hero`, real screens from the local demo, no captions). Not yet placed on the website. Local demo dentist login has a local-only password in `.env.local` (`LOCAL_DEMO_DOCTOR_PASSWORD`) for captures.
- 2026-12-06: Odontogram prosthetics (option A, no migration): new findings "Most – član" (pontic: faded tooth + bridge bar, no ring), "Totalna proteza" and "Parcijalna proteza" (faded tooth + P); "bridge" is now labelled "Most – nosač" (code unchanged). Material and shade go in the note. Option B (bridge/denture as one grouped record with material and shade fields) deferred until clinics ask. Tests: 261.
- 2026-12-06: Odontogram: a bridge now has its own marker (ring plus a bar across the top, so neighbouring abutments and pontics read as one piece); a crown stays a ring. Unit tests for the tooth glyph. Tests: 258.
- 2026-12-06: **E-mail for website requests:** owner and reception get "Novi zahtev za termin sa sajta" (no patient name or phone; button to /settings/site). Sent after the request is saved; failures are logged, the request stays. Tests never send real e-mail (`RESEND_API_KEY` cleared in `tests/setup.ts`). Tests: 255.
- 2026-12-05: Pricing page: removed the "Šta još nije konačno" note (payment method); app plan settings no longer say prices/VAT/payment are not final. Instagram `mediva_rs` live (Business, linked to the Facebook page); first 3 posts and the 10-slide feature carousel published, posts 3, 5, 6, 7 scheduled 7–10 Dec.
- 2026-12-05: **Mailbox `office@mediva.rs` on Zoho Mail** (Forever Free, EU data centre; admin login is office@mediva.rs). Vercel DNS: Zoho verification TXT, MX `mx.zoho.eu`/`mx2`/`mx3` (10/20/50), root SPF `include:zohomail.eu`, DKIM `zmail._domainkey`. Resend sending (subdomain `send`, `resend._domainkey`) unchanged. Social: 30 posts for Instagram/Facebook drafted (`marketing/social/`, review page shared), outreach list of Belgrade clinics kept local only (`marketing/outreach/`, gitignored).
- 2026-11-28: Phases 1–5 (foundation, dental MVP, AI dictation, follow-up, locations, business), platform admin.
- 2026-11-29: Marketing website phases 1–5 and redesign; freemium plans; app moved to fra1; speed work.
- 2026-11-30: Clinic website (wizard, 3 looks, requests, subdomains), local demo clinic, readable request form.
- 2026-11-30: Site photo uploads (cover, gallery, per dentist); Free storage lowered to 250 MB.
- 2026-12-01: Full price list grouped by category, `/cenovnik` page, hideable categories. This spec file added.
- 2026-12-01: Premium clinic-site package 1 approved and specified (section 9, item 0b).
- 2026-12-01: Premium clinic sites package 1 built (motion, glass header, gallery view, Viber/WhatsApp dock, open-now badge, logo). Migration `20261201100000_site_premium`. Video parked.
- 2026-12-04: **Self-registration open** (app `PUBLIC_SIGNUP_ENABLED=true`; website `NEXT_PUBLIC_SIGNUP_URL=https://app.mediva.rs/signup`, so "Počnite besplatno" goes straight to sign-up). Vercel Web Analytics on the website (cookieless). Social: LinkedIn company page `linkedin.com/company/mediva-rs`, Facebook page "Mediva" (sign-up button), brand images in `marketing/brand/`. Supabase Pro (backups) still pending; it matters now that anyone can register.
- 2026-12-04: **SEO on:** indexing enabled (`NEXT_PUBLIC_ALLOW_INDEXING=true`), Google Search Console verified for the whole domain `mediva.rs` (DNS TXT in Vercel), sitemap submitted, indexing requested for /sr, /sr/resenja/stomatoloske-ordinacije and /sr/cene. Clinic sites: canonical URL, footer link to Mediva, test sites hidden via `SITES_NOINDEX`. Privacy policy names Filip Antić (office@mediva.rs) as controller until a company exists.
- 2026-12-04: Pricing decided: Free + Pro €20/month (€220/year), up to 3 dentists in Pro (new `dentists` limit, enforced when a dentist is added or re-activated), free data migration; larger practices "Klinika, po dogovoru".
- 2026-12-04: **Live on mediva.rs.** `www.mediva.rs` (main; `mediva.rs` redirects) = website, `app.mediva.rs` = app, `*.mediva.rs` = clinic sites; Resend domain verified (EU) with DKIM/SPF/DMARC in Vercel DNS. Tested in production: pages, clinic-subdomain routing, website → app leads, Serbian password-reset e-mail delivered.
- 2026-12-04: Renamed MEDORA → **Mediva** across the app, website, emails and docs (technical identifiers kept).
- 2026-12-02: AI eval: Haiku 5.5 got 100/100 synthetic Serbian dictations right after the field-rule prompt fix; switched the default to Haiku 5.5 on 2026-12-03. Market research on adjacent verticals noted in backlog item 0c.
- 2026-12-01: Instagram reel brief and storyboard added to the backlog (section 9, item 0).
- 2026-12-01: Reel step 1: `video/` package (Playwright, bundled fonts, `node --test`), excluded from root lint and typecheck.
- 2026-12-01: Reel step 2: `video/capture.mjs` captures real screens (incl. a real dictation run and a site request) from the local Osmeh demo; site scene moved from Bela Rada to Osmeh.
- 2026-12-01: Reel step 3: frame-timed composition of all 10 scenes (real screens, camera moves, count-ups from captured amounts, phone mockup, outro) and `pnpm render` (draft/final PNG frames).
- 2026-12-01: Reel step 4: `pnpm encode` (ffmpeg, H.264 High, yuv420p, faststart); first full draft rendered for review.
- 2026-12-01: Reel rebuild step 1: captures at 3×, patient karton screen, `pnpm capture --only=<group>` (merges into the manifest; app screens saved before the rate-limited site request), crop boxes for note fields; storyboard 7–11 s now karton → odontogram; local Osmeh demo data tidied via the app.
- 2026-12-01: **Pushed to production** (831c0a8) and all migrations through `20261201100000_site_premium` applied. Clinic-site environment variables still to be set in Vercel (section 6).
