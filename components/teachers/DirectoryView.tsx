"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { CebisFace } from "@/components/brand/CebisFace";
import type { Paginated, Taxonomy, TeacherCard as Card } from "@/lib/api";
import { canonicalHref, type Filters } from "@/lib/teacherFilters";
import { FilterBar, SortSelect } from "@/components/teachers/FilterBar";
import { Pagination } from "@/components/teachers/Pagination";
import { TeacherCard } from "@/components/teachers/TeacherCard";
import { SkeletonCard } from "@/components/ui/Skeleton";

/**
 * The directory results — a port of the marketing site's DirectoryView.
 *
 * Over there the teachers arrive as props from a server component. Here the
 * page fetches them in the browser (this app renders an auth skeleton during
 * SSR, so server rendering would buy nothing), which is why this copy takes a
 * single-language taxonomy and a `loading` flag instead of a per-language map.
 * Previous results stay on screen, dimmed, while the next set loads: a filter
 * change should read as the list updating, not the page resetting.
 */
export function DirectoryView({
  page,
  filters,
  taxonomy,
  /** Rendered above the filters. */
  heading,
  loading = false,
}: {
  page: Paginated<Card> | null;
  filters: Filters;
  taxonomy: Taxonomy;
  heading?: React.ReactNode;
  loading?: boolean;
}) {
  const { t } = useI18n();
  const teachers = page?.data ?? [];
  const districts = filters.city ? (taxonomy.districts[filters.city] ?? []) : [];
  const grid = "mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3";

  return (
    <div>
      {heading}

      <div className="mt-8">
        <FilterBar filters={filters} taxonomy={taxonomy} total={page?.total} busy={loading} />
      </div>

      {page && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-muted">
            {page.total} {t("t_dir_teachers")}
          </p>
          {page.total > 1 && <SortSelect filters={filters} />}
        </div>
      )}

      {!page && loading ? (
        <div className={grid} aria-busy>
          {Array.from({ length: 6 }, (_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : teachers.length > 0 ? (
        <>
          <div className={`${grid} transition-opacity ${loading ? "opacity-60" : ""}`} aria-busy={loading}>
            {teachers.map((teacher) => (
              <TeacherCard
                key={teacher.slug}
                teacher={teacher}
                subjects={taxonomy.subjects}
                cities={taxonomy.cities}
                districts={districts.length > 0 ? districts : allDistricts(taxonomy)}
                modes={taxonomy.modes}
                programs={taxonomy.programs}
              />
            ))}
          </div>

          <Pagination
            page={page?.current_page ?? 1}
            lastPage={page?.last_page ?? 1}
            hrefFor={(p) => canonicalHref({ ...filters, page: p > 1 ? String(p) : undefined })}
          />
        </>
      ) : (
        <div className="mt-4 rounded-[var(--radius-card)] border border-dashed border-line-strong bg-surface-muted px-6 py-16 text-center">
          {/* Cəbiş müəllim looked, and looks appropriately sorry about it. */}
          <CebisFace mood="empty" className="mx-auto h-16 w-16" />
          <p className="mt-4 font-display text-lg font-bold text-ink">{t("t_dir_empty_title")}</p>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-ink-secondary">{t("t_dir_empty_text")}</p>
          <Link
            href="/teachers"
            className="mt-5 inline-block rounded-[var(--radius-control)] bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
          >
            {t("t_dir_empty_cta")}
          </Link>
        </div>
      )}
    </div>
  );
}

/**
 * Cards can show a district for any city, so when no city is filtered they need
 * every district's label, not just one city's.
 */
function allDistricts(taxonomy: Taxonomy) {
  return Object.values(taxonomy.districts).flat();
}
