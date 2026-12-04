# Mediva

Softver za privatne zdravstvene ordinacije — prva verzija za **stomatološke ordinacije u Srbiji**.
Modularni monolit, multi-tenant od prvog dana: svaka ordinacija je zaseban tenant sa strogom izolacijom podataka.

> Status: **Faza 2 (stomatološki MVP)** — uz temelj iz Faze 1 (prijava, uloge, pacijenti, kalendar, dnevnik): zubni status (odontogram),
> planovi terapije sa verzijom za pacijenta, posete sa kliničkim beleškama (potpisivanje i dopune), dokumenti i snimci, finansije pacijenta i cenovnik.
> **Faza 3a (AI diktiranje)**: stomatolog diktira na srpskom → ElevenLabs Scribe (transkripcija) → Claude (strukturisanje) →
> nacrt beleške sa citatom izvora za svako polje → stomatolog pregleda i potpisuje.
> **Faza 4 (praćenje pacijenata)**: automatski zadaci (propušteni/otkazani termini, kontrola po preporuci doktora, nezavršeni planovi,
> redovna kontrola, dugovanja), inbox za recepciju, istorija kontakata, nacrti poruka bez medicinskih detalja, obaveštenja.

## Stack

| Sloj | Izbor |
|---|---|
| App | Next.js 16 (App Router, Server Actions), React 19, TypeScript |
| UI | Tailwind CSS 4, sopstvene komponente u stilu shadcn/ui, lucide ikone |
| Baza | PostgreSQL (Supabase), Prisma 6 ORM, migracije u `prisma/migrations` |
| Auth | Supabase Auth (e-mail + lozinka, pozivnice, reset lozinke) |
| Validacija | Zod 4 (na serveru za svaki upis) |
| Testovi | Vitest — unit + integracioni testovi nad pravom Postgres bazom |
| Hosting | Vercel (app) + Supabase (baza, auth; kasnije Storage) |

## Arhitektura ukratko

```
src/
  app/                     Next.js rute (srpski UI)
    (auth)/                prijava, reset lozinke, izbor ordinacije
    (app)/                 aplikacija iza prijave: početna, kalendar, pacijenti, termini, podešavanja
    auth/confirm/          prihvat linkova iz e-maila (pozivnica, nova lozinka)
  server/                  SAMO server
    auth/                  Supabase klijenti, sesija → TenantContext, katalog dozvola
    db/                    Prisma klijent + tenantDb() (automatski filtrira po ordinaciji)
    services/              poslovna logika (pacijenti, zakazivanje, zaposleni, podešavanja, metrike)
    audit.ts               dnevnik aktivnosti (bez medicinskih podataka)
  lib/                     deljeni kod: validacija, datumi/vremenske zone, pretraga, JMBG
  i18n/                    srpski (latinica) rečnik; ćirilica se izvodi automatski
  proxy.ts                 osvežavanje sesije i preusmeravanje na prijavu
prisma/                    šema, migracije, seed (sintetički podaci)
tests/                     unit + integracioni testovi
supabase/                  lokalni Supabase (config, e-mail šabloni)
```

**Bezbednost podataka (višeslojno):**

1. Svaka radnja prolazi kroz servis koji prvo proverava dozvolu (`assertPermission`) na serveru.
2. `tenantDb(tenantId)` ubacuje `tenantId` u svaki upit — kod ne može slučajno čitati tuđu ordinaciju.
3. Kompozitni strani ključevi `(tenantId, id)` — **baza sama odbija** povezivanje zapisa različitih ordinacija.
4. Tabele su u šemi `app` koju Supabase Data API ne izlaže; uz to je uključen RLS bez polisa (deny-all) i oduzeta prava rolama `anon`/`authenticated`.
5. Dvostruko zakazivanje sprečava i aplikacija (advisory lock) i baza (exclusion constraint).
6. Dnevnik aktivnosti je append-only (trigger blokira izmenu i brisanje) i ne sadrži zdravstvene podatke — samo ko, kada, šta i nazive izmenjenih polja.
7. Kliničke beleške: nacrt → potpis → nepromenljivo (trigger u bazi). Ispravke su dopune sa obaveznim razlogom; čuva se svaka verzija.
   Nalazi u zubnom statusu, usluge i uplate se nikad ne brišu — zatvaraju se ili storniraju sa razlogom.
8. Dokumenti: privatni bucket, direktno otpremanje sa jednokratnim potpisanim URL-om, provera stvarnog tipa fajla (magic bytes),
   pristup preko `/api/documents/[id]` koji proverava dozvolu, beleži pristup i preusmerava na URL koji važi 60 sekundi.

**Uloge** (podrazumevane, izmenjive po ordinaciji): Vlasnik, Administrator, Stomatolog, Sestra/asistent, Recepcija, Knjigovođa.

| Uloga | Anamneza | Klinički karton | Potpis beleške | Dokumenti | Finansije |
|---|---|---|---|---|---|
| Vlasnik | ✔ | ✔ | ✔ | ✔ | ✔ |
| Administrator | ✔ | — | — | ✔ | ✔ |
| Stomatolog | ✔ | ✔ | ✔ | ✔ | pregled |
| Sestra/asistent | pregled | ✔ (bez potpisa) | — | ✔ | — |
| Recepcija | — | — | — | — | ✔ |
| Knjigovođa | — | — | — | — | ✔ |

Administrator platforme nema automatski pristup podacima ordinacija.

## Lokalno pokretanje

Potrebno: **Node.js 22** (`.nvmrc`), pnpm, Docker.

```bash
nvm use                       # Node 22
pnpm install
pnpm supabase start           # lokalni Supabase (Docker), portovi 553xx
cp .env.example .env          # pa upišite ključeve iz `pnpm supabase status`
pnpm db:deploy                # migracije
pnpm db:seed                  # demo ordinacija — SINTETIČKI podaci
pnpm dev                      # http://127.0.0.1:3100
```

Demo nalozi (lozinka za sve: `MEDORA2026!`): `vlasnik@`, `doktor@`, `sestra@`, `recepcija@`, `knjigovodja@` + `demo.medora.local`.

Lokalni servisi: Supabase Studio http://127.0.0.1:55323 · Mailpit (lokalni e-mail, pozivnice) http://127.0.0.1:55324

> Ako Chrome ne otvara `localhost:3100`, koristite `127.0.0.1:3100` ili obrišite HSTS za `localhost` na `chrome://net-internals/#hsts`.

### Skripte

| Komanda | Opis |
|---|---|
| `pnpm dev` | razvojni server (port 3100) |
| `pnpm test` | svi testovi (baza `medora_test`) |
| `pnpm typecheck` / `pnpm lint` | provera tipova / linter |
| `pnpm db:migrate` | nova migracija (razvoj) |
| `pnpm db:deploy` | primena migracija |
| `pnpm db:seed` | demo podaci (odbija cloud bazu bez `ALLOW_DEMO_SEED=1`) |
| `pnpm tenant:create --name … --slug … --owner-email … --owner-name … [--title …] [--provider]` | nova ordinacija + pozivnica vlasniku |
| `pnpm test:db:reset` | brisanje i ponovno kreiranje test baze (ručno) |

### Testovi

Pre prvog pokretanja napravite test bazu: `docker exec supabase_db_medora psql -U postgres -c "CREATE DATABASE medora_test;"`.
Testovi primenjuju migracije na `medora_test` i nikada ne diraju razvojnu bazu (zaštita u `tests/global-setup.ts`).

Pokriveno (107 testova): izolacija ordinacija (servisi, tenantDb, strani ključevi u bazi), uloge i dozvole, zaštita od gubitka pristupa,
pacijenti (CRUD, pretraga, JMBG, arhiviranje, saglasnosti), zakazivanje (konflikti, paralelna zakazivanja, statusi, slobodni termini, DST),
dnevnik aktivnosti (bez zdravstvenih podataka, nepromenljiv), metrike kontrolne table,
zubni status (FDI, istorija), planovi terapije (iznosi, statusi), posete i beleške (potpis, nepromenljivost u bazi, dopune),
usluge i storniranje, dokumenti (provera tipa, pristup, arhiviranje), finansije (tačni iznosi u parama), cenovnik.

## Produkcija: Supabase + Vercel

### 1. Supabase projekat
1. Napravite projekat u **EU regionu** (npr. Frankfurt).
2. **Authentication → Providers → Email**: isključite *Allow new users to sign up* (zaposleni se pozivaju).
3. **Authentication → URL Configuration**: *Site URL* = `https://VAŠ-DOMEN`; *Redirect URLs*: `https://VAŠ-DOMEN/auth/confirm`.
4. **Authentication → Email Templates**: prekopirajte `supabase/templates/invite.html` (Invite user) i `recovery.html` (Reset password).
5. **Authentication → SMTP**: podesite sopstveni SMTP (ugrađeni ima vrlo nizak limit slanja).
6. **API → Data API**: ostavite izložene samo `public` šeme — šema `app` ne sme biti izložena.
7. **Storage**: aplikacija sama pravi privatni bucket `medical-documents` pri prvom otpremanju (limit 25 MB, JPG/PNG/WEBP/PDF).
   Proverite u Dashboard → Storage da je bucket **Private**. Ne dodajte javne polise.
8. Lozinke: minimalna dužina 10, mala/velika slova i cifre (kao lokalno). Preporuka: uključiti zaštitu od procurelih lozinki (Pro).

### 2. Migracije
Iz terminala, sa produkcionim konekcijama:
```bash
DATABASE_URL="<session pooler / direct>?schema=app" DIRECT_URL="<isto>" pnpm db:deploy
```
Migracije se namerno **ne** pokreću u Vercel build-u.

### 3. AI diktiranje (opciono, po ordinaciji)
- `ELEVENLABS_API_KEY`, `ANTHROPIC_API_KEY` u Vercel env (samo server). Opcije: `ELEVENLABS_BASE_URL` (EU), `ELEVENLABS_ZERO_RETENTION`, `CLAUDE_EXTRACTION_MODEL`.
- Pre uključivanja za stvarne pacijente: ugovori o obradi podataka (DPA) sa ElevenLabs i Anthropic; preporuka: zero-retention / EU obrada gde je dostupno.
- Vlasnik ordinacije uključuje funkciju u **Podešavanja → Ordinacija → AI diktiranje** (uz potvrdu ugovora). Podrazumevano je isključeno.
- Pravila: audio se ne čuva; transkript se čuva; svako AI polje mora imati doslovan citat iz diktata (server proverava i odbacuje ostalo);
  dijagnoza i šifra samo ako su izgovorene; datum kontrole računa server; ništa se ne upisuje bez potpisa stomatologa.

### 4. Praćenje pacijenata (cron)
- `vercel.json` pokreće `/api/cron/follow-up` svaki dan u 05:00 UTC. Postavite `CRON_SECRET` u Vercel env (Vercel ga šalje kao Bearer token).
- Pravila (Podešavanja → Ordinacija → Pravila praćenja): redovna kontrola posle N meseci, podsetnik N dana pre kontrole.
  Datum kontrole koji odredi doktor uvek ima prednost. Zadaci se sami zatvaraju kada pacijent zakaže ili plati. Poruke se ne šalju automatski.

### 5. Vercel
1. Import repozitorijuma (framework: Next.js; Node 22 se čita iz `engines`).
2. Environment Variables (Production):

| Promenljiva | Vrednost |
|---|---|
| `DATABASE_URL` | Supavisor **transaction** pooler (6543) + `?pgbouncer=true&connection_limit=1&schema=app` |
| `DIRECT_URL` | session pooler (5432) ili direktna konekcija + `?schema=app` |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable ključ |
| `SUPABASE_SECRET_KEY` | secret ključ — **samo server** |
| `APP_URL` | `https://VAŠ-DOMEN` |
| `DEFAULT_TIMEZONE` | `Europe/Belgrade` |

### 6. Panel platforme i nove ordinacije
Ordinacije se dodaju u **panelu platforme** (`/platform`): lista ordinacija, nova ordinacija + pozivnica vlasniku,
paket i dostupni moduli, suspenzija/ponovno aktiviranje. Panel nema pristup podacima pacijenata (samo zbirni brojevi)
i zahteva **dvofaktorsku prijavu (TOTP)** — u Supabase: Authentication → Multi-Factor → TOTP mora biti uključen.

Dodela uloge administratora platforme (jednom, iz terminala):
```bash
pnpm exec dotenv -e .env.production -o -- tsx scripts/platform-admin.ts --email vi@primer.rs --name "Ime Prezime"
```
Ako osoba nema nalog, dobija pozivnicu e-mailom. Opoziv: `--revoke`. (Rezervni put bez panela: `scripts/create-tenant.ts`.)

### Lokacije
Ordinacija može imati više lokacija (Podešavanja → Lokacije). Pacijenti, kartoni i dugovanja su zajednički; radno vreme,
stolice, termini, posete i uplate pripadaju lokaciji. Zaposleni biraju lokaciju u levom meniju (pamti se po pregledaču),
kalendar prikazuje izabranu lokaciju. Sa jednom lokacijom ništa od ovoga nije vidljivo.

### Moduli po ordinaciji
Osnovno je uvek uključeno (pacijenti, anamneza, kalendar, zaposleni, cenovnik, dnevnik). Opcioni moduli: karton i terapije,
dokumenti, finansije, praćenje, AI diktiranje. Platforma određuje šta je **dostupno** (paket), vlasnik u
Podešavanja → Moduli **uključuje/isključuje** dostupne. Isključen modul nestaje iz menija i blokiran je na serveru za sve
uloge; podaci se ne brišu.

### Troškovi (proverite aktuelne cene)
- **Vercel Hobby** je samo za nekomercijalnu upotrebu → za klinike koje plaćaju potreban je **Pro**.
- **Supabase Free** pauzira neaktivne projekte i nema dnevne backup-e → za stvarne podatke pacijenata **Pro** + DPA.

## Pre produkcije sa stvarnim pacijentima

Pogledajte [`docs/SECURITY-PRIVACY-CHECKLIST.md`](docs/SECURITY-PRIVACY-CHECKLIST.md) — pravni i bezbednosni pregled (ZZPL, čuvanje medicinske dokumentacije, ugovori o obradi) je obavezan.

## Roadmap

- **Faza 1 — temelj** ✅ prijava, multi-tenant, uloge, pacijenti, kalendar, kontrolna tabla, dnevnik
- **Faza 2 — stomatološki MVP** ✅ odontogram, planovi terapije, posete, klinički zapisi (sa istorijom izmena), dokumenti (Supabase Storage, privatno), finansijski pregled pacijenta, cenovnik
- **Faza 3 — glasovni AI**: ✅ 3a diktiranje → nacrt beleške → potpis; ⬜ 3b predlozi za zubni status i usluge (jednim klikom), evaluacija na ~30 test diktata
- **Faza 4 — praćenje pacijenata** ✅ pravila, zadaci, inbox, kontakti, nacrti poruka, obaveštenja; ⬜ slanje SMS/Viber/e-mail preko provajdera (uz saglasnost)
- **Lokacije** ✅ više ordinacija pod jednom firmom (zajednički pacijenti, kalendar i naplata po lokaciji)
- **Platforma** ✅ panel administratora (2FA), nove ordinacije, paketi i moduli po ordinaciji, suspenzija
- **Faza 5 — poslovanje** ✅ troškovi, poslovni izveštaj (naplata, izvršene usluge, troškovi, rezultat, potraživanja po starosti), izvoz CSV za knjigovođu, broj fiskalnog računa uz uplatu i upozorenje za uplate bez njega; ⬜ direktna integracija sa ESIR-om (zahteva odobrenje Poreske uprave), poslovni AI nad proverenim upitima
- **Faza 6 — proširenje**: zalihe, AI za knjigovodstvo, praćenje propisa, portal za pacijente, AI recepcionar, druge delatnosti
