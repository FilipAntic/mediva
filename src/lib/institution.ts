import { z } from "zod";

/** Kinds of institution that can register on their own; the first one is the default. */
export const SIGNUP_VERTICALS = ["dental", "laboratory"] as const;
export type SignupVertical = (typeof SIGNUP_VERTICALS)[number];

export const signupVerticalSchema = z.enum(SIGNUP_VERTICALS, { error: "Izaberite vrstu ustanove." }).default("dental");

/** The website's laboratory page links to /signup?za=laboratorija. */
export const LABORATORY_SIGNUP_PARAM = "laboratorija";

export function signupVerticalFromParam(value: string | string[] | undefined): SignupVertical {
  return value === LABORATORY_SIGNUP_PARAM ? "laboratory" : "dental";
}
