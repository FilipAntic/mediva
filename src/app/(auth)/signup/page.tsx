import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAuthUserId } from "@/server/auth/session";
import { env } from "@/server/env";
import { signupAction } from "../signup-actions";
import { SignupForm } from "./form";
import { signupVerticalFromParam, type SignupVertical } from "@/lib/institution";
import { SIGNUP_SOURCE_PARAM, signupSourceFromParam } from "@/lib/signup-source";

const FREE_PLAN_LEAD: Record<SignupVertical, string> = {
  dental: "Free paket: do 100 aktivnih pacijenata, 2 člana tima, kalendar, karton, odontogram i planovi terapije.",
  laboratory: "Za mikrobiološke laboratorije. Free paket: do 100 aktivnih pacijenata, 2 člana tima, protokoli, antibiogram i PDF nalazi.",
};

export const metadata: Metadata = { title: "Registracija" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const params = await searchParams;
  const vertical = signupVerticalFromParam(params.za);
  const source = signupSourceFromParam(params[SIGNUP_SOURCE_PARAM]);
  if (await getAuthUserId()) redirect("/");
  if (!env.signupEnabled) {
    return (
      <>
        <h1 className="mb-1 text-lg font-semibold">Registracija još nije otvorena</h1>
        <p className="mb-5 text-sm text-slate-500">Nove korisnike trenutno uključujemo pojedinačno. Javite nam se preko sajta i dogovorićemo početak.</p>
        <Link href="/login" className="text-sm font-medium text-teal-700 hover:underline">Već imate nalog? Prijavite se</Link>
      </>
    );
  }
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Počnite besplatno</h1>
      <p className="mb-5 text-sm text-slate-500">{FREE_PLAN_LEAD[vertical]}</p>
      <SignupForm action={signupAction} vertical={vertical} source={source} />
      <p className="mt-5 text-center text-sm text-slate-500">Već imate nalog? <Link href="/login" className="font-medium text-teal-700 hover:underline">Prijavite se</Link></p>
    </>
  );
}
