import type { Metadata } from "next";
import { logoutAction } from "../actions";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Nema pristupa" };

export default function NoAccessPage() {
  return (
    <>
      <h1 className="mb-1 text-lg font-semibold">Nemate aktivan pristup</h1>
      <p className="mb-5 text-sm text-slate-500">
        Vaš nalog trenutno nije aktivan ni u jednoj ordinaciji. Ako mislite da je ovo greška, obratite se vlasniku ordinacije.
      </p>
      <form action={logoutAction}>
        <Button type="submit" variant="secondary" className="w-full">Odjavi se</Button>
      </form>
    </>
  );
}
