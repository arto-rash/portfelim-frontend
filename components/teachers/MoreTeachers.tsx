"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";

/**
 * The directory as one scrolling list: the first batch comes with the page,
 * and the next loads by itself as the visitor nears the end. The "more" link
 * under the list is a real link to the next page, so it still works without
 * JavaScript and crawlers can still follow it; with JavaScript it just loads
 * the batch in place.
 *
 * Keep this file identical in the landing and app repos.
 */

type Page<T> = { data: T[]; current_page: number; last_page: number };

type State<T> = { first: Page<T> | null; extra: T[]; next: number | null; failed: boolean };

const start = <T,>(first: Page<T> | null): State<T> => ({
  first,
  extra: [],
  next: first && first.current_page < first.last_page ? first.current_page + 1 : null,
  failed: false,
});

export function useMoreTeachers<T extends { slug: string }>(
  first: Page<T> | null,
  fetchPage: (page: number) => Promise<Page<T> | null>,
) {
  const [state, setState] = useState<State<T>>(() => start(first));
  const [loading, setLoading] = useState(false);
  const inFlight = useRef(false);

  // New filters bring a new first page: the list starts over.
  if (state.first !== first) setState(start(first));

  const load = useCallback(async () => {
    const page = state.next;
    if (page === null || inFlight.current) return;
    inFlight.current = true;
    setLoading(true);
    try {
      const result = await fetchPage(page);
      setState((prev) => {
        if (prev.first !== state.first) return prev; // filters changed meanwhile
        if (!result) return { ...prev, failed: true };
        const seen = new Set([...(prev.first?.data ?? []), ...prev.extra].map((t) => t.slug));

        return {
          ...prev,
          extra: [...prev.extra, ...result.data.filter((t) => !seen.has(t.slug))],
          next: result.current_page < result.last_page ? result.current_page + 1 : null,
          failed: false,
        };
      });
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, [state.next, state.first, fetchPage]);

  return {
    teachers: [...(first?.data ?? []), ...state.extra],
    nextPage: state.next,
    loading,
    failed: state.failed,
    load,
  };
}

/**
 * The end of the list: loads the next batch when it comes within about a
 * screen of view, and is itself the link to that batch.
 */
export function MoreTeachers({
  nextPage,
  loading,
  failed,
  load,
  label,
  renderLink,
}: {
  nextPage: number | null;
  loading: boolean;
  failed: boolean;
  load: () => void;
  label: string;
  renderLink: (props: {
    page: number;
    className: string;
    onClick: (e: React.MouseEvent) => void;
    children: React.ReactNode;
  }) => React.ReactNode;
}) {
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = sentinel.current;
    // After a failure the visitor retries by hand; no loop of failing requests.
    if (!el || nextPage === null || loading || failed) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) load();
      },
      { rootMargin: "0px 0px 800px 0px" },
    );
    observer.observe(el);

    return () => observer.disconnect();
  }, [nextPage, loading, failed, load]);

  if (nextPage === null) return null;

  return (
    <div ref={sentinel} className="mt-8 flex justify-center">
      {loading ? (
        <Loader2 size={22} className="animate-spin text-ink-muted" aria-label={label} />
      ) : (
        renderLink({
          page: nextPage,
          className:
            "rounded-[var(--radius-control)] border border-line-strong bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-subtle",
          onClick: (e) => {
            e.preventDefault();
            load();
          },
          children: label,
        })
      )}
    </div>
  );
}
