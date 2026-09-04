"use client";

import Link from "next/link";
import { CloudOff } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/**
 * Shown when the API can't be reached at render time.
 *
 * The taxonomy request failed, so a brief backend outage
 * degrades the page instead of turning it into a 500. This is what "degraded"
 * looks like — with its own copy, rather than borrowing the contact-reveal
 * error, which read as a non-sequitur on a directory page.
 */
export function TaxonomyUnavailable() {
  const { t } = useI18n();

  return (
    <div className="mx-auto max-w-md px-4 py-24 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-surface-subtle text-ink-muted">
        <CloudOff size={22} />
      </span>
      <h1 className="mt-5 font-display text-xl font-bold text-ink">{t("t_unavailable_title")}</h1>
      <p className="mt-2 text-sm text-ink-secondary">{t("t_unavailable_text")}</p>
      <Link
        href="/"
        className="mt-6 inline-block rounded-[var(--radius-control)] border border-line-strong px-5 py-2.5 text-sm font-semibold text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
      >
        {t("t_unavailable_cta")}
      </Link>
    </div>
  );
}
