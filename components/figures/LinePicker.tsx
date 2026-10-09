"use client";

import { useI18n } from "@/lib/i18n";
import { CURVE_COLORS, LINE_DASHES } from "@/lib/figures/svg";
import type { CurveColor, LineStyle } from "@/lib/figures/types";

/**
 * A curve's line: solid, dashed or dotted, and its colour. Unset, the curve
 * keeps the look it gets by its place among the curves.
 */
export function LinePicker({
  line,
  color,
  fallback,
  onChange,
}: {
  line?: LineStyle;
  color?: CurveColor;
  /** What it looks like now without a choice: shown as selected. */
  fallback: { line: LineStyle; color: CurveColor };
  onChange: (next: { line?: LineStyle; color?: CurveColor }) => void;
}) {
  const { t } = useI18n();
  const currentLine = line ?? fallback.line;
  const currentColor = color ?? fallback.color;

  return (
    <span className="inline-flex shrink-0 items-center gap-1.5">
      <span className="inline-flex overflow-hidden rounded border border-slate-200 bg-white" role="radiogroup" aria-label={t("fig_line")}>
        {(Object.keys(LINE_DASHES) as LineStyle[]).map((name) => (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={currentLine === name}
            title={t(`fig_line_${name}`)}
            onClick={() => onChange({ line: name, color })}
            className={`px-1.5 py-1 ${currentLine === name ? "bg-brand-50" : "hover:bg-slate-50"}`}
          >
            <svg width="22" height="8" aria-hidden>
              <line x1="1" y1="4" x2="21" y2="4" stroke={CURVE_COLORS[currentColor]} strokeWidth="2.2" strokeDasharray={LINE_DASHES[name]} strokeLinecap="round" />
            </svg>
          </button>
        ))}
      </span>
      <span className="inline-flex items-center gap-0.5" role="radiogroup" aria-label={t("fig_fill")}>
        {(Object.keys(CURVE_COLORS) as CurveColor[]).map((name) => (
          <button
            key={name}
            type="button"
            role="radio"
            aria-checked={currentColor === name}
            onClick={() => onChange({ line, color: name })}
            className={`h-4 w-4 rounded-full border ${currentColor === name ? "ring-2 ring-brand-200 border-white" : "border-white"}`}
            style={{ background: CURVE_COLORS[name] }}
          />
        ))}
      </span>
    </span>
  );
}
