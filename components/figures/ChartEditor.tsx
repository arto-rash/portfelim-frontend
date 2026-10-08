"use client";

import { useMemo } from "react";
import { Plus, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { renderChart } from "@/lib/figures/chart";
import type { ChartFigure } from "@/lib/figures/types";

/**
 * A data table typed as a table: groups down the side, measured sets across
 * the top, the chart drawn beside it as students and paper will see it.
 */

const MAX_CATEGORIES = 12;
const MAX_SERIES = 4;

const input = "w-full rounded border border-slate-200 bg-white px-2 py-1 text-sm text-slate-700 outline-none focus:border-brand-500";

/** "4,8" or "4.8"; blank is a gap. */
const parse = (text: string): number | null => {
  const n = Number(text.trim().replace(",", "."));
  return text.trim() === "" || !Number.isFinite(n) ? null : n;
};

export const CHART_STARTER: ChartFigure = {
  v: 1,
  kind: "chart",
  chart: "bar",
  categories: ["A", "B", "C"],
  series: [{ values: [3, 5, 2] }],
};

export function ChartEditor({ figure, onChange }: { figure: ChartFigure; onChange: (next: ChartFigure) => void }) {
  const { t } = useI18n();
  const rendered = useMemo(() => renderChart(figure), [figure]);
  const set = (patch: Partial<ChartFigure>) => onChange({ ...figure, ...patch });
  const { categories, series } = figure;

  const setValue = (si: number, ci: number, text: string) =>
    set({ series: series.map((s, k) => (k === si ? { ...s, values: categories.map((_, j) => (j === ci ? parse(text) : (s.values[j] ?? null))) } : s)) });

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div
        data-figure-editor="chart"
        className="max-w-[480px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />

      <div className="flex gap-1.5">
        {(["bar", "line"] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            onClick={() => set({ chart: kind })}
            className={`rounded-full border px-2.5 py-1 text-xs ${figure.chart === kind ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}
          >
            {t(kind === "bar" ? "fig_chart_bar" : "fig_chart_line")}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="text-xs text-slate-500">
          <thead>
            <tr>
              <th className="pb-1 pr-2 text-left font-semibold">{t("fig_chart_category")}</th>
              {series.map((s, si) => (
                <th key={si} className="pb-1 pr-2 text-left font-normal">
                  <span className="flex items-center gap-1">
                    <input
                      value={s.label ?? ""}
                      onChange={(e) => set({ series: series.map((x, k) => (k === si ? { ...x, label: e.target.value || undefined } : x)) })}
                      placeholder={series.length > 1 ? `${si + 1}` : t("fig_chart_series")}
                      className={`${input} w-24`}
                    />
                    {series.length > 1 && (
                      <button type="button" aria-label={t("fig_remove")} onClick={() => set({ series: series.filter((_, k) => k !== si) })} className="text-slate-400 hover:text-red-600">
                        <X size={13} />
                      </button>
                    )}
                  </span>
                </th>
              ))}
              {series.length < MAX_SERIES && (
                <th className="pb-1 text-left">
                  <button
                    type="button"
                    title={t("fig_chart_add_series")}
                    onClick={() => set({ series: [...series, { values: categories.map(() => null) }] })}
                    className="inline-flex items-center gap-1 font-normal text-slate-500 hover:text-brand-600"
                  >
                    <Plus size={12} /> {t("fig_chart_add_series")}
                  </button>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {categories.map((c, ci) => (
              <tr key={ci}>
                <td className="pb-1 pr-2">
                  <input value={c} onChange={(e) => set({ categories: categories.map((x, k) => (k === ci ? e.target.value : x)) })} className={`${input} w-40`} />
                </td>
                {series.map((s, si) => (
                  <td key={si} className="pb-1 pr-2">
                    <input
                      key={`${ci}-${si}-${categories.length}`}
                      defaultValue={s.values[ci] ?? ""}
                      onChange={(e) => setValue(si, ci, e.target.value)}
                      inputMode="decimal"
                      className={`${input} w-24`}
                    />
                  </td>
                ))}
                <td className="pb-1">
                  {categories.length > 1 && (
                    <button
                      type="button"
                      aria-label={t("fig_remove")}
                      onClick={() => set({ categories: categories.filter((_, k) => k !== ci), series: series.map((s) => ({ ...s, values: s.values.filter((_, k) => k !== ci) })) })}
                      className="text-slate-400 hover:text-red-600"
                    >
                      <X size={13} />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {categories.length < MAX_CATEGORIES && (
          <button
            type="button"
            onClick={() => set({ categories: [...categories, ""], series: series.map((s) => ({ ...s, values: [...categories.map((_, k) => s.values[k] ?? null), null] })) })}
            className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand-600"
          >
            <Plus size={12} /> {t("fig_chart_add_category")}
          </button>
        )}
      </div>

      <span className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
        {t("fig_axes")}:
        <input value={figure.xlabel ?? ""} onChange={(e) => set({ xlabel: e.target.value || undefined })} placeholder={t("fig_chart_category")} className={`${input} w-36`} />
        <input value={figure.ylabel ?? ""} onChange={(e) => set({ ylabel: e.target.value || undefined })} placeholder={t("fig_chart_value_ph")} className={`${input} w-36`} />
      </span>
    </div>
  );
}
