import type { z } from "zod";
import { toFieldErrors } from "@/lib/validation";
import { validationError } from "./errors";

/** Parse untrusted input or throw a VALIDATION AppError with per-field messages. */
export function parseInput<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) throw validationError(toFieldErrors(result.error));
  return result.data;
}
