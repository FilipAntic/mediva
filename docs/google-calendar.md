# Google Calendar sync: manual test, production and Google verification

One-way sync: a doctor connects their own Google account; Mediva creates a calendar "Mediva – <clinic>" in it and
keeps that doctor's appointments there. Design and decisions: `spec.md`, backlog item 1.

## 1. Manual test (local, `http://localhost:3100`)

Sign in as a doctor (`doktor@demo.medora.local`), use a Google account that is a test user in Google Cloud.

| # | Do | Expect |
|---|----|--------|
| 1 | Calendar page, card "Google Kalendar" → "Poveži Google Kalendar"; allow access | Back on `/calendar` with the green message; card says "Povezano kao …"; Google Calendar shows "Mediva – <clinic>" |
| 2 | Look at Google Calendar | The doctor's appointments of the next 90 days are there as "Termin – <patient>", with location, chair and a link back to Mediva |
| 3 | Book a new appointment for this doctor | Appears in Google within a few seconds (refresh Google Calendar) |
| 4 | Change its time | The same event moves; no duplicate |
| 5 | Move it to another doctor | Disappears from this doctor's Google calendar |
| 6 | Move it back, then cancel it | Appears again, then disappears |
| 7 | Mark an appointment "no-show" (on its day) | Disappears |
| 8 | Restore a cancelled appointment | Appears again (confirms: replacing a deleted event brings it back) |
| 9 | On Google's consent screen untick calendar access | Message "Dozvolite Medivi pristup kalendaru…"; nothing connected |
| 10 | Cancel on Google's consent screen | Message "Povezivanje je otkazano…" |
| 11 | Sign in as `recepcija@demo.medora.local`, open the calendar | No Google card |
| 12 | In Google Calendar delete the "Mediva" calendar, then book an appointment | Card: "Potrebno je ponovo povezati…" (calendar deleted); "Ponovo poveži" creates a new calendar with all appointments |
| 13 | Revoke access at myaccount.google.com/permissions, then book an appointment | Card asks to reconnect (access revoked); after reconnecting the waiting change arrives |
| 14 | "Prekini vezu" → confirm | The "Mediva" calendar is gone from Google; card offers "Poveži" again |

Since 2026-12-16 the Google app is published ("In production"): any Google account can connect and connections no longer expire after 7 days.

## 2. Production (app project `medora` on Vercel)

1. Deploy the code and run the migrations (`google_calendar_sync`).
2. Vercel environment variables (production): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_TOKEN_ENCRYPTION_KEY`
   (new value: `openssl rand -base64 32`; keep a copy in the password manager; changing it disconnects everyone).
   `APP_URL` must be `https://app.mediva.rs` (the redirect address is built from it).
3. Google Cloud → Clients: `https://app.mediva.rs/api/google/callback` is already a redirect URI.
4. The Google app is published ("In production", 2026-12-16), so any doctor's Google account can connect.

## 3. Google verification

Before submitting: the privacy policy (www.mediva.rs/sr/privatnost and /en/privacy) has the "Google Calendar"
section, including the Limited Use sentence. Branding: app name Mediva, logo, home page, privacy policy, terms,
authorized domain `mediva.rs` (verified in Search Console).

**Status (2026-12-16):** all three scopes (`openid`, `.../auth/userinfo.email`, `.../auth/calendar.app.created`) are
non-sensitive, so Verification Center says data-access verification is not required. The app is published. Brand
verification is done too: the 120×120 logo (from `website/public/mediva-logo.png`) was uploaded under Branding, Google
verified it at once and the branding was published, so the consent screen shows Mediva's name and logo. Changing the
logo or app name later needs a new brand verification. The scope
justification and demo video below are only needed if a sensitive scope is ever added.

**Scope justification (paste into the form):**

> Mediva is practice-management software for dental clinics. A doctor can choose to see their own appointments in
> Google Calendar. With `calendar.app.created` Mediva creates one secondary calendar ("Mediva – <clinic name>") in
> the doctor's account and creates, updates and deletes the doctor's appointment events only in that calendar. Mediva
> never reads or changes any other calendar or event. `userinfo.email` is used only to show the doctor which Google
> account is connected. When the doctor disconnects, Mediva deletes its calendar and revokes the token.

**Demo video (YouTube, unlisted, 2–3 minutes, English captions or narration):**

1. Mediva sign-in as a doctor; the calendar page with the "Google Kalendar" card.
2. Click "Poveži Google Kalendar"; show the full Google consent screen with the app name and the scopes
   (show the browser address bar with the client id).
3. Back in Mediva: the success message and "Povezano kao …".
4. Google Calendar: the new "Mediva – <clinic>" calendar with the appointments.
5. Book an appointment in Mediva and show it arriving in Google Calendar; change it; cancel it.
6. "Prekini vezu" in Mediva; the calendar disappears from Google Calendar.

**Data handling answers:** data received from Google is the account e-mail and OAuth tokens; the refresh token is
stored encrypted (AES-256-GCM) in Mediva's database (Supabase, Frankfurt); no Google data is shared, sold or used for
advertising; no humans read it; it is deleted on disconnect.

## 4. Open points

- Any doctor can connect; the clinic owner cannot switch the feature off for the clinic. Patient names leave Mediva
  for the doctor's Google account, so a clinic setting ("doktori smeju da povežu Google Kalendar") may be wanted
  before a wide launch. The clinic, as controller of patient data, should know about it (data processing agreement).
- The privacy policy section is a draft; it belongs in the lawyer review of the legal texts (backlog).
