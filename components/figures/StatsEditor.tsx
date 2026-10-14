"use client";

import { useMemo, useState } from "react";
import { Plus, Table2, X } from "lucide-react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { renderStats, scatterGroups } from "@/lib/figures/stats";
import { lookOf } from "@/lib/figures/look";
import { Switch } from "@/components/ui/Switch";
import { IconTabs, type EditorTab } from "./kit/IconTabs";
import { IconSegment } from "./kit/IconSegment";
import { IconToggle } from "./kit/IconToggle";
import { KindTiles, type KindTile } from "./kit/KindTiles";
import { MoreSection } from "./kit/MoreSection";
import { StyleSheet } from "./kit/StyleSheet";
import { elementKey, statsElements, withStatsLook, type FigEl } from "./kit/elements";
import { AddButton, ElementList, SwatchButton } from "./kit/Buttons";
import { BarShadeIcon, ClassPlotIcon, KindIcon, ShadeIcon, ShapeIcon } from "./kit/icons";
import { mean, median, modes, skewPlacement } from "@/lib/figures/statsMath";
import { formatNumber } from "@/lib/figures/svg";
import type { StatsDist, StatsFigure, StatsParams, StatsPlot, StatsShade, StatsShape, StatsShow } from "@/lib/figures/types";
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

export const STATS_STARTER: StatsFigure = {
  v: 1,
  kind: "stats",
  plot: "box",
  data: [13, 9, 18, 15, 14, 21, 7, 10, 11, 20, 5, 18, 37, 16, 17],
};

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

/** The symbol each "show" toggle carries: the books' own notation, so no word is needed. */
const SHOW_SYMBOL: Partial<Record<keyof StatsShow, string>> = {
  values: "12", percents: "%", degrees: "°", mean: "x̄", median: "Me", mode: "Mo", quartiles: "Q", outliers: "∘",
  polygon: "⟋", relative: "⅟", sigma: "σ", rule: "68", area: "P", critical: "α", trend: "↗",
};

type Kind = "histogram" | "box" | "dot" | "stem" | "pie" | "scatter" | "normal" | "skew" | "more";

/** The tile a figure belongs under. */
function kindOf(fig: StatsFigure): Kind {
  if (fig.plot === "dist") return fig.dist === "skew" ? "skew" : isOther(fig.dist) ? "more" : "normal";
  return fig.plot === "polygon" || fig.plot === "ogive" ? "histogram" : fig.plot;
}

/** The editor's tab, remembered per kind of figure for the next time. */
function useTab(kind: Kind): [EditorTab, (t: EditorTab) => void] {
  const key = `fig-tab-stats-${kind}`;
  const [chosen, setChosen] = useState<Partial<Record<Kind, EditorTab>>>({});
  const stored = useMemo(() => {
    try {
      return typeof window === "undefined" ? null : localStorage.getItem(key);
    } catch {
      return null;
    }
  }, [key]);
  const tab = chosen[kind] ?? (stored === "look" || stored === "show" ? stored : "data");
  return [
    tab,
    (t) => {
      setChosen((c) => ({ ...c, [kind]: t }));
      try {
        localStorage.setItem(key, t);
      } catch {
        /* storage blocked */
      }
    },
  ];
}

export function StatsEditor({ figure, onChange }: { figure: StatsFigure; onChange: (next: StatsFigure) => void }) {
  const { t } = useI18n();
  const rendered = useMemo(() => renderStats(figure), [figure]);
  const set = (patch: Partial<StatsFigure>) => onChange({ ...figure, ...patch });
  // The Mo, Me, x̄ numbers decide which way the shape leans: the shape follows them.
  const setAt = (at: NonNullable<StatsFigure["params"]>["at"]) => {
    const kept = Object.fromEntries(Object.entries(at ?? {}).filter(([, v]) => Number.isFinite(v)));
    const params = { ...figure.params, at: Object.keys(kept).length ? kept : undefined };
    const place = skewPlacement(params);
    if (place?.ok) params.shape = place.dir;
    if (params.shape !== "left" && params.shape !== "right") params.strength = undefined;
    set({ params });
  };
  const show = figure.show ?? {};
  const isDist = figure.plot === "dist";
  const grouped = figure.plot !== "dist" && ["histogram", "polygon", "ogive"].includes(figure.plot);
  const kind = kindOf(figure);
  const [tab, setTab] = useTab(kind);
  /** The element whose look is being chosen: tapped on the drawing or picked from the list. */
  const [styling, setStyling] = useState<string | null>(null);

  const names = {
    group: (n: number) => t("fig_el_group").replace("{n}", String(n)),
    slice: (n: number) => t("fig_el_slice").replace("{n}", String(n)),
    bars: t("fig_el_bars"), line: t("fig_el_line"), dots: t("fig_el_dots"), curve: t("fig_el_curve"), trend: t("fig_el_trend"),
  };
  const elements = statsElements(figure, names);
  const active = elements.find((e) => e.key === styling);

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
    setStyling(null);
    onChange(next);
  };
  const pickKind = (k: Kind) => {
    if (k === kindOf(figure)) return;
    if (k === "normal") switchTo("dist", "normal");
    else if (k === "skew") switchTo("dist", "skew");
    else if (k === "more") switchTo("dist", "binomial");
    else switchTo(k);
  };

  const shade = figure.shade;
  const setShade = (patch: Partial<StatsShade> | null) => set({ shade: patch === null ? undefined : ({ mode: "between", ...shade, ...patch } as StatsShade) });

  // A tap on the drawing styles what was tapped: a dot's group, a bar's series, a slice.
  const onTap = (e: React.MouseEvent) => {
    const hit = (e.target as Element).closest?.("[data-el]")?.getAttribute("data-el");
    if (!hit) return;
    const key = elementKey(hit);
    if (elements.some((el) => el.key === key)) setStyling(key);
  };

  const kinds: KindTile<Kind>[] = [
    { id: "histogram", label: t("fig_k_histogram"), icon: <KindIcon.histogram /> },
    { id: "box", label: t("fig_k_box"), icon: <KindIcon.box /> },
    { id: "dot", label: t("fig_k_dot"), icon: <KindIcon.dot /> },
    { id: "stem", label: t("fig_k_stem"), icon: <KindIcon.stem /> },
    { id: "pie", label: t("fig_k_pie"), icon: <KindIcon.pie /> },
    { id: "scatter", label: t("fig_k_scatter"), icon: <KindIcon.scatter /> },
    { id: "normal", label: t("fig_k_normal"), icon: <KindIcon.normal /> },
    { id: "skew", label: t("fig_k_skew"), icon: <KindIcon.skew /> },
    { id: "more", label: t("fig_k_more"), icon: <KindIcon.more /> },
  ];
  const tabs: EditorTab[] = showFor(figure).length ? ["data", "look", "show"] : ["data", "look"];
  const current = tabs.includes(tab) ? tab : "data";

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      {rendered && (
        <div
          data-figure-editor="stats"
          onClick={onTap}
          className="max-w-[480px] cursor-pointer overflow-hidden rounded-lg border border-line bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
          dangerouslySetInnerHTML={{ __html: rendered.svg }}
        />
      )}
      {active && (
        <StyleSheet
          name={active.name}
          rows={active.rows}
          look={lookOf(active.look, active.index, active.base)}
          onChange={(patch) => onChange(withStatsLook(figure, active.key, patch))}
          onClose={() => setStyling(null)}
        />
      )}

      <KindTiles items={kinds} value={kind} onChange={pickKind} label={t("fig_kind")} />
      {/* Every other distribution: one plain list, discrete first. */}
      {kind === "more" && (
        <select value={figure.dist} onChange={(e) => switchTo("dist", e.target.value as StatsDist)} className="min-h-11 w-full rounded-xl border border-line bg-surface px-3 text-sm text-ink outline-none focus:border-brand-500 md:min-h-9 md:w-auto">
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

      <IconTabs value={current} onChange={setTab} tabs={tabs} />

      {current === "data" && (
        <div className="space-y-3">
          {/* Histogram family: raw numbers or a class table. */}
          {grouped && (
            <div className="space-y-2">
              <IconSegment
                label={t("fig_stats_data")}
                value={figure.freq ? "table" : "numbers"}
                onChange={(v) => (v === "table" ? set({ data: undefined, freq: figure.freq ?? { from: 0, width: 10, counts: [2, 5, 8, 4] } }) : set({ freq: undefined, data: figure.data?.length ? figure.data : STATS_STARTER.data }))}
                options={[
                  { id: "numbers", label: t("fig_stats_as_numbers"), icon: <span className="text-sm font-semibold">1,2,3</span> },
                  { id: "table", label: t("fig_stats_as_table"), icon: <Table2 size={18} aria-hidden /> },
                ]}
              />
              {figure.freq ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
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
                      <span key="a" className="text-sm text-ink-secondary">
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
              {(figure.groups?.length ? figure.groups : [{ data: figure.data ?? [] } as NonNullable<StatsFigure["groups"]>[number]]).map((g, i, all) => (
                <div key={i} className="space-y-1">
                  {all.length > 1 || figure.groups?.length ? (
                    <div className="flex items-center gap-2">
                      <SwatchButton el={elements[i]} onPick={setStyling} />
                      <input value={g.label ?? ""} onChange={(e) => set({ groups: all.map((x, k) => (k === i ? { ...x, label: e.target.value || undefined } : x)), data: undefined })} placeholder={t("fig_stats_group_ph")} className={`${input} w-32`} />
                      {all.length > 1 && (
                        <button type="button" aria-label={t("fig_remove")} onClick={() => set({ groups: all.filter((_, k) => k !== i) })} className="grid h-11 w-9 place-items-center text-ink-muted hover:text-danger md:h-8">
                          <X size={15} />
                        </button>
                      )}
                    </div>
                  ) : null}
                  <NumbersBox key={`box${i}-${all.length}`} data={g.data} onChange={(data) => (figure.groups?.length ? set({ groups: all.map((x, k) => (k === i ? { ...x, data } : x)) }) : set({ data }))} />
                </div>
              ))}
              {(figure.groups?.length ?? 1) < MAX_GROUPS && (
                <AddButton
                  label={t("fig_add_group")}
                  onClick={() => set({ groups: [...(figure.groups?.length ? figure.groups : [{ label: "A", data: figure.data ?? [] }]), { label: String.fromCharCode(65 + (figure.groups?.length || 1)), data: [] }], data: undefined })}
                />
              )}
            </div>
          )}

          {(figure.plot === "dot" || figure.plot === "stem") && <NumbersBox key={figure.plot} data={figure.data} onChange={(data) => set({ data })} />}

          {figure.plot === "pie" && (
            <Rows
              rows={figure.cats ?? []}
              head={[t("fig_stats_name"), t("fig_stats_value")]}
              blank={(): NonNullable<StatsFigure["cats"]>[number] => ({ label: "", value: 1 })}
              onChange={(cats) => set({ cats })}
              cells={(row, setRow, i) => [
                <span key="a" className="flex items-center gap-1.5">
                  <SwatchButton el={elements[i]} onPick={setStyling} />
                  <input value={row.label} onChange={(e) => setRow({ ...row, label: e.target.value })} className={`${input} w-full`} />
                </span>,
                <NumberField key="b" value={row.value} min={0} onChange={(value) => setRow({ ...row, value })} className="w-full" />,
              ]}
            />
          )}

          {figure.plot === "scatter" && <ScatterData figure={figure} set={set} elements={elements} onPick={setStyling} />}

          {isDist && isOther(figure.dist) && <OtherDistFields figure={figure} set={set} t={t} />}

          {/* The normal curve: its centre and spread, what is shaded. */}
          {isDist && !isOther(figure.dist) && figure.dist !== "skew" && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
                μ <NumberField value={figure.params?.mu ?? 0} onChange={(mu) => set({ params: { ...figure.params, mu } })} className="w-20" />
                σ <NumberField value={figure.params?.sigma ?? 1} min={0.0001} onChange={(sigma) => set({ params: { ...figure.params, sigma } })} className="w-20" />
              </div>
              <ShadePicker
                value={shade?.mode}
                onChange={(mode) => {
                  if (mode === "none") return setShade(null);
                  const [c, sd] = figure.axis === "z" ? [0, 1] : [figure.params?.mu ?? 0, figure.params?.sigma ?? 1];
                  setShade({ mode, a: shade?.a ?? c - sd, b: mode === "left" || mode === "right" ? undefined : (shade?.b ?? c + sd) });
                }}
              />
              {shade && (
                <div className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
                  a <NumberField value={shade.a} onChange={(a) => setShade({ a })} className="w-20" />
                  {(shade.mode === "between" || shade.mode === "tails") && (
                    <>
                      b <NumberField value={shade.b} onChange={(b) => setShade({ b })} className="w-20" />
                    </>
                  )}
                </div>
              )}
              <MoreSection>
                <Switch checked={figure.axis === "z"} onChange={(on) => set({ axis: on ? "z" : undefined })} label={t("fig_stats_z_axis")} />
              </MoreSection>
            </div>
          )}

          {isDist && figure.dist === "skew" && (
            <div className="space-y-2">
              <IconSegment
                label={t("fig_stats_skew")}
                value={figure.params?.shape ?? "symmetric"}
                onChange={(shape) => {
                  // Numbers that lean the other way no longer describe this shape.
                  const place = skewPlacement(figure.params);
                  const at = place?.ok && place.dir !== shape ? undefined : figure.params?.at;
                  set({ params: { ...figure.params, shape, at, strength: shape === "left" || shape === "right" ? figure.params?.strength : undefined } });
                }}
                options={(["right", "left", "symmetric", "bimodal", "uniform"] as const).map((shape) => ({ id: shape, label: t(`fig_stats_shape_${shape}` as MessageKey), icon: <ShapeIcon shape={shape} /> }))}
              />
              {/* Numbers under the marks, for "Mo = 40, x̄ = 50: where is the median?" */}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-ink-secondary">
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
              {skewPlacement(figure.params)?.ok === false ? <p className="text-xs text-danger">{t("fig_stats_at_order")}</p> : <p className="text-xs text-ink-muted">{t("fig_stats_at_hint")}</p>}
              {(figure.params?.shape === "left" || figure.params?.shape === "right") && (
                <MoreSection>
                  <IconSegment
                    label={t("fig_stats_strength")}
                    value={figure.params?.strength ?? "medium"}
                    onChange={(strength) => set({ params: { ...figure.params, strength: strength === "medium" ? undefined : strength } })}
                    options={(["weak", "medium", "strong"] as const).map((s) => ({ id: s, label: t(`fig_stats_strength_${s}` as MessageKey), icon: <span className="text-xs font-medium">{t(`fig_stats_strength_${s}` as MessageKey)}</span> }))}
                  />
                </MoreSection>
              )}
            </div>
          )}
        </div>
      )}

      {current === "look" && (
        <div className="space-y-3">
          {grouped && (
            <IconSegment
              label={t("fig_k_histogram")}
              value={figure.plot as "histogram" | "polygon" | "ogive"}
              onChange={(plot) => set({ plot })}
              options={(["histogram", "polygon", "ogive"] as const).map((p) => ({ id: p, label: t(`fig_stats_${p}` as MessageKey), icon: <ClassPlotIcon plot={p} /> }))}
            />
          )}
          <ElementList elements={elements} active={styling} onPick={setStyling} />
          {figure.plot !== "stem" && figure.plot !== "pie" && (
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted">
              {t("fig_axes")}:
              <input value={figure.xlabel ?? ""} onChange={(e) => set({ xlabel: e.target.value || undefined })} placeholder={t("fig_stats_xlabel_ph")} className={`${input} w-36`} />
              {!isDist && figure.plot !== "box" && figure.plot !== "dot" && (
                <input value={figure.ylabel ?? ""} onChange={(e) => set({ ylabel: e.target.value || undefined })} placeholder={t("fig_stats_ylabel_ph")} className={`${input} w-36`} />
              )}
            </div>
          )}
        </div>
      )}

      {/* What the drawing may tell: off for anything the student has to find. */}
      {current === "show" && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {showFor(figure).map((k) => (
              <IconToggle key={k} on={!!show[k]} onChange={(on) => set({ show: { ...show, [k]: on || undefined } })} symbol={SHOW_SYMBOL[k] ?? k} label={t(`fig_stats_show_${k}` as MessageKey)} />
            ))}
          </div>
          {isDist && show.critical && (
            <label className="flex items-center gap-2 text-sm text-ink-secondary">
              α
              <NumberField value={figure.params?.level ?? 0.05} min={0.0001} onChange={(level) => set({ params: { ...figure.params, level } })} className="w-20" />
            </label>
          )}
          <p className="text-xs text-ink-muted">{t("fig_stats_show_hint")}</p>
        </div>
      )}
    </div>
  );
}

/** Where a curve is shaded, as pictures. */
function ShadePicker({ value, onChange }: { value: StatsShade["mode"] | undefined; onChange: (m: "none" | "between" | "left" | "right" | "tails") => void }) {
  const { t } = useI18n();
  return (
    <IconSegment
      label={t("fig_stats_shade")}
      value={value === "points" ? "none" : (value ?? "none")}
      onChange={onChange}
      options={(["none", "left", "between", "right", "tails"] as const).map((m) => ({ id: m, label: t(`fig_stats_shade_${m}` as MessageKey), icon: <ShadeIcon mode={m} /> }))}
    />
  );
}

/** A scatter's points, in one or more groups, each with its own look. */
function ScatterData({ figure, set, elements, onPick }: { figure: StatsFigure; set: (patch: Partial<StatsFigure>) => void; elements: FigEl[]; onPick: (key: string) => void }) {
  const { t } = useI18n();
  const groups = scatterGroups(figure);
  const several = (figure.series?.length ?? 0) > 0;
  const write = (next: typeof groups) => (next.length === 1 && !next[0].label && !several ? set({ xy: next[0].points, look: next[0].look, series: undefined }) : set({ series: next, xy: undefined, look: undefined }));
  return (
    <div className="space-y-3">
      {groups.map((g, gi) => (
        <div key={gi} className="space-y-1.5">
          {(several || groups.length > 1) && (
            <div className="flex items-center gap-2">
              <SwatchButton el={elements[gi]} onPick={onPick} />
              <input value={g.label ?? ""} onChange={(e) => write(groups.map((x, k) => (k === gi ? { ...x, label: e.target.value || undefined } : x)))} placeholder={t("fig_el_group").replace("{n}", String(gi + 1))} className={`${input} w-32`} />
              {groups.length > 1 && (
                <button type="button" aria-label={t("fig_remove")} onClick={() => write(groups.filter((_, k) => k !== gi))} className="grid h-11 w-9 place-items-center text-ink-muted hover:text-danger md:h-8">
                  <X size={15} />
                </button>
              )}
            </div>
          )}
          <Rows
            rows={g.points}
            head={["x", "y"]}
            blank={() => [0, 0] as [number, number]}
            onChange={(points) => write(groups.map((x, k) => (k === gi ? { ...x, points } : x)))}
            cells={(row, setRow) => [
              <NumberField key="a" value={row[0]} onChange={(v) => setRow([v, row[1]])} className="w-full" />,
              <NumberField key="b" value={row[1]} onChange={(v) => setRow([row[0], v])} className="w-full" />,
            ]}
          />
        </div>
      ))}
      {groups.length < MAX_GROUPS && (
        <AddButton label={t("fig_add_group")} onClick={() => set({ series: [...groups, { label: undefined, points: [[1, 1], [2, 2]] }], xy: undefined, look: undefined })} />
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
 * discrete one, a region for a curve), and, folded away, its rarer options.
 */
function OtherDistFields({ figure, set, t }: { figure: StatsFigure; set: (patch: Partial<StatsFigure>) => void; t: (k: MessageKey) => string }) {
  const dist = figure.dist!;
  const disc = isDiscrete(dist);
  const shade = figure.shade;
  const q = distParams(dist, figure.params);
  const [kText, setKText] = useState((shade?.k ?? []).join(", "));
  const setShade = (next: StatsShade | undefined) => set({ shade: next });
  const centre = disc ? Math.round(q.n * q.p) || 1 : dist === "t" ? 0 : 1;
  const overlayOn = (figure.overlay ?? []).some((o) => o.dist === "normal");
  const pick = (mode: "none" | StatsShade["mode"]) => {
    if (mode === "none") return setShade(undefined);
    if (mode === "points") {
      setKText(String(centre));
      return setShade({ mode, k: [centre] });
    }
    setShade({ mode, a: shade?.a ?? centre, b: mode === "left" || mode === "right" ? undefined : (shade?.b ?? centre + (disc ? 2 : 1)) });
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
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
      {disc ? (
        <IconSegment
          label={t("fig_stats_shade")}
          value={shade?.mode ?? "none"}
          onChange={pick}
          options={[
            { id: "none", label: t("fig_stats_shade_none"), icon: <BarShadeIcon mode="none" /> },
            { id: "points", label: "X = k", icon: <BarShadeIcon mode="points" /> },
            { id: "left", label: "X ≤ a", icon: <BarShadeIcon mode="left" /> },
            { id: "between", label: "a ≤ X ≤ b", icon: <BarShadeIcon mode="between" /> },
            { id: "right", label: "X ≥ a", icon: <BarShadeIcon mode="right" /> },
          ]}
        />
      ) : (
        <ShadePicker value={shade?.mode} onChange={pick} />
      )}
      {shade?.mode === "points" ? (
        <label className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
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
          <span className="text-xs text-ink-muted">{t("fig_stats_points_hint")}</span>
        </label>
      ) : (
        shade && (
          <div className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
            a <NumberField value={shade.a} onChange={(a) => setShade({ ...shade, a: disc ? Math.round(a) : a })} className="w-20" />
            {(shade.mode === "between" || shade.mode === "tails") && (
              <>
                b <NumberField value={shade.b} onChange={(b) => setShade({ ...shade, b: disc ? Math.round(b) : b })} className="w-20" />
              </>
            )}
          </div>
        )
      )}
      <MoreSection>
        <Switch checked={!!figure.cumulative} onChange={(on) => set({ cumulative: on || undefined })} label={t("fig_stats_cumulative")} />
        {(dist === "binomial" || dist === "t") && (
          <Switch checked={overlayOn} onChange={(on) => set({ overlay: on ? [{ dist: "normal" }] : undefined })} label={t(dist === "binomial" ? "fig_stats_normal_approx" : "fig_stats_vs_normal")} />
        )}
      </MoreSection>
    </div>
  );
}
