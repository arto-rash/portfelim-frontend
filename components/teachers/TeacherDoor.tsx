"use client";

import Link from "next/link";
import { ArrowRight, GraduationCap } from "lucide-react";
import { useI18n } from "@/lib/i18n";

/**
 * A quiet card after the results for a visitor who is not signed in, pointing
 * at registration. Below the content on purpose — a teacher scrolling a
 * directory of colleagues will find it, a student hunting for a maths tutor
 * never trips over it. Members never see it: they already have an account.
 */
export function TeacherDoor() {
  const { t } = useI18n();

  return (
    <Link
      href="/register"
      className="group mt-12 flex items-center gap-4 rounded-[var(--radius-card)] border border-line bg-surface-muted p-5 transition-colors hover:border-brand-300"
    >
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
        <GraduationCap size={20} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display font-bold text-ink">{t("td_title")}</span>
        <span className="mt-0.5 block text-sm text-ink-secondary">{t("td_sub")}</span>
      </span>
      <ArrowRight
        size={18}
        className="shrink-0 text-ink-muted transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600"
      />
    </Link>
  );
}
