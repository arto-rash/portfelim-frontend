"use client";

import { useI18n } from "@/lib/i18n";

/**
 * The front page's H1. Facet pages pass their own heading instead. The
 * goal-first door lives in the filter bar's "Hazırlıq" picker and on
 * /hazirliq — a chip row here duplicated both and cluttered the opening.
 */
export function DirectoryHeading() {
  const { t } = useI18n();

  return (
    <div className="relative">
      {/* Soft colour washes so the page opens on something warmer than a
          white sheet. Pure decoration: behind everything, non-interactive. */}
      <div
        aria-hidden
        className="pointer-events-none absolute -left-24 -top-16 -z-10 h-56 w-56 rounded-full opacity-60 blur-3xl"
        style={{ background: "var(--brand-100)" }}
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -top-10 left-52 -z-10 h-40 w-40 rounded-full opacity-50 blur-3xl"
        style={{ background: "var(--mark-soft)" }}
      />
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          {t("t_dir_title")}
        </h1>
        <p className="mt-3 text-base text-ink-secondary">
          {t("t_dir_sub")} <span className="mark-swipe font-medium text-ink">{t("t_dir_sub_em")}</span>
        </p>
      </div>
    </div>
  );
}
