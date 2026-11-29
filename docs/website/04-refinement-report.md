# MEDORA website — refinement and conversion report

## 1. What was implemented

### Homepage message (hero)
- **Headline:** "Vodite ordinaciju. Ne dozvolite da administracija vodi vas." (en: "Run your practice. Don't let the paperwork run you."). Larger type than before.
- **Supporting copy:** as in the brief.
- **Primary CTA:** "Isprobajte interaktivni demo" → `/demo`.
- **Secondary CTA:** "Upoznajte MEDORA‑u" → `/platform`.
- **Early access:** a badge above the headline, linking to `/register`.
- **"Zdravstvo, pametno povezano."** stays as the brand line under the CTAs.
- **First screen:** headline, copy and CTAs fit on the first screen on desktop (1568×756) and on a 390px phone.
- **Hero visual:** the floating dictation card was removed from the hero (dictation now has its own section), so the app view supports the headline instead of competing with it.

### Homepage flow (each section has one job)
1. Hero (value proposition).
2. **Gde se u ordinaciji gubi vreme** (new). Four everyday problems, each with what changes. It replaces the generic "four steps" block.
3. **Povezan tok rada.** Six product screens of one patient's journey, plus a link to the interactive demo.
4. **Praćenje pacijenata** (rebuilt; see below).
5. **Od govora do strukturisane dokumentacije** (rebuilt; see below).
6. Business overview (unchanged).
7. **Za stomatologe:** trimmed from 7 to 4 items that are truly dental-specific. "Saldo" and "Kontrole" were removed because other sections already cover them.
8. Trust: the activity-log wording was corrected.
9. Early-access CTA: primary button "Prijavite se za rani pristup".
10. FAQ.

### Follow-up section
- **Title:** "Nijedna terapija ne treba da se izgubi iz vida."
- **Who lands on the list:** the six reasons that exist in the app's follow-up engine:
  - missed appointment, not rebooked;
  - cancelled, not rebooked;
  - unfinished treatment plan;
  - a check-up date the dentist set in a signed note;
  - a routine recall interval;
  - a balance older than 14 days.
- **Task board:** columns for patient, reason, next step, assignee and status. Statuses (Čeka, Dodeljen, Kontaktiran, Zatvoren automatski) match the app's states. It shows priority and is labelled as fictional data. On phones it becomes stacked cards.
- **Who does what**, in three blocks:
  - **Automatic, in MEDORA:** tasks are created daily and on manual refresh. A system task closes itself when the patient books or comes in, when the plan has no open items, or when the debt is paid.
  - **The team's work:** assigning tasks, calling patients, recording the outcome. Manual tasks are closed manually.
  - **Not automatic:** messages are never sent by MEDORA. It prepares a draft that a staff member sends. Automatic SMS, Viber and e-mail sending is in development.
- **Clinical decisions:** the board note says the dentist sets check-up dates and MEDORA only turns them into tasks.

### AI dictation section
- A four-step visual: the spoken example → raw transcript → structured draft with a source quote for each field ("Nacrt čeka proveru stomatologa") → the dentist's review and signature.
- **Notes shown with it:**
  - AI does not diagnose or decide treatment.
  - AI can mishear, which is why every field shows its source.
  - **MEDORA does not store the audio; an external speech-recognition service processes it under its own terms.** This replaces the earlier "Snimak se ne čuva" ("the recording is not stored"); see section 5.
- **Simulation label:** stated next to the CTA. The demo's first step was renamed from "Snimanje" (recording) to "Diktat", because nothing is recorded.

### Pricing
- **Headline:** "Cene pripremamo zajedno sa ordinacijama koje prve koriste MEDORA‑u."
- **What early access includes:**
  - individual onboarding;
  - training;
  - help with migration "when migration is possible";
  - direct contact;
  - influence on the product.
- **CTA:** "Prijavite se za rani pristup" (primary) and the demo (secondary).
- There are still no packages and no prices.

### Demo
- The "what you can try" list now says "Poslovni uvidi" is a **preview of the planned AI business assistant** with predefined calculations.
- Duplicate labels were removed ("Odontogram — Odontogram…").

### Feature page and SEO
- **Follow-up feature page:** the auto-close text now lists the real conditions, the daily and manual check, and that manual tasks stay open.
- **Dictation feature page:** the meta description and FAQ audio answer were corrected.
- **Keywords:** the homepage meta description now includes "digitalna kartoteka pacijenata". The platform meta description now starts with "Stomatološki informacioni sistem".

## 2. Files changed
- `website/messages/sr.json`, `website/messages/en.json`: copy.
- `website/src/components/marketing/hero.tsx`: hero.
- `website/src/components/marketing/home-sections.tsx`: ProblemsSection (new), Showcase demo link, FollowupSection and VoiceSection (rebuilt).
- `website/src/app/[locale]/page.tsx`: section order.
- `website/src/app/[locale]/pricing/page.tsx`: CTA.

## 3. Claims checked against the code and infrastructure

| Claim on the site | Result |
|---|---|
| Separate data per clinic | **Confirmed, at application level.** Every query goes through a tenant-scoped client, with a test that lists all tenant models. Composite foreign keys stop cross-clinic references. RLS deny-all blocks Supabase's public API roles. The app itself connects as the table owner, so separation depends on the application code, not on per-clinic databases. |
| Activity log cannot be changed | **Partly.** A database trigger blocks UPDATE and DELETE on `AuditLog`, which is stronger than a permission check. However, a database owner or administrator can disable triggers. The wording now says "the database blocks editing and deleting these entries" instead of "cannot be altered". |
| Signed records | **Confirmed.** Triggers block changing or deleting signed note versions, un-signing, and deleting notes. Corrections are new versions. Signed notes carry an `aiAssisted` flag. |
| Database in Frankfurt | **Confirmed earlier** from the production database host (`eu-central-1`). File storage is in the same Supabase project. Not re-checked today. |
| Audio not stored | **MEDORA:** confirmed. Audio is processed in memory and never written. **Provider:** not confirmed. Speech-to-text is ElevenLabs. Production does **not** set `ELEVENLABS_ZERO_RETENTION`, so ElevenLabs logging is on by default and it may keep audio and transcripts under its own terms. The site no longer says the recording is not stored at all. |
| Transcript stored | **Yes.** The transcript and normalised text are stored with the visit. The FAQ now says so. |
| Claude (Anthropic) extraction | **Not verified.** The data-retention terms of the account used have not been checked. |
| Data processing agreement before real patients | **A process promise.** A DPA template does not exist yet. |

## 4. Bugs found and fixed
- "MEDORA‑ menja" and "MEDORA‑ timom": stray hyphen in two places.
- Dictation section: the speech and transcript boxes stretched and left empty blocks.
- Follow-up board: badges wrapped onto two lines on phones.
- Demo: the list hid that "Poslovni uvidi" is a planned feature.
- The follow-up feature page omitted auto-close conditions.

## 5. Tests and results
- **Website checks:** typecheck, lint (0 warnings) and 17 tests pass. One translation guard test caught empty strings during the work, and they were fixed.
- **Production build:** succeeds.
- **Crawl of the production build:** 46 pages, no problems (links, metadata, canonical, hreflang, headings).
- **Desktop browser (dev server):** checked the hero, problems, follow-up, dictation, dental section and pricing. Ran the demo's dictation simulation. No console errors.
- **Phone emulation (390px, Chrome via puppeteer-core):** home (sr and en), the follow-up section, the dictation section, pricing, the demo and the follow-up feature page. No horizontal overflow, no console errors.
- **Lighthouse mobile (local production build, home):** performance 89, accessibility 100, best practices 100, CLS 0. On the same machine the older build also scored 89, and on Vercel it scored 92.
- **Not tested:**
  - real phones;
  - the contact form, which was unchanged in this round (it was tested end to end in the previous round);
  - the English copy, which was not reviewed by a native speaker.

## 6. Recommendations (not done)
1. **ElevenLabs retention:** before working with real patients, either turn on zero retention (enterprise plan) or the EU-residency endpoint, or name ElevenLabs and its retention in the DPA.
2. **Anthropic retention:** check the account's data-retention settings the same way.
3. **Audit-log hardening:** for stronger immutability, also write audit events to an external append-only store, or restrict the app's database role so it doesn't own the tables.
4. **Header CTA:** consider changing it from "Zakažite prezentaciju" to "Rani pristup" once you decide whether early access or a presentation is the main conversion. Both now lead to the same form.
5. **Screenshots of the real app:** add them once a stable production clinic with synthetic data exists. The current screens are faithful HTML recreations.
