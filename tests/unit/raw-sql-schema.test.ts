import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Prisma's own queries always name the `app` schema, but hand-written SQL ($queryRaw / $executeRaw) relies on the
 * connection's search_path, which the production connection pooler does not guarantee
 * (error 42P01 `relation "Appointment" does not exist` on the dashboard). Raw SQL must name the schema itself.
 */
const SOURCE_DIR = join(__dirname, "../../src");
const RAW_SQL_CALL = /\$(?:queryRaw|executeRaw)(?:Unsafe)?\s*(?:<[^`]*?>)?\s*`([^`]*)`/g;
const UNQUALIFIED_TABLE = /\b(?:FROM|JOIN|INTO|UPDATE)\s+"[A-Za-z]+"(?!\s*\.)/gi;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

function unqualifiedTableReferences(): string[] {
  return sourceFiles(SOURCE_DIR).flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(RAW_SQL_CALL)].flatMap(([, sql]) =>
      [...sql.matchAll(UNQUALIFIED_TABLE)].map(([match]) => `${relative(SOURCE_DIR, file)}: ${match}`),
    ),
  );
}

describe("hand-written SQL", () => {
  it("names the app schema for every table it reads or writes", () => {
    expect(unqualifiedTableReferences()).toEqual([]);
  });
});
