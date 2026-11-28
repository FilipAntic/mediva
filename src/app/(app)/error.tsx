"use client";

import { Button } from "@/components/ui/button";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto mt-16 max-w-md rounded-xl border border-red-200 bg-white p-8 text-center shadow-sm">
      <p className="font-medium text-slate-900">Došlo je do greške</p>
      <p className="mt-1 text-sm text-slate-500">Stranica trenutno ne može da se učita. Pokušajte ponovo; ako se greška ponavlja, obratite se podršci.</p>
      <Button className="mt-4" onClick={reset}>Pokušaj ponovo</Button>
    </div>
  );
}
