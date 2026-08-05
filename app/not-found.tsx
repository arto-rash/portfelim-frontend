"use client";

import Link from "next/link";
import { LogoMark } from "@/components/brand/Logo";
import { useI18n } from "@/lib/i18n";

/**
 * 404.
 *
 * The joke rests on the mark being a pair of spectacles — he put them on and
 * still could not find it. The mark is drawn large for that reason; without it
 * the line is just words.
 */
export default function NotFound() {
  const { t } = useI18n();

  return (
    <div className="mx-auto flex max-w-xl flex-col items-center px-4 py-24 text-center">
      <LogoMark className="h-20 w-20" />
      <h1 className="mt-6 font-display text-2xl font-bold text-ink sm:text-3xl">{t("nf_title")}</h1>
      <p className="mt-3 text-base text-ink-secondary">{t("nf_body")}</p>
      <Link
        href="/"
        className="mt-8 rounded-[var(--radius-control)] bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
      >
        {t("nf_home")}
      </Link>
    </div>
  );
}
