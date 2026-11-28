import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { getAuthUserId } from "@/server/auth/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Prijava" };

const ERRORS: Record<string, string> = {
  link: "Link je neispravan ili je istekao. Zatražite novi.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const sp = await searchParams;
  if (await getAuthUserId()) redirect("/");
  const next = typeof sp.next === "string" ? sp.next : undefined;
  const error = typeof sp.error === "string" ? ERRORS[sp.error] : undefined;
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Prijava</h1>
      <p className="mb-5 text-sm text-slate-500">Prijavite se svojim poslovnim nalogom.</p>
      {error && <Alert tone="error" className="mb-4">{error}</Alert>}
      <LoginForm next={next} />
    </>
  );
}
