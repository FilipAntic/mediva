import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Building2 } from "lucide-react";
import { getContextResolution } from "@/server/auth/session";
import { prisma } from "@/server/db/client";
import { getAuthUserId } from "@/server/auth/session";
import { logoutAction, selectClinicAction } from "../actions";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Izbor ordinacije" };

export default async function SelectClinicPage() {
  const userId = await getAuthUserId();
  if (!userId) redirect("/login");
  const r = await getContextResolution();
  if (r.kind === "no_access") redirect("/no-access");
  // Always list all active memberships so users can switch even when one is already selected.
  const memberships = await prisma.membership.findMany({
    where: { userId, status: "active", tenant: { status: "active" } },
    include: { tenant: { select: { id: true, name: true } } },
    orderBy: { tenant: { name: "asc" } },
  });
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Izaberite ordinaciju</h1>
      <p className="mb-5 text-sm text-slate-500">Vaš nalog ima pristup u više ordinacija.</p>
      <ul className="space-y-2">
        {memberships.map((m) => (
          <li key={m.id}>
            <form action={selectClinicAction}>
              <input type="hidden" name="tenantId" value={m.tenant.id} />
              <button
                type="submit"
                className="flex w-full items-center gap-3 rounded-lg border border-slate-200 px-4 py-3 text-left text-sm font-medium hover:border-teal-300 hover:bg-teal-50"
              >
                <Building2 className="size-4 text-teal-700" aria-hidden />
                {m.tenant.name}
              </button>
            </form>
          </li>
        ))}
      </ul>
      <form action={logoutAction} className="mt-5 text-center">
        <Button type="submit" variant="link" size="sm">Odjavi se</Button>
      </form>
    </>
  );
}
