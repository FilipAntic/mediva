import { LogoMark } from "@/components/brand/logo-mark";
import { t } from "@/i18n";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-teal-50 to-slate-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <LogoMark className="mx-auto mb-3 size-11 shadow-sm" />
          <p className="text-xl font-semibold tracking-tight text-slate-900">Mediva</p>
          <p className="text-sm text-slate-500">{t.app.tagline}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">{children}</div>
      </div>
    </main>
  );
}
