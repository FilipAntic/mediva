/**
 * Import Biohem's data (patients, protocols, analyses, antibiograms) into a Mediva laboratory.
 *
 *   pnpm exec dotenv -e .env -- tsx scripts/import-biohem.ts --file <export.json> --tenant <slug> [--apply]
 *
 * The export comes from ~/workspace/biohem-2/scripts/export-for-mediva.mjs. Without --apply it is a dry run
 * (everything happens in a transaction that is rolled back) and prints what would be imported. Safe to run
 * again. Refuses anything but a local database: a production import is a separate, approved step.
 * Prints counts only, never patient data.
 */
import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { prisma } from "../src/server/db/client";
import { tenantDb } from "../src/server/db/tenant-db";
import { importBiohem } from "../src/server/services/lab/biohem-import";
import { biohemExportSchema } from "../src/lib/lab/biohem-import";

const LOCAL_DB_HOSTS = ["127.0.0.1", "localhost"];
/** Biohem lab names → Mediva location names. */
const LOCATION_NAMES: Record<string, string> = { PRESEVO: "Preševo", BUJANOVAC: "Bujanovac" };

function fail(message: string): never {
  console.error(`Error: ${message}`);
  process.exit(1);
}

async function main() {
  const { values } = parseArgs({ options: { file: { type: "string" }, tenant: { type: "string" }, apply: { type: "boolean", default: false } } });
  const host = new URL(process.env.DATABASE_URL ?? "postgres://unknown").hostname;
  if (!LOCAL_DB_HOSTS.includes(host)) fail(`refusing to import into a non-local database (host ${host})`);
  const file = values.file ?? fail("--file is required");
  const slug = values.tenant ?? fail("--tenant is required");

  const parsed = biohemExportSchema.safeParse(JSON.parse(await readFile(file, "utf8")));
  if (!parsed.success) fail(`the export file is not in the expected format: ${parsed.error.issues.slice(0, 3).map((i) => i.path.join(".")).join(", ")}`);
  const tenant = await prisma.tenant.findUnique({ where: { slug }, include: { settings: true } });
  if (!tenant) fail(`no institution with slug "${slug}"`);
  if (tenant.vertical !== "laboratory") fail(`"${slug}" is not a laboratory`);

  const locations = await tenantDb(tenant.id).location.findMany({ select: { id: true, name: true } });
  const locationsByLab = Object.fromEntries(
    Object.entries(LOCATION_NAMES).flatMap(([lab, name]) => {
      const location = locations.find((l) => l.name === name);
      return location ? [[lab, location.id]] : [];
    }),
  );
  const report = await importBiohem({
    tenantId: tenant.id, data: parsed.data, locationsByLab, timezone: tenant.settings?.timezone ?? "Europe/Belgrade", apply: values.apply,
  });
  console.log(JSON.stringify(report, null, 2));
  if (!values.apply) console.log("\nDry run: nothing was saved. Run again with --apply to import.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
