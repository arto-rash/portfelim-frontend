import { freeColors, type Look } from "@/lib/figures/look";
import type { ChartFigure, GraphFigure, StatsFigure } from "@/lib/figures/types";
import { scatterGroups } from "@/lib/figures/stats";
import type { LookRow } from "./LookPicker";

/**
 * The parts of a figure a teacher can style — a scatter group, a pie slice,
 * a chart series, the curve — with what each can change and the defaults
 * its drawing uses (the same as lib/figures/stats.ts and chart.ts), so the
 * picker shows exactly what is on the figure.
 */
export type FigEl = { key: string; name: string; rows: LookRow[]; look?: Look; base: Partial<Look>; index: number };

type Names = { group: (n: number) => string; bars: string; line: string; dots: string; curve: string; trend: string; slice: (n: number) => string };

const LINE_ROWS: LookRow[] = ["color", "marker", "line"];
const BOX_ROWS: LookRow[] = ["color", "pattern"];

/** What a tap on the drawing hit ("point:1:3", "bar:0:2"), as the element it belongs to. */
export function elementKey(dataEl: string): string {
  const [kind, a] = dataEl.split(":");
  if (kind === "point" || kind === "bar") return `series:${a}`;
  return kind === "slice" ? `slice:${a}` : kind === "trend" ? "trend" : `series:${a ?? 0}`;
}

export function statsElements(fig: StatsFigure, n: Names): FigEl[] {
  const main = (name: string, rows: LookRow[], base: Partial<Look>): FigEl[] => [{ key: "series:0", name, rows, look: fig.look, base, index: 0 }];
  switch (fig.plot) {
    case "histogram":
      return main(n.bars, BOX_ROWS, { color: "blue", pattern: "diagonal" });
    case "polygon":
      return main(n.line, LINE_ROWS, { color: "red", marker: "circle", line: "solid" });
    case "ogive":
      return main(n.line, LINE_ROWS, { color: "blue", marker: "circle", line: "solid" });
    case "dot":
      return main(n.dots, ["color", "marker"], { color: "blue", marker: "circle" });
    case "box": {
      const groups = fig.groups?.length ? fig.groups : [{ data: fig.data ?? [], look: undefined as Look | undefined, label: undefined as string | undefined }];
      const colors = freeColors(groups.map((g) => g.look));
      return groups.map((g, i) => ({ key: `series:${i}`, name: g.label || n.group(i + 1), rows: BOX_ROWS, look: g.look, base: { pattern: i ? "diagonal" : "plain", color: colors[i] }, index: i }));
    }
    case "pie":
    {
      const colors = freeColors((fig.cats ?? []).map((c) => ({ color: c.color })));
      return (fig.cats ?? []).map((c, i) => ({ key: `slice:${i}`, name: c.label || n.slice(i + 1), rows: ["color", "pattern"], look: { color: c.color, pattern: c.pattern }, base: { color: colors[i] }, index: i }));
    }
    case "scatter": {
      const groups = scatterGroups(fig);
      const colors = freeColors(groups.map((g) => g.look));
      const els: FigEl[] = groups.map((g, i) => ({ key: `series:${i}`, name: g.label || n.group(i + 1), rows: LINE_ROWS, look: g.look, base: { line: "none", color: colors[i] }, index: i }));
      if (fig.show?.trend) els.push({ key: "trend", name: n.trend, rows: ["color", "line"], look: fig.trendLook, base: { line: "dashed", color: "red" }, index: 1 });
      return els;
    }
    case "dist": {
      const discrete = ["binomial", "poisson", "geometric", "hypergeometric", "negbinomial", "duniform", "bernoulli"].includes(fig.dist ?? "");
      if (discrete) return main(n.bars, ["color"], { color: "blue" });
      const els = main(n.curve, ["color", "line"], { color: "black", line: "solid" });
      (fig.overlay ?? []).slice(0, 2).forEach((o, i) => els.push({ key: `series:${i + 1}`, name: `${n.curve} ${i + 2}`, rows: ["color", "line"], look: o.look, base: { line: (["dashed", "dotted"] as const)[i] }, index: i + 1 }));
      return els;
    }
    default:
      return [];
  }
}

/** The figure with one element's look changed (merged with what it had). */
export function withStatsLook(fig: StatsFigure, key: string, patch: Look): StatsFigure {
  const merge = (old: Look | undefined) => ({ ...old, ...patch });
  const [kind, raw] = key.split(":");
  const i = Number(raw ?? 0);
  if (key === "trend") return { ...fig, trendLook: merge(fig.trendLook) };
  if (kind === "slice") return { ...fig, cats: (fig.cats ?? []).map((c, k) => (k === i ? { ...c, color: patch.color ?? c.color, pattern: patch.pattern ?? c.pattern } : c)) };
  if (fig.plot === "box") {
    const groups = fig.groups?.length ? fig.groups : [{ data: fig.data ?? [] }];
    return { ...fig, data: undefined, groups: groups.map((g, k) => (k === i ? { ...g, look: merge(g.look) } : g)) };
  }
  if (fig.plot === "scatter") {
    // The plain points become the first group, so each group carries its own look.
    const groups = fig.series?.length ? fig.series : [{ points: fig.xy ?? [], look: fig.look }];
    return { ...fig, xy: undefined, look: undefined, series: groups.map((g, k) => (k === i ? { ...g, look: merge(g.look) } : g)) };
  }
  if (fig.plot === "dist" && i > 0) return { ...fig, overlay: (fig.overlay ?? []).map((o, k) => (k === i - 1 ? { ...o, look: merge(o.look) } : o)) };
  return { ...fig, look: merge(fig.look) };
}

export function chartElements(fig: ChartFigure, n: Names): FigEl[] {
  const line = fig.chart === "line";
  const colors = freeColors((fig.series ?? []).map((s) => s.look));
  return (fig.series ?? []).map((s, i) => ({
    key: `series:${i}`,
    name: s.label || n.group(i + 1),
    rows: line ? LINE_ROWS : BOX_ROWS,
    look: s.look,
    base: line ? { color: colors[i] } : { color: colors[i], pattern: i === 0 ? "solid" : (["diagonal", "back", "vertical"] as const)[(i - 1) % 3] },
    index: i,
  }));
}

export function withChartLook(fig: ChartFigure, key: string, patch: Look): ChartFigure {
  const i = Number(key.split(":")[1] ?? 0);
  return { ...fig, series: fig.series.map((s, k) => (k === i ? { ...s, look: { ...s.look, ...patch } } : s)) };
}

/** A graph's curves, broken lines and points; curves keep their own colour and line fields. */
export function graphElements(fig: GraphFigure): FigEl[] {
  const SUB = ["₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];
  const fns = fig.functions ?? [];
  const els: FigEl[] = fns.map((f, i) => ({
    key: `fn:${i}`,
    name: f.label || `y${SUB[i] ?? i + 1} = ${f.expr.replace(/\^2\b/g, "²").replace(/\^3\b/g, "³").replace(/\*/g, "·")}`,
    rows: ["color", "line"],
    look: { color: f.color, line: f.line ?? (f.dashed ? "dashed" : undefined) },
    base: {},
    index: i,
  }));
  (fig.segments ?? []).forEach((sg, i) =>
    els.push({ key: `seg:${i}`, name: sg.label || `⟋ ${i + 1}`, rows: ["color", "line"], look: { color: sg.color, line: sg.line ?? (sg.dashed ? "dashed" : undefined) }, base: {}, index: fns.length + i }),
  );
  (fig.points ?? []).forEach((p, i) =>
    els.push({ key: `pt:${i}`, name: p.label || `(${p.x}; ${p.y})`, rows: ["color", "marker"], look: { color: p.color, marker: p.marker }, base: { color: "black", marker: "circle" }, index: i }),
  );
  return els;
}

/** Graph lines are never "none": a curve always shows. */
const curveLine = (l: Look["line"]) => (l && l !== "none" ? l : undefined);

export function withGraphLook(fig: GraphFigure, key: string, patch: Look): GraphFigure {
  const [kind, raw] = key.split(":");
  const i = Number(raw);
  if (kind === "fn") return { ...fig, functions: (fig.functions ?? []).map((f, k) => (k === i ? { ...f, color: patch.color ?? f.color, line: curveLine(patch.line) ?? f.line, dashed: undefined } : f)) };
  if (kind === "seg") return { ...fig, segments: (fig.segments ?? []).map((g, k) => (k === i ? { ...g, color: patch.color ?? g.color, line: curveLine(patch.line) ?? g.line, dashed: undefined } : g)) };
  return { ...fig, points: (fig.points ?? []).map((p, k) => (k === i ? { ...p, color: patch.color ?? p.color, marker: patch.marker && patch.marker !== "none" ? patch.marker : p.marker } : p)) };
}
