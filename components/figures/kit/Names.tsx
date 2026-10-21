"use client";

import { useI18n } from "@/lib/i18n";
import { HEAD } from "./controls";
import { controlCompactClasses } from "@/components/ui/Field";

/** The names a drawing uses for its quantities: the book's, or the teacher's own (under "More"). */
export function Names({ quantities, labels, onChange }: { quantities: { key: string; book: string }[]; labels?: Record<string, string>; onChange: (labels: Record<string, string> | undefined) => void }) {
  const { t } = useI18n();
  const set = (key: string, text: string) => {
    const next = { ...labels, [key]: text.slice(0, 12) };
    if (!text.trim()) delete next[key];
    onChange(Object.keys(next).length ? next : undefined);
  };
  return (
    <div className="space-y-1.5">
      <p className={HEAD}>{t("mach_names")}</p>
      <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-ink-secondary">
        {quantities.map((q) => (
          <label key={q.key} className="flex items-center gap-1.5">
            <i className="min-w-6">{q.book}</i>→
            <input type="text" value={labels?.[q.key] ?? ""} placeholder={q.book} maxLength={12} onChange={(e) => set(q.key, e.target.value)} className={`w-16 ${controlCompactClasses}`} aria-label={`${t("mach_names")}: ${q.book}`} />
          </label>
        ))}
      </div>
    </div>
  );
}
