import "server-only";
import { notFound } from "next/navigation";
import { z } from "zod";
import { AppError } from "./errors";

/** Await service data in a page; NOT_FOUND → 404 page. */
export async function loadOrNotFound<T>(p: Promise<T>): Promise<T> {
  try {
    return await p;
  } catch (e) {
    if (e instanceof AppError && e.code === "NOT_FOUND") notFound();
    throw e;
  }
}

/** Validate a route param as UUID or show 404 (avoids DB errors on malformed ids). */
export function uuidParam(value: string): string {
  if (!z.uuid().safeParse(value).success) notFound();
  return value;
}

export function sp(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
