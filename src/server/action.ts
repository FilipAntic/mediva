import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { ActionState } from "@/lib/action-state";
import { AppError } from "./errors";
import { TenantScopeViolation } from "./db/tenant-db";

/**
 * Convert any thrown error into an ActionState for the client.
 * - Next.js control flow (redirect, notFound) is re-thrown.
 * - AppErrors carry safe, user-facing messages.
 * - Anything else is logged WITHOUT payload details (may contain health data) and hidden.
 */
export function toActionError(e: unknown): ActionState {
  unstable_rethrow(e);
  if (e instanceof AppError) {
    return { status: "error", code: e.code, message: e.message, fieldErrors: e.fieldErrors, details: e.details };
  }
  if (e instanceof TenantScopeViolation) {
    console.error("[security] tenant scope violation", { name: e.name });
    return { status: "error", message: "Radnja nije dozvoljena." };
  }
  const err = e as { name?: string; code?: string };
  console.error("[action] unexpected error", { name: err?.name, code: err?.code });
  return { status: "error", message: "Došlo je do neočekivane greške. Pokušajte ponovo." };
}

/** FormData → plain object. Repeated keys become arrays; keys ending in [] are always arrays. */
export function formToObject(fd: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [rawKey, value] of fd.entries()) {
    if (rawKey.startsWith("$ACTION")) continue;
    const isArray = rawKey.endsWith("[]");
    const key = isArray ? rawKey.slice(0, -2) : rawKey;
    const v = typeof value === "string" ? value : value.name;
    if (isArray) {
      const list = (out[key] as unknown[] | undefined) ?? [];
      list.push(v);
      out[key] = list;
    } else if (key in out) {
      out[key] = Array.isArray(out[key]) ? [...(out[key] as unknown[]), v] : [out[key], v];
    } else {
      out[key] = v;
    }
  }
  return out;
}
