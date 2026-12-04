import type { Metadata } from "next";
import Link from "next/link";
import { logoutAction } from "../actions";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/server/auth/session";
import { prisma } from "@/server/db/client";

export const metadata: Metadata = { title: "Nema pristupa" };

export default async function NoAccessPage() {
  const user = await getCurrentUser();
  const suspended = user
    ? await prisma.membership.count({ where: { userId: user.id, status: "active", tenant: { status: "suspended" } } })
    : 0;
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">{suspended ? "Pristup ordinaciji je privremeno obustavljen" : "Nemate aktivan pristup"}</h1>
      <p className="mb-5 text-sm text-slate-500">
        {suspended
          ? "Nalog ordinacije je trenutno suspendovan. Podaci su sačuvani. Vlasnik ordinacije može kontaktirati Mediva podršku."
          : "Vaš nalog trenutno nije aktivan ni u jednoj ordinaciji. Ako mislite da je ovo greška, obratite se vlasniku ordinacije."}
      </p>
      {user?.isPlatformAdmin && (
        <Link href="/platform" className="mb-3 block rounded-lg bg-teal-700 px-4 py-2 text-center text-sm font-medium text-white hover:bg-teal-800">Panel platforme</Link>
      )}
      <form action={logoutAction}>
        <Button type="submit" variant="secondary" className="w-full">Odjavi se</Button>
      </form>
    </>
  );
}
