"use client";

import { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { PIE_COLORS, PIE_PATTERNS, piePattern, pieStyle, renderStats } from "@/lib/figures/stats";
import { mean, median, modes, skewPlacement } from "@/lib/figures/statsMath";
import { formatNumber } from "@/lib/figures/svg";
import type { StatsColor, StatsDist, StatsFigure, StatsPattern, StatsParams, StatsPlot, StatsShade, StatsShape, StatsShow } from "@/lib/figures/types";
import { CONTINUOUS, DISCRETE, distParams, isDiscrete } from "@/lib/figures/distMath";
import { controlCompactClasses } from "@/components/ui/Field";
import { NumberField } from "./NumberField";

/**
 * A statistics figure, edited the way a teacher thinks of it: pick what to
 * draw, type the numbers, choose what the drawing may tell. Everything else —
 * quartiles, classes, areas — is worked out by the drawing, so the figure
 * always agrees with its data. Phone first: chips and plain fields, one
 * thing per row.
 */

const MAX_VALUES = 200;
const MAX_GROUPS = 4;
const MAX_ROWS = 12;

const input = controlCompactClasses;
const CHIP = "inline-flex min-h-10 items-center rounded-full border px-3 text-sm sm:min-h-8";
const chip = (on: boolean) => `${CHIP} ${on ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`;

export const STATS_STARTER: StatsFigure = {
  v: 1,
  kind: "stats",
  plot: "box",
  data: [13, 9, 18, 15, 14, 21, 7, 10, 11, 20, 5, 18, 37, 16, 17],
};

const DATA_PLOTS: StatsPlot[] = ["histogram", "box", "dot", "stem", "pie", "scatter"];

/**
 * Numbers as people type them: "13 9 18", "13, 9, 18", one per line, or
 * "4,8; 5,1" with decimal commas. A single comma inside a number is a
 * decimal comma; anything else separates.
 */
export function parseNumbers(text: string): number[] {
  return text
    .split(/[;\s]+|,(?=\s|$)/)
    .flatMap((tok) => ((tok.match(/,/g) ?? []).length > 1 ? tok.split(",") : [tok]))
    .map((tok) => tok.trim().replace(",", ".").replace(/^−/, "-"))
    .filter((tok) => tok !== "")
    .map(Number)
    .filter(Number.isFinite)
    .slice(0, MAX_VALUES);
}

const listText = (data: number[] | undefined) => (data ?? []).map((v) => String(v)).join(", ");

/** The numbers box with its one-line summary, so the teacher sees what students will find. */
function NumbersBox({ data, onChange, label }: { data: number[] | undefined; onChange: (next: number[]) => void; label?: string }) {
  const { t } = useI18n();
  const [text, setText] = useState(listText(data));
  const values = data ?? [];
  const m = modes(values);
  return (
    <div className="space-y-1">
      {label && <div className="text-xs font-medium text-slate-500">{label}</div>}
      <textarea
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          onChange(parseNumbers(e.target.value));
        }}
        rows={2}
        inputMode="decimal"
        placeholder={t("fig_stats_numbers_ph")}
        className={`${input} w-full`}
      />
      {values.length > 0 && (
        <div className="text-xs text-slate-500">
          {t("fig_stats_summary")
            .replace("{n}", String(values.length))
            .replace("{mean}", formatNumber(Math.round(mean(values) * 100) / 100))
            .replace("{median}", formatNumber(median(values)))
            .replace("{mode}", m.length ? m.map(formatNumber).join(", ") : "—")}
        </div>
      )}
    </div>
  );
}

/** Two-column rows (name–value, class–count, x–y), with + and ✕. */
function Rows<T>({
  rows,
  head,
  cells,
  onChange,
  blank,
}: {
  rows: T[];
  head: [string, string];
  cells: (row: T, set: (next: T) => void, index: number) => [React.ReactNode, React.ReactNode];
  onChange: (next: T[]) => void;
  blank: () => T;
}) {
  const { t } = useI18n();
  return (
    <div>
      <div className="grid grid-cols-[1fr_1fr_auto] gap-1.5 text-xs font-medium text-slate-500">
        <span>{head[0]}</span>
        <span>{head[1]}</span>
        <span className="w-6" />
        {rows.map((row, i) => {
          const [a, b] = cells(row, (next) => onChange(rows.map((r, k) => (k === i ? next : r))), i);
          return [
            <span key={`a${i}`}>{a}</span>,
            <span key={`b${i}`}>{b}</span>,
            <button key={`x${i}`} type="button" aria-label={t("fig_remove")} disabled={rows.length < 2} onClick={() => onChange(rows.filter((_, k) => k !== i))} className="grid w-6 place-items-center text-slate-400 hover:text-red-600 disabled:opacity-30">
              <X size={14} />
            </button>,
          ];
        })}
      </div>
      {rows.length < MAX_ROWS && (
        <button type="button" onClick={() => onChange([...rows, blank()])} className="mt-1.5 inline-flex min-h-9 items-center gap-1 text-sm text-slate-600 hover:text-brand-600">
          <Plus size={14} /> {t("fig_stats_add_row")}
        </button>
      )}
    </div>
  );
}

/** Each distribution's numbers, as the books letter them; whole numbers where they must be. */
const PARAM_FIELDS: Partial<Record<StatsDist, { key: keyof StatsParams; label: string; whole?: boolean; min?: number; max?: number }[]>> = {
  binomial: [{ key: "n", label: "n", whole: true, min: 1, max: 60 }, { key: "p", label: "p", min: 0.001, max: 0.999 }],
  poisson: [{ key: "lambda", label: "λ", min: 0.01, max: 30 }],
  geometric: [{ key: "p", label: "p", min: 0.01, max: 0.999 }],
  hypergeometric: [{ key: "N", label: "N", whole: true, min: 2, max: 500 }, { key: "K", label: "K", whole: true, min: 1 }, { key: "n", label: "n", whole: true, min: 1 }],
  negbinomial: [{ key: "r", label: "r", whole: true, min: 1, max: 30 }, { key: "p", label: "p", min: 0.01, max: 0.999 }],
  duniform: [{ key: "a", label: "a", whole: true }, { key: "b", label: "b", whole: true }],
  bernoulli: [{ key: "p", label: "p", min: 0.001, max: 0.999 }],
  t: [{ key: "df", label: "df", whole: true, min: 1, max: 1000 }],
  chi2: [{ key: "df", label: "df", whole: true, min: 1, max: 1000 }],
  f: [{ key: "df", label: "df₁", whole: true, min: 1, max: 1000 }, { key: "df2", label: "df₂", whole: true, min: 1, max: 1000 }],
  uniform: [{ key: "a", label: "a" }, { key: "b", label: "b" }],
  exponential: [{ key: "lambda", label: "λ", min: 0.001 }],
  gamma: [{ key: "alpha", label: "k", min: 0.01 }, { key: "beta", label: "θ", min: 0.01 }],
  beta: [{ key: "alpha", label: "α", min: 0.01 }, { key: "beta", label: "β", min: 0.01 }],
  lognormal: [{ key: "mu", label: "μ" }, { key: "sigma", label: "σ", min: 0.01 }],
};

/** A release-2 distribution: one of the "Other…" list. */
const isOther = (d: StatsDist | undefined) => !!d && d !== "normal" && d !== "skew";

/** Which "show" chips make sense for each kind of drawing. */
function showFor(fig: StatsFigure): (keyof StatsShow)[] {
  if (fig.plot === "dist" && isOther(fig.dist)) return isDiscrete(fig.dist) ? ["values", "area", "mean"] : ["area", "critical", "mean"];
  if (fig.plot === "dist") return fig.dist === "skew" ? ["mode", "median", "mean"] : ["sigma", "rule", "mean", "area", "critical"];
  switch (fig.plot) {
    case "histogram":
      return ["values", "polygon", "relative"];
    case "polygon":
    case "ogive":
      return ["values"];
    case "box":
      return ["quartiles", "outliers"];
    case "pie":
      return ["values", "percents", "degrees"];
    case "scatter":
      return ["trend", "values"];
    default:
      return [];
  }
}

export function StatsEditor({ figure, onChange }: { figure: StatsFigure; onChange: (next: StatsFigure) => void }) {
  const { t } = useI18n();
  const rendered = useMemo(() => renderStats(figure), [figure]);
  const set = (patch: Partial<StatsFigure>) => onChange({ ...figure, ...patch });
  // The Mo, Me, x̄ numbers decide which way the shape leans: the chip follows them.
  const setAt = (at: NonNullable<StatsFigure["params"]>["at"]) => {
    const kept = Object.fromEntries(Object.entries(at ?? {}).filter(([, v]) => Number.isFinite(v)));
    const params = { ...figure.params, at: Object.keys(kept).length ? kept : undefined };
    const place = skewPlacement(params);
    if (place?.ok) params.shape = place.dir;
    if (params.shape !== "left" && params.shape !== "right") params.strength = undefined;
    set({ params });
  };
  const show = figure.show ?? {};
  /** The pie slice whose colour and pattern are being picked. */
  const [styling, setStyling] = useState<number | null>(null);
  const isDist = figure.plot === "dist";
  const grouped = figure.plot !== "dist" && ["histogram", "polygon", "ogive"].includes(figure.plot);

  /** Another kind of drawing, keeping whatever data it can still use. */
  const switchTo = (plot: StatsPlot, dist?: StatsDist) => {
    const raw = figure.data?.length ? figure.data : figure.groups?.[0]?.data ?? STATS_STARTER.data!;
    const next: StatsFigure = { v: 1, kind: "stats", plot, xlabel: figure.xlabel, ylabel: figure.ylabel };
    if (plot === "pie") next.cats = figure.cats?.length ? figure.cats : [{ label: "A", value: 3 }, { label: "B", value: 5 }, { label: "C", value: 2 }];
    else if (plot === "scatter") next.xy = figure.xy?.length ? figure.xy : [[1, 2], [2, 3], [3, 5], [4, 4], [5, 6]];
    else if (plot === "dist")
      Object.assign(
        next,
        dist === "skew" ? { dist, params: { shape: "right" as StatsShape } }
        : isOther(dist) ? { dist, params: defaultParams(dist!) }
        : { dist: "normal", params: { mu: 0, sigma: 1 } },
      );
    else if (plot === "box" && figure.groups?.length) next.groups = figure.groups;
    else if (grouped && figure.freq && ["histogram", "polygon", "ogive"].includes(plot)) next.freq = figure.freq;
    else next.data = raw;
    onChange(next);
  };

  const shade = figure.shade;
  const setShade = (patch: Partial<StatsShade> | null) => set({ shade: patch === null ? undefined : ({ mode: "between", ...shade, ...patch } as StatsShade) });

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      {rendered && (
        <div
          data-figure-editor="stats"
          className="max-w-[480px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: rendered.svg }}
        />
      )}

      {/* What to draw: data in one row, distributions in the next. */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-slate-500">{t("fig_stats_data")}</span>
          {DATA_PLOTS.map((p) => (
            <button key={p} type="button" onClick={() => switchTo(p)} className={chip(figure.plot === p || (p === "histogram" && grouped))}>
              {t(`fig_stats_${p}` as MessageKey)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-slate-500">{t("fig_stats_dists")}</span>
          <button type="button" onClick={() => switchTo("dist", "normal")} className={chip(isDist && (figure.dist === "normal" || !figure.dist))}>
            {t("fig_stats_normal")}
          </button>
          <button type="button" onClick={() => switchTo("dist", "skew")} className={chip(isDist && figure.dist === "skew")}>
            {t("fig_stats_skew")}
          </button>
          <button type="button" onClick={() => !isOther(figure.dist) && switchTo("dist", "binomial")} className={chip(isDist && isOther(figure.dist))}>
            {t("fig_stats_other")}
          </button>
        </div>
        {/* Every other distribution: one plain list, discrete first. */}
        {isDist && isOther(figure.dist) && (
          <select
            value={figure.dist}
            onChange={(e) => switchTo("dist", e.target.value as StatsDist)}
            className="min-h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-brand-500 md:min-h-9 md:w-auto"
          >
            <optgroup label={t("fig_dist_group_discrete")}>
              {DISCRETE.map((d) => (
                <option key={d} value={d}>{t(`fig_dist_${d}` as MessageKey)}</option>
              ))}
            </optgroup>
            <optgroup label={t("fig_dist_group_continuous")}>
              {CONTINUOUS.map((d) => (
                <option key={d} value={d}>{t(`fig_dist_${d}` as MessageKey)}</option>
              ))}
            </optgroup>
          </select>
        )}
      </div>

      {/* Histogram family: bars, polygon or the cumulative curve; raw numbers or a class table. */}
      {grouped && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {(["histogram", "polygon", "ogive"] as const).map((p) => (
              <button key={p} type="button" onClick={() => set({ plot: p })} className={chip(figure.plot === p)}>
                {t(`fig_stats_${p}` as MessageKey)}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" onClick={() => set({ freq: undefined, data: figure.data?.length ? figure.data : STATS_STARTER.data })} className={chip(!figure.freq)}>
              {t("fig_stats_as_numbers")}
            </button>
            <button type="button" onClick={() => set({ data: undefined, freq: figure.freq ?? { from: 0, width: 10, counts: [2, 5, 8, 4] } })} className={chip(!!figure.freq)}>
              {t("fig_stats_as_table")}
            </button>
          </div>
          {figure.freq ? (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                {t("fig_stats_from")}
                <NumberField value={figure.freq.from} onChange={(from) => set({ freq: { ...figure.freq!, from } })} className="w-20" />
                {t("fig_stats_width")}
                <NumberField value={figure.freq.width} min={0.0001} onChange={(width) => set({ freq: { ...figure.freq!, width } })} className="w-20" />
              </div>
              <Rows
                rows={figure.freq.counts}
                head={[t("fig_stats_class"), t("fig_stats_count")]}
                blank={() => 0}
                onChange={(counts) => set({ freq: { ...figure.freq!, counts } })}
                cells={(count, setCount, i) => [
                  <span key="a" className="text-sm text-slate-600">
                    {formatNumber(figure.freq!.from + i * figure.freq!.width)}–{formatNumber(figure.freq!.from + (i + 1) * figure.freq!.width)}
                  </span>,
                  <NumberField key="b" value={count} min={0} onChange={setCount} className="w-20" />,
                ]}
              />
            </div>
          ) : (
            <NumbersBox key="hist" data={figure.data} onChange={(data) => set({ data })} />
          )}
        </div>
      )}

      {/* Box plots: one or several groups to compare. */}
      {figure.plot === "box" && (
        <div className="space-y-2">
          {(figure.groups?.length ? figure.groups : [{ data: figure.data ?? [] }]).map((g, i, all) => (
            <div key={i} className="space-y-1">
              {all.length > 1 || figure.groups?.length ? (
                <div className="flex items-center gap-2">
                  <input value={g.label ?? ""} onChange={(e) => set({ groups: all.map((x, k) => (k === i ? { ...x, label: e.target.value || undefined } : x)), data: undefined })} placeholder={t("fig_stats_group_ph")} className={`${input} w-32`} />
                  {all.length > 1 && (
                    <button type="button" aria-label={t("fig_remove")} onClick={() => set({ groups: all.filter((_, k) => k !== i) })} className="text-slate-400 hover:text-red-600">
                      <X size={14} />
                    </button>
                  )}
                </div>
              ) : null}
              <NumbersBox
                key={`box${i}-${all.length}`}
                data={g.data}
                onChange={(data) => (figure.groups?.length ? set({ groups: all.map((x, k) => (k === i ? { ...x, data } : x)) }) : set({ data }))}
              />
            </div>
          ))}
          {(figure.groups?.length ?? 1) < MAX_GROUPS && (
            <button
              type="button"
              onClick={() => set({ groups: [...(figure.groups?.length ? figure.groups : [{ label: "A", data: figure.data ?? [] }]), { label: String.fromCharCode(65 + (figure.groups?.length || 1)), data: [] }], data: undefined })}
              className="inline-flex min-h-9 items-center gap-1 text-sm text-slate-600 hover:text-brand-600"
            >
              <Plus size={14} /> {t("fig_stats_add_group")}
            </button>
          )}
        </div>
      )}

      {(figure.plot === "dot" || figure.plot === "stem") && <NumbersBox key={figure.plot} data={figure.data} onChange={(data) => set({ data })} />}

      {figure.plot === "pie" && (
        <>
          <Rows
            rows={figure.cats ?? []}
            head={[t("fig_stats_name"), t("fig_stats_value")]}
            blank={(): NonNullable<StatsFigure["cats"]>[number] => ({ label: "", value: 1 })}
            onChange={(cats) => set({ cats })}
            cells={(row, setRow, i) => [
              <span key="a" className="flex items-center gap-1.5">
                {/* The slice's look: tap to pick its colour and pattern below. */}
                <button
                  type="button"
                  aria-label={t("fig_stats_style")}
                  title={t("fig_stats_style")}
                  onClick={() => setStyling(styling === i ? null : i)}
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg border md:h-9 md:w-9 ${styling === i ? "border-brand-500 ring-2 ring-brand-200" : "border-slate-200 bg-white"}`}
                >
                  <Swatch {...pieStyle(row, i)} />
                </button>
                <input value={row.label} onChange={(e) => setRow({ ...row, label: e.target.value })} className={`${input} w-full`} />
              </span>,
              <NumberField key="b" value={row.value} min={0} onChange={(value) => setRow({ ...row, value })} className="w-full" />,
            ]}
          />
          {styling !== null && figure.cats?.[styling] && (
            <SliceStyle
              name={figure.cats[styling].label || String(styling + 1)}
              style={pieStyle(figure.cats[styling], styling)}
              onChange={(style) => set({ cats: figure.cats!.map((c, k) => (k === styling ? { ...c, ...style } : c)) })}
              onClose={() => setStyling(null)}
            />
          )}
        </>
      )}

      {figure.plot === "scatter" && (
        <Rows
          rows={figure.xy ?? []}
          head={["x", "y"]}
          blank={() => [0, 0] as [number, number]}
          onChange={(xy) => set({ xy })}
          cells={(row, setRow) => [
            <NumberField key="a" value={row[0]} onChange={(v) => setRow([v, row[1]])} className="w-full" />,
            <NumberField key="b" value={row[1]} onChange={(v) => setRow([row[0], v])} className="w-full" />,
          ]}
        />
      )}

      {isDist && isOther(figure.dist) && <OtherDistFields figure={figure} set={set} t={t} />}

      {/* The normal curve: its centre and spread, what is shaded. */}
      {isDist && !isOther(figure.dist) && figure.dist !== "skew" && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            μ <NumberField value={figure.params?.mu ?? 0} onChange={(mu) => set({ params: { ...figure.params, mu } })} className="w-20" />
            σ <NumberField value={figure.params?.sigma ?? 1} min={0.0001} onChange={(sigma) => set({ params: { ...figure.params, sigma } })} className="w-20" />
            <button type="button" onClick={() => set({ axis: figure.axis === "z" ? undefined : "z" })} className={chip(figure.axis === "z")}>
              {t("fig_stats_z_axis")}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-slate-500">{t("fig_stats_shade")}</span>
            <button type="button" onClick={() => setShade(null)} className={chip(!shade)}>
              {t("fig_stats_shade_none")}
            </button>
            {(["between", "left", "right", "tails"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => {
                  const { mu, sigma } = { mu: figure.params?.mu ?? 0, sigma: figure.params?.sigma ?? 1 };
                  const [c, s] = figure.axis === "z" ? [0, 1] : [mu, sigma];
                  setShade({ mode, a: shade?.a ?? c - s, b: mode === "left" || mode === "right" ? undefined : (shade?.b ?? c + s) });
                }}
                className={chip(shade?.mode === mode)}
              >
                {t(`fig_stats_shade_${mode}` as MessageKey)}
              </button>
            ))}
          </div>
          {shade && (
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
              a <NumberField value={shade.a} onChange={(a) => setShade({ a })} className="w-20" />
              {(shade.mode === "between" || shade.mode === "tails") && (
                <>
                  b <NumberField value={shade.b} onChange={(b) => setShade({ b })} className="w-20" />
                </>
              )}
            </div>
          )}
        </div>
      )}

      {isDist && figure.dist === "skew" && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {(["right", "left", "symmetric", "bimodal", "uniform"] as const).map((shape) => (
              <button
                key={shape}
                type="button"
                onClick={() => {
                  // Numbers that lean the other way no longer describe this shape.
                  const place = skewPlacement(figure.params);
                  const at = place?.ok && place.dir !== shape ? undefined : figure.params?.at;
                  set({ params: { ...figure.params, shape, at, strength: shape === "left" || shape === "right" ? figure.params?.strength : undefined } });
                }}
                className={chip((figure.params?.shape ?? "symmetric") === shape)}
              >
                {t(`fig_stats_shape_${shape}` as MessageKey)}
              </button>
            ))}
          </div>
          {(figure.params?.shape === "left" || figure.params?.shape === "right") && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-xs font-semibold text-slate-500">{t("fig_stats_strength")}</span>
              {(["weak", "medium", "strong"] as const).map((strength) => (
                <button
                  key={strength}
                  type="button"
                  onClick={() => set({ params: { ...figure.params, strength: strength === "medium" ? undefined : strength } })}
                  className={chip((figure.params?.strength ?? "medium") === strength)}
                >
                  {t(`fig_stats_strength_${strength}` as MessageKey)}
                </button>
              ))}
            </div>
          )}
          {/* Numbers under the marks, for "Mo = 40, x̄ = 50: where is the median?" */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-slate-600">
            {(["mode", "median", "mean"] as const).map((k) => (
              <span key={k} className="flex items-center gap-1">
                {t(`fig_stats_show_${k}` as MessageKey)}
                <NumberField
                  value={figure.params?.at?.[k]}
                  onChange={(v) => setAt({ ...figure.params?.at, [k]: v })}
                  onClear={() => {
                    const { [k]: _gone, ...rest } = figure.params?.at ?? {};
                    void _gone;
                    setAt(rest);
                  }}
                  className="w-20"
                />
              </span>
            ))}
          </div>
          {skewPlacement(figure.params)?.ok === false ? (
            <p className="text-xs text-red-600">{t("fig_stats_at_order")}</p>
          ) : (
            <p className="text-xs text-slate-500">{t("fig_stats_at_hint")}</p>
          )}
        </div>
      )}

      {/* What the drawing may tell: off for anything the student has to find. */}
      {showFor(figure).length > 0 && (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-slate-500">{t("fig_stats_show")}</span>
            {showFor(figure).map((k) => (
              <button key={k} type="button" onClick={() => set({ show: { ...show, [k]: !show[k] || undefined } })} className={chip(!!show[k])}>
                {t(`fig_stats_show_${k}` as MessageKey)}
              </button>
            ))}
          </div>
          {isDist && show.critical && (
            <label className="flex items-center gap-2 text-sm text-slate-600">
              {t("fig_stats_level")}
              <NumberField value={figure.params?.level ?? 0.05} min={0.0001} onChange={(level) => set({ params: { ...figure.params, level } })} className="w-20" />
            </label>
          )}
          <p className="text-xs text-slate-500">{t("fig_stats_show_hint")}</p>
        </div>
      )}

      {figure.plot !== "stem" && figure.plot !== "pie" && (
        <span className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
          {t("fig_axes")}:
          <input value={figure.xlabel ?? ""} onChange={(e) => set({ xlabel: e.target.value || undefined })} placeholder={t("fig_stats_xlabel_ph")} className={`${input} w-36`} />
          {!isDist && figure.plot !== "box" && figure.plot !== "dot" && (
            <input value={figure.ylabel ?? ""} onChange={(e) => set({ ylabel: e.target.value || undefined })} placeholder={t("fig_stats_ylabel_ph")} className={`${input} w-36`} />
          )}
        </span>
      )}
    </div>
  );
}

/** The book's starting numbers for a distribution (lib/figures/distMath's defaults). */
function defaultParams(dist: StatsDist): StatsParams {
  const q = distParams(dist);
  return Object.fromEntries((PARAM_FIELDS[dist] ?? []).map((f) => [f.key, q[f.key as keyof typeof q]]));
}

/**
 * The fields of any other distribution: its numbers, what is shaded (k for a
 * discrete one, a region for a curve), and its overlays.
 */
function OtherDistFields({ figure, set, t }: { figure: StatsFigure; set: (patch: Partial<StatsFigure>) => void; t: (k: MessageKey) => string }) {
  const dist = figure.dist!;
  const disc = isDiscrete(dist);
  const shade = figure.shade;
  const q = distParams(dist, figure.params);
  const [kText, setKText] = useState((shade?.k ?? []).join(", "));
  const setShade = (next: StatsShade | undefined) => set({ shade: next });
  const centre = disc ? Math.round(q.n * q.p) || 1 : dist === "t" ? 0 : 1;
  const modes: { mode: StatsShade["mode"]; label: string }[] = disc
    ? [{ mode: "points", label: "X = k" }, { mode: "left", label: "X ≤ a" }, { mode: "right", label: "X ≥ a" }, { mode: "between", label: "a ≤ X ≤ b" }]
    : (["between", "left", "right", "tails"] as const).map((mode) => ({ mode, label: t(`fig_stats_shade_${mode}` as MessageKey) }));
  const overlayOn = (figure.overlay ?? []).some((o) => o.dist === "normal");
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
        {(PARAM_FIELDS[dist] ?? []).map((f) => (
          <span key={f.key} className="flex items-center gap-1">
            {f.label}
            <NumberField
              value={(figure.params?.[f.key] as number | undefined) ?? (q[f.key as keyof typeof q] as number)}
              min={f.min}
              onChange={(v) => {
                const clamped = Math.min(f.max ?? Infinity, Math.max(f.min ?? -Infinity, f.whole ? Math.round(v) : v));
                set({ params: { ...figure.params, [f.key]: clamped } });
              }}
              className="w-20"
            />
          </span>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs font-semibold text-slate-500">{t("fig_stats_shade")}</span>
        <button type="button" onClick={() => setShade(undefined)} className={chip(!shade)}>
          {t("fig_stats_shade_none")}
        </button>
        {modes.map(({ mode, label }) => (
          <button
            key={mode}
            type="button"
            onClick={() => {
              if (mode === "points") {
                setKText(String(centre));
                setShade({ mode, k: [centre] });
              } else setShade({ mode, a: shade?.a ?? centre, b: mode === "left" || mode === "right" ? undefined : (shade?.b ?? centre + (disc ? 2 : 1)) });
            }}
            className={chip(shade?.mode === mode)}
          >
            {label}
          </button>
        ))}
      </div>
      {shade?.mode === "points" ? (
        <label className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
          k
          <input
            value={kText}
            inputMode="numeric"
            onChange={(e) => {
              setKText(e.target.value);
              const k = e.target.value.split(/[\s,;]+/).map(Number).filter((v) => Number.isInteger(v));
              if (k.length) setShade({ mode: "points", k: [...new Set(k)] });
            }}
            className={`${controlCompactClasses} w-32`}
          />
          <span className="text-xs text-slate-500">{t("fig_stats_points_hint")}</span>
        </label>
      ) : (
        shade && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
            a <NumberField value={shade.a} onChange={(a) => setShade({ ...shade, a: disc ? Math.round(a) : a })} className="w-20" />
            {(shade.mode === "between" || shade.mode === "tails") && (
              <>
                b <NumberField value={shade.b} onChange={(b) => setShade({ ...shade, b: disc ? Math.round(b) : b })} className="w-20" />
              </>
            )}
          </div>
        )
      )}
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => set({ cumulative: figure.cumulative ? undefined : true })} className={chip(!!figure.cumulative)}>
          {t("fig_stats_cumulative")}
        </button>
        {(dist === "binomial" || dist === "t") && (
          <button type="button" onClick={() => set({ overlay: overlayOn ? undefined : [{ dist: "normal" }] })} className={chip(overlayOn)}>
            {t(dist === "binomial" ? "fig_stats_normal_approx" : "fig_stats_vs_normal")}
          </button>
        )}
      </div>
    </div>
  );
}

/** A slice's look in a small square, as the chart draws it. */
function Swatch({ color, pattern }: { color: StatsColor; pattern: StatsPattern }) {
  const id = `sw-${color}-${pattern}`;
  return (
    <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden dangerouslySetInnerHTML={{ __html: `<defs>${piePattern(id, color, pattern)}</defs><rect x="1" y="1" width="20" height="20" rx="3" fill="url(#${id})" stroke="#1f2937" stroke-width="1"/>` }} />
  );
}

/** Colour and pattern for one slice: two rows of big squares, one tap each. */
function SliceStyle({
  name,
  style,
  onChange,
  onClose,
}: {
  name: string;
  style: { color: StatsColor; pattern: StatsPattern };
  onChange: (next: { color?: StatsColor; pattern?: StatsPattern }) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const pick = (on: boolean) => `grid h-11 w-11 place-items-center rounded-lg border md:h-9 md:w-9 ${on ? "border-brand-500 ring-2 ring-brand-200" : "border-slate-200 bg-white"}`;
  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-2.5">
      <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
        <span>{name}</span>
        <button type="button" onClick={onClose} aria-label={t("close")} className="grid h-9 w-9 place-items-center text-slate-400 hover:text-slate-700">
          <X size={16} />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="w-14 text-xs text-slate-500">{t("fig_stats_color")}</span>
        {(Object.keys(PIE_COLORS) as StatsColor[]).map((color) => (
          <button key={color} type="button" aria-label={color} onClick={() => onChange({ color })} className={pick(style.color === color)}>
            <Swatch color={color} pattern="plain" />
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="w-14 text-xs text-slate-500">{t("fig_stats_pattern")}</span>
        {PIE_PATTERNS.map((pattern) => (
          <button key={pattern} type="button" aria-label={pattern} onClick={() => onChange({ pattern })} className={pick(style.pattern === pattern)}>
            <Swatch color={style.color} pattern={pattern} />
          </button>
        ))}
      </div>
    </div>
  );
}
