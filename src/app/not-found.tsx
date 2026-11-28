import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto mt-24 max-w-md px-4 text-center">
      <p className="text-sm font-medium text-teal-700">404</p>
      <h1 className="mt-1 text-xl font-semibold">Stranica nije pronađena</h1>
      <p className="mt-2 text-sm text-slate-500">Traženi podatak ne postoji ili nemate pristup.</p>
      <Link href="/" className="mt-6 inline-block text-sm font-medium text-teal-700 hover:underline">Nazad na početnu</Link>
    </div>
  );
}
