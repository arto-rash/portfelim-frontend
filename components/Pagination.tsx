"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

/** Prev / numbered / next pager for Laravel-paginated lists. */
export function Pagination({
  page,
  lastPage,
  onChange,
}: {
  page: number;
  lastPage: number;
  onChange: (page: number) => void;
}) {
  if (lastPage <= 1) return null;

  // Window of up to 5 pages centred on the current one.
  const start = Math.max(1, Math.min(page - 2, lastPage - 4));
  const pages = Array.from({ length: Math.min(5, lastPage) }, (_, i) => start + i);

  const btn = "grid h-9 w-9 place-items-center rounded-lg border text-sm";

  return (
    <nav className="mt-8 flex items-center justify-center gap-1.5">
      <button
        onClick={() => onChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
        className={`${btn} border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40`}
      >
        <ChevronLeft size={16} />
      </button>
      {pages.map((p) => (
        <button
          key={p}
          onClick={() => onChange(p)}
          className={`${btn} ${
            p === page
              ? "border-indigo-600 bg-indigo-600 font-semibold text-white"
              : "border-slate-200 text-slate-600 hover:bg-slate-50"
          }`}
        >
          {p}
        </button>
      ))}
      <button
        onClick={() => onChange(page + 1)}
        disabled={page >= lastPage}
        aria-label="Next page"
        className={`${btn} border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40`}
      >
        <ChevronRight size={16} />
      </button>
    </nav>
  );
}
