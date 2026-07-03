"use client";

import { Check } from "lucide-react";
import { LANGS, useI18n } from "@/lib/i18n";
import { Card } from "@/components/ui/Card";

const NATIVE_NAMES: Record<string, string> = {
  az: "Azərbaycan dili",
  ru: "Русский",
  en: "English",
};

export function PreferencesSection() {
  const { t, lang, setLang } = useI18n();

  return (
    <Card>
      <h2 className="text-sm font-semibold text-ink">{t("language_section")}</h2>
      <p className="mt-0.5 text-xs text-ink-muted">{t("language_section_hint")}</p>
      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        {LANGS.map((l) => {
          const active = lang === l.code;
          return (
            <button
              key={l.code}
              onClick={() => setLang(l.code)}
              className={`flex items-center justify-between rounded-[var(--radius-control)] border px-3.5 py-3 text-left transition-colors ${
                active
                  ? "border-brand-500 bg-brand-50"
                  : "border-line hover:border-line-strong hover:bg-surface-subtle"
              }`}
            >
              <span>
                <span className={`block text-sm font-semibold ${active ? "text-brand-700" : "text-ink"}`}>
                  {NATIVE_NAMES[l.code]}
                </span>
                <span className="block text-xs uppercase text-ink-muted">{l.code}</span>
              </span>
              {active && <Check size={16} className="text-brand-600" />}
            </button>
          );
        })}
      </div>
    </Card>
  );
}
