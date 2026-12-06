import { afterAll } from "vitest";
import { prisma } from "@/server/db/client";

if (!/\/medora_test\?/.test(process.env.DATABASE_URL ?? "")) {
  throw new Error("Tests must run against medora_test (use `pnpm test`).");
}

// Tests never send real e-mail: code that falls back to Resend from the environment sees it as not configured.
delete process.env.RESEND_API_KEY;

afterAll(async () => {
  await prisma.$disconnect();
});
