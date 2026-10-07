"use client";

import Link from "next/link";
import { FEATURES } from "@/lib/features";
import { directoryUrl } from "@/lib/links";
import { useI18n } from "@/lib/i18n";
import { LanguageSelector } from "@/components/LanguageSelector";
import { Logo } from "@/components/brand/Logo";

export function SiteFooter() {
  const { t } = useI18n();

  const columns: { titleKey: Parameters<typeof t>[0]; links: { href: string; labelKey: Parameters<typeof t>[0] }[] }[] = [
    {
      titleKey: "footer_for_teachers",
      links: [
        { href: "/register", labelKey: "footer_link_ai_exams" },
        { href: "/quiz", labelKey: "footer_link_take_quiz" },
        ...(FEATURES.profiles ? [{ href: directoryUrl(), labelKey: "footer_link_profiles" as const }] : []),
        ...(FEATURES.jobs ? [{ href: "/jobs", labelKey: "footer_link_find_jobs" as const }] : []),
      ],
    },
    ...(FEATURES.orgs
      ? [
          {
            titleKey: "footer_for_orgs" as const,
            links: [
              { href: "/register", labelKey: "footer_link_post_job" as const },
              { href: directoryUrl(), labelKey: "footer_link_browse_teachers" as const },
            ],
          },
        ]
      : []),
    ...(FEATURES.students
      ? [
          {
            titleKey: "footer_for_students" as const,
            links: [
              { href: "/quiz", labelKey: "footer_link_take_quiz" as const },
              { href: "/register", labelKey: "footer_link_my_lessons" as const },
            ],
          },
        ]
      : []),
    {
      titleKey: "footer_company",
      links: [
        // The blog lives on jabish.az. Linked there directly: "/blog" is only a
        // redirect, and prefetching it made the browser fetch the other origin.
        { href: "https://jabish.az/blogs", labelKey: "footer_blog" },
        { href: "/privacy", labelKey: "footer_privacy" },
        { href: "/terms", labelKey: "footer_terms" },
      ],
    },
  ];

  return (
    <footer className="mt-auto border-t border-line bg-surface">
      <div className="mx-auto max-w-6xl px-4 py-12">
        <div className="flex flex-col gap-10 lg:flex-row lg:justify-between">
          <div className="max-w-xs">
            <Logo build="tile" markClassName="h-8 w-8" />
            <p className="mt-2 text-sm text-ink-muted">{t("footer_tagline")}</p>
            <div className="mt-4">
              <LanguageSelector dropUp className="inline-block" />
            </div>
          </div>
          <div className={`grid grid-cols-2 gap-8 text-sm ${columns.length >= 4 ? "sm:grid-cols-4" : ""}`}>
            {columns.map((column) => (
              <div key={column.titleKey}>
                <p className="font-semibold text-ink">{t(column.titleKey)}</p>
                <ul className="mt-3 space-y-2 text-ink-secondary">
                  {column.links.map((link) => (
                    <li key={link.labelKey}>
                      <Link href={link.href} className="transition-colors hover:text-ink">
                        {t(link.labelKey)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
        <p className="mt-10 text-xs text-ink-muted">© 2026 Jabish. {t("footer_rights")}</p>
      </div>
    </footer>
  );
}
