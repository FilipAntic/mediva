import { execSync } from "node:child_process";

const PRODUCTION_CONNECTION_LIMIT = "connection_limit=1";

/**
 * Apply pending migrations to the TEST database (never the dev DB). Non-destructive:
 * every test creates its own isolated clinic, so no wipe is needed between runs.
 * For a clean slate run `pnpm test:db:reset` manually.
 *
 * Tests use one database connection per worker, like production (Vercel + pooler, `connection_limit=1`): a query on
 * the global client inside a transaction then hangs here too instead of only in production.
 */
export default function setup() {
  const url = process.env.DATABASE_URL ?? "";
  if (!/\/medora_test\?/.test(url)) {
    throw new Error(`Refusing to run tests: DATABASE_URL must point to the medora_test database (got ${url.replace(/:[^:@/]+@/, ":***@")})`);
  }
  if (!/[?&]connection_limit=/.test(url)) process.env.DATABASE_URL = `${url}&${PRODUCTION_CONNECTION_LIMIT}`;
  execSync("pnpm exec prisma migrate deploy", { stdio: "pipe", env: process.env });
}
