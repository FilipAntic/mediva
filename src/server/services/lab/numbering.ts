import type { TenantTx } from "../../db/tenant-db";
import { protocolCounterKey } from "@/lib/lab/protocol-number";

/**
 * Next protocol number for a location and year. One atomic statement, so concurrent requests never get the
 * same number; it must run inside the transaction that creates the protocol, so a failed create does not
 * consume a number (no gaps). Raw SQL is not tenant-scoped automatically: tenantId is passed explicitly.
 */
export async function allocateProtocolNumber(tx: TenantTx, tenantId: string, locationId: string, year: number): Promise<number> {
  const key = protocolCounterKey(locationId, year);
  const rows = await tx.$queryRaw<{ value: number }[]>`
    INSERT INTO app."TenantCounter" ("tenantId", "key", "value") VALUES (${tenantId}::uuid, ${key}, 1)
    ON CONFLICT ("tenantId", "key") DO UPDATE SET "value" = "TenantCounter"."value" + 1
    RETURNING "value"`;
  return rows[0].value;
}

/**
 * Make sure the next number for a location and year comes after `lastUsed` (used when importing protocols
 * that already have numbers). Never lowers the counter.
 */
export async function raiseProtocolCounter(tx: TenantTx, tenantId: string, locationId: string, year: number, lastUsed: number): Promise<void> {
  const key = protocolCounterKey(locationId, year);
  await tx.$executeRaw`
    INSERT INTO app."TenantCounter" ("tenantId", "key", "value") VALUES (${tenantId}::uuid, ${key}, ${lastUsed})
    ON CONFLICT ("tenantId", "key") DO UPDATE SET "value" = GREATEST("TenantCounter"."value", ${lastUsed})`;
}
