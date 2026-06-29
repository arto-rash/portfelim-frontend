"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n";
import { LanguageSelector } from "@/components/LanguageSelector";

export function Footer() {
  const { t } = useI18n();
  return (
    <footer className="mt-auto border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10">
        <div className="flex flex-col gap-8 sm:flex-row sm:justify-between">
          <div className="max-w-xs">
            <div className="flex items-center gap-2 font-bold text-slate-900">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-indigo-600 text-sm text-white">P</span>
              Portfelim
            </div>
            <p className="mt-2 text-sm text-slate-500">{t("footer_tagline")}</p>
            <div className="mt-4">
              <LanguageSelector dropUp className="inline-block" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-10 text-sm">
            <div>
              <p className="font-semibold text-slate-900">{t("footer_product")}</p>
              <ul className="mt-3 space-y-2 text-slate-600">
                <li>
                  <Link href="/blog" className="hover:text-slate-900">
                    {t("footer_blog")}
                  </Link>
                </li>
                <li>
                  <Link href="/login" className="hover:text-slate-900">
                    {t("log_in")}
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="font-semibold text-slate-900">{t("footer_legal")}</p>
              <ul className="mt-3 space-y-2 text-slate-600">
                <li>
                  <Link href="/privacy" className="hover:text-slate-900">
                    {t("footer_privacy")}
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-slate-900">
                    {t("footer_terms")}
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>
        <p className="mt-8 text-xs text-slate-400">© 2026 Portfelim. {t("footer_rights")}</p>
      </div>
    </footer>
  );
}
