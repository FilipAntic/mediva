import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAuthUserId } from "@/server/auth/session";
import { canRegisterClinic, getSignupVertical } from "@/server/services/signup";
import { env } from "@/server/env";
import { registerClinicAction } from "../signup-actions";
import { ClinicForm } from "./form";

export const metadata: Metadata = { title: "Vaša ustanova" };

export default async function OnboardingPage() {
  const userId = await getAuthUserId();
  if (!userId) redirect("/login");
  if (!env.signupEnabled) redirect("/no-access");
  if (!(await canRegisterClinic(userId))) redirect("/");
  return (
    <>
      <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-teal-700">Korak 2 od 3</p>
      <h1 className="mb-1 text-lg font-semibold">Vaša ustanova</h1>
      <p className="mb-5 text-sm text-slate-500">Osnovni podaci — sve ostalo možete podesiti kasnije. Počinjete na Free paketu, bez plaćanja.</p>
      <ClinicForm
        action={registerClinicAction}
        defaultVertical={await getSignupVertical(userId)}
        termsUrl={process.env.TERMS_URL ?? "https://medora-z8bt.vercel.app/sr/uslovi-koriscenja"}
        dpaUrl={process.env.DPA_URL ?? null}
        termsVersion={env.termsVersion}
      />
    </>
  );
}
