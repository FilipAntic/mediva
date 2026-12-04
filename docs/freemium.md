# Freemium: Free / Pro / Business

## Implemented

**Where plans are defined: `src/server/plans.ts`.** It holds the plans, prices, limits and included modules. Changing a number there changes:
- the server-side checks;
- the in-app plan page;
- the platform admin page.

The website keeps its own copy in `website/src/content/plans.ts` plus the pricing texts. **The two must be kept in sync.**

| | Free | Pro | Business |
|---|---|---|---|
| Price | €0 | €20 / month per clinic, or €220 / year (one month free); final, not in the VAT system | custom ("Klinika") |
| Team members (active + invited) | 2 | 10 | no limit |
| Active patients (not archived) | 100 | no limit | no limit |
| Locations | 1 | 1 | no limit |
| Document storage | 500 MB | 10 GB | 50 GB |
| AI dictation per month | — | 300 min | 1,000 min |
| Modules | chart and plans, documents | + finance, follow-up, business reports, AI | everything |

**Every plan includes:** patients, medical history, calendar, staff and roles, price list, odontogram, treatment plans, visits and signed notes.

**Subscriptions.**
- There is one `Subscription` per clinic, with plan, status (`active` / `past_due` / `cancelled`), billing period, paid-until date, grace period, per-clinic limit overrides and a note.
- A cancelled plan stays in effect until the paid period ends. A past-due plan stays until the grace period ends. After that the clinic falls back to Free.
- New clinics start on **Free**.
- Clinics that existed before this change were moved to **Business** in the migration, so they keep everything they have.

**Enforcement on the server.**
- Plans are applied in the same central place that already handles modules.
- When a module isn't in the plan, writing is blocked but **reading stays**. Signing clinical notes is always allowed.
- Quotas are checked inside the same transaction as the insert, behind a per-clinic advisory lock, so parallel requests can't get past a limit. This is tested.

**Limits never delete or hide data.** Archiving patients frees up places.

**Upgrade.**
- The clinic sends a request from Settings → Paket; it appears in `/platform/growth`.
- The platform admin changes the plan manually on the clinic's page.
- **No payment provider is connected, and no payment is simulated.**

**Self-registration** (behind `PUBLIC_SIGNUP_ENABLED`, **off in production**):
1. The person enters name and email. The app sends a link through the existing invitation mechanism, so Supabase's public sign-up stays disabled.
2. The person confirms their email and sets a password.
3. They create the clinic and accept the terms and data processing agreement (the version is recorded on the clinic).
4. They set working hours, chairs and the calendar step.
5. The dashboard shows a checklist.

Protection: rate limiting per IP, a honeypot field, and no way to tell from the response whether an email already exists.

**Analytics.** Events are stored in the `ProductEvent` table: names and small counters only, never patient data. The funnel is shown at `/platform/growth`.

## Decisions for the product owner
1. ~~VAT and currency~~ decided 2026-12-04: EUR, final price (not in the VAT system). Still open: how clinics pay (invoice or card), and from when.
2. Is 300 AI minutes a month for Pro sustainable? This must be checked against ElevenLabs and Anthropic costs.
3. Limits: Free storage (500 MB), Pro team size (10), and whether Pro should allow a second location.
4. The terms of use and the **data processing agreement** must be written and reviewed by a lawyer before `PUBLIC_SIGNUP_ENABLED=true`. Then set `TERMS_VERSION`, `TERMS_URL` and `DPA_URL`.
5. Bot protection (Turnstile or hCaptcha) before public sign-up. This needs keys, which you would create.
6. Before sign-up goes live, paste `supabase/templates/invite.html` into Supabase → Email Templates → Invite. It now has a sign-up variant.
7. A full data export for a clinic (for leaving Mediva or for audits) doesn't exist yet. It's recommended before charging for plans.
