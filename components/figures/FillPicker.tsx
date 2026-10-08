"use client";

import { useI18n } from "@/lib/i18n";
import { FILLS, FILL_NAMES, type FillName } from "@/lib/figures/svg";

/**
 * A figure's colour: a row of light tints and "none" (see-through). The
 * unset value is the figure's usual pale blue, shown as chosen.
 */
export function FillPicker({ value, onChange, fallback = "blue", compact = false }: { value: FillName | undefined; onChange: (next: FillName | undefined) => void; fallback?: FillName; compact?: boolean }) {
  const { t } = useI18n();
  const current = value ?? fallback;
  const size = compact ? "h-4 w-4" : "h-5 w-5";

  return (
    <span className="inline-flex items-center gap-1" role="radiogroup" aria-label={t("fig_fill")}>
      {FILL_NAMES.map((name) => (
        <button
          key={name}
          type="button"
          role="radio"
          aria-checked={current === name}
          title={t(name === "none" ? "fig_fill_none" : "fig_fill")}
          onClick={() => onChange(name === fallback ? undefined : name)}
          className={`${size} shrink-0 rounded-full border ${current === name ? "border-brand-600 ring-2 ring-brand-200" : "border-slate-300 hover:border-slate-400"}`}
          style={
            name === "none"
              ? { background: "linear-gradient(135deg, #fff 45%, #ef4444 45%, #ef4444 55%, #fff 55%)" }
              : { background: FILLS[name] }
          }
        />
      ))}
    </span>
  );
}
