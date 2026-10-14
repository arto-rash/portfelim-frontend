"use client";

import { useI18n } from "@/lib/i18n";
import { FILLS, FILL_NAMES, type FillName } from "@/lib/figures/svg";
import { tile } from "./kit/controls";

/**
 * A figure's colour: a row of light tints and "none" (see-through). The
 * unset value is the figure's usual pale blue, shown as chosen.
 */
export function FillPicker({ value, onChange, fallback = "blue", compact = false }: { value: FillName | undefined; onChange: (next: FillName | undefined) => void; fallback?: FillName; compact?: boolean }) {
  const { t } = useI18n();
  const current = value ?? fallback;

  return (
    <span className={`inline-flex flex-wrap items-center ${compact ? "gap-1" : "gap-1.5"}`} role="radiogroup" aria-label={t("fig_fill")}>
      {FILL_NAMES.map((name) => {
        const swatch = (
          <span
            className={`block shrink-0 rounded-full border ${compact ? "h-4 w-4" : "h-6 w-6"} ${compact && current === name ? "border-brand-600 ring-2 ring-brand-200" : "border-slate-300"}`}
            style={name === "none" ? { background: "linear-gradient(135deg, #fff 45%, #ef4444 45%, #ef4444 55%, #fff 55%)" } : { background: FILLS[name] }}
          />
        );
        return (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={current === name}
            title={t(name === "none" ? "fig_fill_none" : "fig_fill")}
            onClick={() => onChange(name === fallback ? undefined : name)}
            // Finger-sized squares, as every other picker; the compact dots stay small inside a row of fields.
            className={compact ? "shrink-0" : `${tile(current === name)} h-11 w-11 md:h-9 md:w-9`}
          >
            {swatch}
          </button>
        );
      })}
    </span>
  );
}
