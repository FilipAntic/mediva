# Mediva — Security & Privacy Review Checklist

Mediva processes **health data** (a special category of personal data). This checklist must be completed
and signed off before any real patient data is entered. It is a working engineering checklist, not legal advice —
items marked ⚖️ need review by a qualified lawyer / data-protection officer.

Legend: ✅ implemented in code · 🔶 partially / needs configuration · ⬜ open

## 1. Legal & contractual ⚖️
- ⬜ Legal basis for processing health data under the Serbian Law on Personal Data Protection (ZZPL) and healthcare documentation rules
- ⬜ Clinic ↔ Mediva data processing agreement (Mediva is a processor for each clinic)
- ⬜ DPAs with sub-processors: Supabase, Vercel, e-mail/SMTP provider; record data locations (EU region) and transfer basis
- ⬜ Retention periods for medical documentation and audit logs (Mediva never hard-deletes patients from the UI; archive only)
- ⬜ Procedure for data-subject requests (access, rectification, restriction) consistent with medical-record retention duties
- ⬜ Records of processing activities; DPIA for health-data processing
- ⬜ Privacy notice for patients and staff; consent wording for reminders (consents are recorded with history ✅)
- ⬜ AI dictation (Phase 3): DPAs with ElevenLabs (speech-to-text) and Anthropic (extraction); transfer basis; zero-retention / EU residency where available
- ✅ AI dictation is off by default per clinic; enabling requires an owner/admin confirmation (audited)
- ✅ Dictation audio is never stored by Mediva; no patient identifiers are sent to AI providers (staff instructed not to say names)
- ✅ AI output validated server-side: verbatim evidence required per field, FDI tooth checks, no model-computed dates; dentist signs every note
- ✅ AI provenance kept: transcript, extraction, model, and `aiAssisted` flag on note versions; audit logs contain metadata only

## 2. Tenant isolation & authorization
- ✅ Server-side permission checks in every service function (`assertPermission`)
- ✅ `tenantDb()` injects `tenantId` into every query; throws on explicit cross-tenant ids
- ✅ Composite foreign keys `(tenantId, id)` — database rejects cross-tenant links
- ✅ App tables in non-exposed `app` schema; RLS enabled (deny-all) and privileges revoked from `anon`/`authenticated`
- ✅ Platform admins have no implicit access to clinic data; the platform panel shows clinic metadata and aggregate counts only
- ✅ Module switches enforced server-side (permissions of inactive modules removed when the context is built)
- ✅ Lock-out protection (last owner, self-deactivation, owner role changes)
- ✅ Automated tests for cross-tenant access and role boundaries (`tests/integration`)
- ✅ Guard test: every model with `tenantId` must be scoped by `tenantDb()` or be a documented exception (`tests/unit/tenant-models.test.ts`)
- ✅ CSV exports neutralize spreadsheet formulas (CSV injection) and are audited
- ⬜ Controlled, justified, audited "break-glass" support access (not implemented — currently impossible by design)
- ⬜ Periodic access review report per clinic

## 3. Authentication & sessions
- ✅ Supabase Auth; JWT verified server-side (`getClaims`) on every request; membership status re-checked per request
- ✅ Public sign-up disabled; staff join only by invitation
- ✅ Password policy: ≥10 chars, upper/lower/digit (configure the same in the cloud project 🔶)
- ✅ No account enumeration in password reset; open-redirect protection on `next` parameter
- ✅ Dedicated auth cookie name; HttpOnly, SameSite=Lax, Secure in production
- 🔶 Login rate limiting relies on Supabase Auth limits — review limits in the cloud project
- ✅ MFA (TOTP, session `aal2`) required for the platform panel
- ⬜ MFA (TOTP) for clinic owners/admins — recommended before production
- ⬜ Session lifetime / inactivity timeout policy for shared clinic computers

## 4. Data protection
- ✅ TLS (Vercel/Supabase); HSTS in production
- 🔶 Encryption at rest — provided by Supabase (verify plan/region)
- ⬜ Backups: Supabase Pro daily backups (+ PITR if required); restore drill documented
- ✅ Patient lists exclude medical data and national ID; medical history separated and permission-gated
- ✅ Audit log: append-only, no health data in metadata; records views of medical data
- ✅ Errors shown to users never contain data; unexpected errors logged without payloads
- ✅ Authenticated responses sent with `Cache-Control: private, no-store`; Next.js data caching disabled
- 🔶 Dev server request logs include URLs — never use real data in development
- ⬜ Third-party monitoring (Sentry etc.) must be configured to scrub PII/PHI before enabling
- ✅ File storage: private bucket, direct upload via one-time signed URL, magic-byte verification, 60 s signed download URLs, every access audited
- ✅ Signed clinical notes immutable at DB level (trigger); amendments versioned with mandatory reason
- ✅ Chart findings, treatments and payments are never deleted (resolved / voided with reason)
- ⬜ Malware scanning of uploaded files (consider before accepting files from patients)

## 5. Application security
- ✅ Server-side Zod validation for every write
- ✅ Prisma parameterized queries; raw SQL only with bound parameters
- ✅ Next.js Server Actions origin checks (CSRF); no state-changing GET routes
- ✅ Security headers: X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy
- ⬜ Content-Security-Policy (nonce-based) — add before production
- ⬜ Dependency vulnerability scanning in CI (e.g. `pnpm audit`, Dependabot)
- ⬜ Secrets only in Vercel/Supabase env settings; rotate the Supabase secret key on staff changes

## 6. Operations
- ⬜ Incident response procedure and contact list; breach notification process (Poverenik) ⚖️
- ⬜ Production access limited to named operators with MFA
- ⬜ Migration procedure: review SQL, back up, `pnpm db:deploy`, verify
- ⬜ Uptime monitoring and alerting
