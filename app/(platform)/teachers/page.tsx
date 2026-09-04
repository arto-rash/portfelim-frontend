"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { api, type Paginated, type Taxonomy, type TeacherCard } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { parseFilters } from "@/lib/teacherFilters";
import { DirectoryView } from "@/components/teachers/DirectoryView";
import { DirectoryHeading } from "@/components/teachers/DirectoryHeading";
import { TeacherDoor } from "@/components/teachers/TeacherDoor";
import { TaxonomyUnavailable } from "@/components/teachers/TaxonomyUnavailable";
import { SkeletonPage } from "@/components/ui/Skeleton";

/**
 * The teacher directory, inside the app shell.
 *
 * The same directory as the marketing site's front page — the same
 * components, ported — so a signed-in teacher browsing colleagues keeps the
 * sidebar and sees exactly what a visitor on jabish.az sees. The (platform)
 * layout renders app chrome for members and marketing chrome for guests.
 *
 * Filter state lives in the URL (see lib/teacherFilters): FilterBar and the
 * pagination navigate, this page reads the query string back and fetches.
 * That is what makes a filtered view linkable and the back button honest.
 *
 * Individual profiles still open on the marketing site, in a new tab: that
 * page is the indexed, shareable one.
 */

/** Empty vocabulary so the filter bar can render its shell before the taxonomy arrives. */
const EMPTY_TAXONOMY: Taxonomy = {
  subjects: [],
  grades: [],
  languages: [],
  dayparts: [],
  programs: [],
  program_groups: [],
  modes: [],
  cities: [],
  districts: {},
  in_person_modes: [],
};

function Directory() {
  const { lang } = useI18n();
  // AdaptiveFrame only renders this page once auth has resolved.
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const qs = searchParams.toString();

  const [taxonomy, setTaxonomy] = useState<Taxonomy | null>(null);
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState<Paginated<TeacherCard> | null>(null);
  const [loading, setLoading] = useState(true);
  const loadedOnce = useRef(false);

  // Labels are localised server-side, so the vocabulary follows the UI
  // language. After the first load the request bypasses the browser cache:
  // the response is cached for a minute per URL, and the URL does not change
  // with the language.
  useEffect(() => {
    let alive = true;

    api
      .taxonomy({ fresh: loadedOnce.current })
      .then((next) => {
        if (!alive) return;
        setTaxonomy(next);
        loadedOnce.current = true;
      })
      .catch(() => {
        if (alive) setFailed(true);
      });

    return () => {
      alive = false;
    };
  }, [lang]);

  // Memoised on the query string: FilterBar keys its debounce on this identity.
  const filters = useMemo(
    () => parseFilters(Object.fromEntries(new URLSearchParams(qs)), taxonomy),
    [qs, taxonomy],
  );

  useEffect(() => {
    if (!taxonomy) return;

    // Search is debounced and the filters change independently, so a slow
    // request can land after a newer one; the guard drops the superseded reply.
    let alive = true;

    // Kicked off in a microtask so the effect body itself never updates state
    // synchronously, which is what cascades renders.
    queueMicrotask(async () => {
      if (!alive) return;
      setLoading(true);
      try {
        const result = await api.publicTeachers({
          ...filters,
          page: filters.page ? Number(filters.page) : undefined,
        });
        if (alive) setPage(result);
      } catch {
        if (alive) setPage(null);
      } finally {
        if (alive) setLoading(false);
      }
    });

    return () => {
      alive = false;
    };
  }, [filters, taxonomy]);

  if (failed) return <TaxonomyUnavailable />;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:py-14">
      <DirectoryView
        page={page}
        filters={filters}
        taxonomy={taxonomy ?? EMPTY_TAXONOMY}
        loading={loading || !taxonomy}
        heading={<DirectoryHeading />}
      />

      {user === null && <TeacherDoor />}
    </div>
  );
}

export default function TeacherDirectoryPage() {
  return (
    <Suspense fallback={<SkeletonPage />}>
      <Directory />
    </Suspense>
  );
}
