import { PrismaClient } from "@prisma/client";

/**
 * Base Prisma client. Do NOT use directly for tenant-owned data — use `tenantDb(ctx)`.
 * Direct use is reserved for global tables (User, Tenant) and auth/bootstrap code.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    // Never log query parameters: they can contain health data.
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
