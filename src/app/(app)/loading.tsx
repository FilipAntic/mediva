export default function Loading() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Učitavanje">
      <div className="h-8 w-56 rounded-lg bg-slate-200" />
      <div className="h-4 w-80 rounded bg-slate-200" />
      <div className="h-64 rounded-xl bg-slate-200/70" />
    </div>
  );
}
