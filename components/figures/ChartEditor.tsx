"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { renderChart } from "@/lib/figures/chart";
import type { ChartFigure } from "@/lib/figures/types";
import { controlCompactClasses } from "@/components/ui/Field";
import { lookOf } from "@/lib/figures/look";
import { IconTabs, type EditorTab } from "./kit/IconTabs";
import { IconToggle } from "./kit/IconToggle";
import { KindTiles } from "./kit/KindTiles";
import { StyleSheet } from "./kit/StyleSheet";
import { AddButton, ElementList, SwatchButton } from "./kit/Buttons";
import { KindIcon } from "./kit/icons";
import { chartElements, elementKey, withChartLook } from "./kit/elements";

/**
 * A data table typed as a table: groups down the side, measured sets across
 * the top, the chart drawn beside it as students and paper will see it.
 */

const MAX_CATEGORIES = 12;
const MAX_SERIES = 4;

const input = controlCompactClasses;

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
  const [tab, setTab] = useState<EditorTab>("data");
  /** The series whose look is being chosen: tapped on the chart or picked from the list. */
  const [styling, setStyling] = useState<string | null>(null);
  const elements = chartElements(figure, { group: (n) => t("fig_el_series").replace("{n}", String(n)), slice: String, bars: "", line: "", dots: "", curve: "", trend: "" });
  const active = elements.find((e) => e.key === styling);

  const setValue = (si: number, ci: number, text: string) =>
    set({ series: series.map((s, k) => (k === si ? { ...s, values: categories.map((_, j) => (j === ci ? parse(text) : (s.values[j] ?? null))) } : s)) });

  const onTap = (e: React.MouseEvent) => {
    const hit = (e.target as Element).closest?.("[data-el]")?.getAttribute("data-el");
    if (hit) setStyling(elementKey(hit));
  };

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <div
        data-figure-editor="chart"
        onClick={onTap}
        className="max-w-[480px] cursor-pointer overflow-hidden rounded-lg border border-line bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />
      {active && (
        <StyleSheet
          name={active.name}
          rows={active.rows}
          look={lookOf(active.look, active.index, active.base)}
          onChange={(patch) => onChange(withChartLook(figure, active.key, patch))}
          onClose={() => setStyling(null)}
        />
      )}

      <KindTiles
        label={t("fig_kind")}
        value={figure.chart}
        onChange={(chart) => {
          setStyling(null);
          set({ chart });
        }}
        items={[
          { id: "bar", label: t("fig_k_bar"), icon: <KindIcon.bar /> },
          { id: "line", label: t("fig_k_line"), icon: <KindIcon.line /> },
        ]}
      />

      <IconTabs value={tab} onChange={setTab} />

      {tab === "data" && (
        <div className="overflow-x-auto">
          <table className="text-xs text-ink-muted">
            <thead>
              <tr>
                <th className="pb-1 pr-2 text-left font-semibold">{t("fig_chart_category")}</th>
                {series.map((s, si) => (
                  <th key={si} className="pb-1 pr-2 text-left font-normal">
                    <span className="flex items-center gap-1">
                      <SwatchButton el={elements[si]} onPick={setStyling} />
                      <input
                        value={s.label ?? ""}
                        onChange={(e) => set({ series: series.map((x, k) => (k === si ? { ...x, label: e.target.value || undefined } : x)) })}
                        placeholder={series.length > 1 ? `${si + 1}` : t("fig_chart_series")}
                        className={`${input} w-24`}
                      />
                      {series.length > 1 && (
                        <button type="button" aria-label={t("fig_remove")} onClick={() => set({ series: series.filter((_, k) => k !== si) })} className="grid h-11 w-7 place-items-center text-ink-muted hover:text-danger md:h-8">
                          <X size={14} />
                        </button>
                      )}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {categories.map((c, ci) => (
                <tr key={ci}>
                  <td className="pb-1 pr-2">
                    <input value={c} onChange={(e) => set({ categories: categories.map((x, k) => (k === ci ? e.target.value : x)) })} className={`${input} w-32`} />
                  </td>
                  {series.map((s, si) => (
                    <td key={si} className="pb-1 pr-2">
                      <input key={`${ci}-${si}-${categories.length}`} defaultValue={s.values[ci] ?? ""} onChange={(e) => setValue(si, ci, e.target.value)} inputMode="decimal" className={`${input} w-24`} />
                    </td>
                  ))}
                  <td className="pb-1">
                    {categories.length > 1 && (
                      <button
                        type="button"
                        aria-label={t("fig_remove")}
                        onClick={() => set({ categories: categories.filter((_, k) => k !== ci), series: series.map((s) => ({ ...s, values: s.values.filter((_, k) => k !== ci) })) })}
                        className="grid h-11 w-7 place-items-center text-ink-muted hover:text-danger md:h-8"
                      >
                        <X size={14} />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="flex flex-wrap gap-x-4">
            {categories.length < MAX_CATEGORIES && (
              <AddButton label={t("fig_chart_add_category")} onClick={() => set({ categories: [...categories, ""], series: series.map((s) => ({ ...s, values: [...categories.map((_, k) => s.values[k] ?? null), null] })) })} />
            )}
            {series.length < MAX_SERIES && <AddButton label={t("fig_chart_add_series")} onClick={() => set({ series: [...series, { values: categories.map(() => null) }] })} />}
          </div>
        </div>
      )}

      {tab === "look" && (
        <div className="space-y-3">
          <ElementList elements={elements} active={styling} onPick={setStyling} />
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
            {t("fig_axes")}:
            <input value={figure.xlabel ?? ""} onChange={(e) => set({ xlabel: e.target.value || undefined })} placeholder={t("fig_chart_category")} className={`${input} w-36`} />
            <input value={figure.ylabel ?? ""} onChange={(e) => set({ ylabel: e.target.value || undefined })} placeholder={t("fig_chart_value_ph")} className={`${input} w-36`} />
          </div>
        </div>
      )}

      {tab === "show" && (
        <div className="space-y-2">
          <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: on ? { values: true } : undefined })} symbol="12" label={t("fig_stats_show_values")} />
          <p className="text-xs text-ink-muted">{t("fig_stats_show_hint")}</p>
        </div>
      )}
    </div>
  );
}
