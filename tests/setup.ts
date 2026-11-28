import { afterAll } from "vitest";
import { prisma } from "@/server/db/client";

if (!/\/medora_test\?/.test(process.env.DATABASE_URL ?? "")) {
  throw new Error("Tests must run against medora_test (use `pnpm test`).");
}

afterAll(async () => {
  await prisma.$disconnect();
});
