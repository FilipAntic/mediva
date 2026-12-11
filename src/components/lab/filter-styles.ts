/** Large form fields for the laboratory's filter panels (protocols, reports). */
export const filterField =
  "h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 shadow-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20";

export const filterChip = (active: boolean) =>
  `h-9 rounded-full border px-4 text-sm font-medium ${active ? "border-teal-700 bg-teal-700 text-white" : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"}`;
