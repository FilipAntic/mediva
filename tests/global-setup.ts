import { execSync } from "node:child_process";

/**
 * Apply pending migrations to the TEST database (never the dev DB). Non-destructive:
 * every test creates its own isolated clinic, so no wipe is needed between runs.
 * For a clean slate run `pnpm test:db:reset` manually.
 */
export default function setup() {
  const url = process.env.DATABASE_URL ?? "";
  if (!/\/medora_test\?/.test(url)) {
    throw new Error(`Refusing to run tests: DATABASE_URL must point to the medora_test database (got ${url.replace(/:[^:@/]+@/, ":***@")})`);
  }
  execSync("pnpm exec prisma migrate deploy", { stdio: "pipe", env: process.env });
}
