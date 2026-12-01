/**
 * LOCAL demo of a clinic website: a fictional clinic "Stomatološka ordinacija Bela Rada" on the Pro plan, with
 * patient-friendly services, three dentists, hours and a published site at http://belarada.localhost:3200.
 *
 *   pnpm exec dotenv -e .env -- tsx scripts/seed-site-demo.ts
 *
 * Refuses to run against anything but a local database. Safe to run again (updates the same clinic).
 * Photos: website/public/sites/demo/*.jpg (local only, see website/public/sites/demo-CREDITS.txt), uploaded into the
 * local private "site-photos" bucket exactly like photos uploaded in the setup wizard.
 */
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { prisma } from "../src/server/db/client";
import { tenantDb } from "../src/server/db/tenant-db";
import { createTenant } from "../src/server/services/tenants";
import { SITE_PHOTO_BUCKET } from "../src/server/storage/types";

const TENANT_SLUG = "demo-bela-rada";
const SITE_SLUG = "belarada";
const LOCAL_DB_HOSTS = ["127.0.0.1", "localhost"];

const SERVICES: { name: string; category: string; priceRsd: number }[] = [
  { name: "Pregled i konsultacija", category: "1 Pregledi", priceRsd: 2500 },
  { name: "Dečji pregled", category: "1 Pregledi", priceRsd: 1500 },
  { name: "Bela plomba (kompozit)", category: "2 Lečenje", priceRsd: 4500 },
  { name: "Lečenje kanala", category: "2 Lečenje", priceRsd: 9000 },
  { name: "Uklanjanje kamenca i poliranje", category: "3 Prevencija", priceRsd: 3500 },
  { name: "Zalivanje fisura kod dece", category: "3 Prevencija", priceRsd: 2000 },
  { name: "Izbeljivanje zuba", category: "4 Estetika", priceRsd: 18000 },
  { name: "Vađenje zuba", category: "5 Hirurgija", priceRsd: 4000 },
  { name: "Krunica (metalokeramika)", category: "6 Protetika", priceRsd: 22000 },
];
const DENTISTS = ["dr Milena Jovanović", "dr Stefan Đurić", "dr Ivana Popović"];
const WEEKDAY = [{ start: "09:00", end: "19:00" }];
const HOURS = { "1": WEEKDAY, "2": WEEKDAY, "3": WEEKDAY, "4": WEEKDAY, "5": WEEKDAY, "6": [{ start: "09:00", end: "14:00" }], "7": [] };

function assertLocalDatabase() {
  const host = new URL(process.env.DATABASE_URL ?? "postgres://unknown").hostname;
  if (!LOCAL_DB_HOSTS.includes(host)) throw new Error(`Refusing to seed demo data into a non-local database (host ${host}).`);
}

async function findOrCreateClinic(): Promise<string> {
  const existing = await prisma.tenant.findUnique({ where: { slug: TENANT_SLUG }, select: { id: true } });
  if (existing) return existing.id;
  const ownerId = randomUUID();
  const tenant = await createTenant({
    name: "Stomatološka ordinacija Bela Rada",
    slug: TENANT_SLUG,
    plan: "pro",
    owner: { userId: ownerId, email: `vlasnik-${ownerId.slice(0, 8)}@belarada.primer.test`, fullName: "Milena Jovanović", isProvider: false },
  });
  return tenant.id;
}

async function main() {
  assertLocalDatabase();
  const tenantId = await findOrCreateClinic();
  const db = tenantDb(tenantId);
  const address = "Bulevar cara Lazara 18, 21000 Novi Sad";
  const phone = "021 444 555";

  await db.tenantSettings.update({ where: { tenantId }, data: { address, phone, email: "kontakt@belarada.primer.test" } });
  await db.location.updateMany({ where: { isPrimary: true }, data: { address, phone, workingHours: HOURS } });

  // Patient-facing price list instead of the clinical catalogue.
  await db.procedure.updateMany({ data: { active: false } });
  for (const s of SERVICES) {
    await db.procedure.upsert({
      where: { tenantId_name: { tenantId, name: s.name } },
      create: { tenantId, name: s.name, category: s.category, defaultPrice: s.priceRsd, active: true },
      update: { category: s.category, defaultPrice: s.priceRsd, active: true },
    });
  }

  await db.provider.updateMany({ data: { active: false } });
  for (const name of DENTISTS) {
    const p = await db.provider.findFirst({ where: { displayName: name }, select: { id: true } });
    if (p) await db.provider.update({ where: { id: p.id }, data: { active: true } });
    else await db.provider.create({ data: { tenantId, displayName: name } });
  }

  const site = {
    slug: SITE_SLUG, look: "svetao" as const, color: "teal",
    about: "Porodična stomatološka ordinacija u centru Novog Sada. Tri stomatologa, savremena oprema i termini do 19h, da ne morate da uzimate slobodan dan.",
    showHours: true, showServices: true, showPrices: true, showTeam: true, showRequestButton: true,
    viberPhone: "064 444 5555", whatsappPhone: "064 444 5555",
    status: "published" as const, publishedAt: new Date(),
  };
  await db.clinicSite.upsert({ where: { tenantId }, create: { tenantId, ...site }, update: site });
  await seedPhotos(tenantId);
  console.log(`Demo site published: http://${SITE_SLUG}.localhost:3200 (also http://127.0.0.1:3200/s/${SITE_SLUG})`);
}

const DEMO_PHOTOS: { file: string; kind: "cover" | "gallery" }[] = [
  { file: "hero.jpg", kind: "cover" },
  { file: "room.jpg", kind: "gallery" },
  { file: "detail.jpg", kind: "gallery" },
];

/** Same storage and records as a wizard upload: a private bucket object plus a ready SitePhoto row. */
async function seedPhotos(tenantId: string) {
  const storage = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } }).storage;
  const { data: bucket } = await storage.getBucket(SITE_PHOTO_BUCKET);
  if (!bucket) {
    const { error } = await storage.createBucket(SITE_PHOTO_BUCKET, { public: false });
    if (error && !/already exists/i.test(error.message)) throw error;
  }
  const db = tenantDb(tenantId);
  const old = await db.sitePhoto.findMany({ select: { storageKey: true } });
  if (old.length) await storage.from(SITE_PHOTO_BUCKET).remove(old.map((p) => p.storageKey));
  await db.sitePhoto.deleteMany({});
  const owner = await db.membership.findFirstOrThrow({ select: { userId: true } });
  for (const [i, photo] of DEMO_PHOTOS.entries()) {
    const bytes = await readFile(new URL(`../website/public/sites/demo/${photo.file}`, import.meta.url));
    const id = randomUUID();
    const storageKey = `${tenantId}/${id}`;
    const { error } = await storage.from(SITE_PHOTO_BUCKET).upload(storageKey, bytes, { contentType: "image/jpeg" });
    if (error) throw new Error(`demo photo upload failed for ${photo.file}: ${error.message}`);
    await db.sitePhoto.create({ data: { id, tenantId, kind: photo.kind, storageKey, mimeType: "image/jpeg", sizeBytes: bytes.byteLength, status: "ready", sortOrder: i, createdById: owner.userId } });
  }
}

main()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
