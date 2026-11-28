import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth/session";
import { SetPasswordForm } from "./set-password-form";

export const metadata: Metadata = { title: "Postavljanje lozinke" };

export default async function SetPasswordPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?error=link");
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Postavite lozinku</h1>
      <p className="mb-5 text-sm text-slate-500">Nalog: <span className="font-medium text-slate-700">{user.email}</span></p>
      <SetPasswordForm />
    </>
  );
}
