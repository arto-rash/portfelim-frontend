"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Link-based pagination, not buttons: pages are real URLs so they can be
 * crawled, shared and opened in a new tab. Renders nothing on a single page.
 */
export function Pagination({
  page,
  lastPage,
  hrefFor,
}: {
  page: number;
  lastPage: number;
  hrefFor: (page: number) => string;
}) {
  if (lastPage <= 1) return null;

  // A five-page window that stays put at either end.
  const start = Math.max(1, Math.min(page - 2, lastPage - 4));
  const pages = Array.from({ length: Math.min(5, lastPage) }, (_, i) => start + i).filter((p) => p <= lastPage);

  const arrow = "grid h-9 w-9 place-items-center rounded-lg border border-line text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink";

  return (
    <nav className="mt-10 flex items-center justify-center gap-1.5" aria-label="Pagination">
      {page > 1 && (
        <Link href={hrefFor(page - 1)} className={arrow} aria-label={`Page ${page - 1}`} rel="prev">
          <ChevronLeft size={16} />
        </Link>
      )}

      {pages.map((p) => (
        <Link
          key={p}
          href={hrefFor(p)}
          aria-current={p === page ? "page" : undefined}
          className={`grid h-9 min-w-9 place-items-center rounded-lg px-2 text-sm font-semibold transition-colors ${
            p === page
              ? "bg-brand-600 text-white"
              : "border border-line text-ink-secondary hover:bg-surface-subtle hover:text-ink"
          }`}
        >
          {p}
        </Link>
      ))}

      {page < lastPage && (
        <Link href={hrefFor(page + 1)} className={arrow} aria-label={`Page ${page + 1}`} rel="next">
          <ChevronRight size={16} />
        </Link>
      )}
    </nav>
  );
}
