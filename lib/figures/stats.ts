import type { Rendered, StatsColor, StatsDist, StatsFigure, StatsParams, StatsPattern } from "./types";
import { LOOK_COLORS, PATTERNS, figureUid, freeColors, legendKey, lookOf, markerSvg, patternSvg, type Look } from "./look";
import {
  barRange,
  cdf,
  critical,
  criticalSide,
  curveRange,
  distParams,
  isContinuous,
  isDiscrete as isDiscreteDist,
  moments,
  pdf,
  pmf,
  shadedProb,
  type ContinuousDist,
  type DiscreteDist,
} from "./distMath";
import {
  classesFor,
  isDiscrete,
  normalCdf,
  cumulative,
  fiveNumbers,
  mean,
  median,
  modes,
  normalParams,
  normalPdf,
  outliers,
  regression,
  RULE_BANDS,
  shapeCentres,
  shapePdf,
  shapeRange,
  skewPlacement,
  sorted,
  stemLeaf,
} from "./statsMath";
import { CURVES, FONT, GRID, INK, LabelPlacer, MUTED, esc, formatNumber, label, niceStep, prettyLabel, r2, svgDocument, textWidth } from "./svg";

/**
 * Statistics figures: data shown as the books show it (histogram, frequency
 * polygon, cumulative curve, box plot, dot plot, stem-and-leaf, pie, scatter)
 * and distributions (the normal curve with its shaded areas, skewed shapes).
 *
 * Every number drawn is computed here from the figure's own data
 * (lib/figures/statsMath), and only the ones its `show` asks for are written:
 * the question decides what the student has to find. Marks are told apart
 * by more than colour, so a black-and-white printout reads the same.
 */

export const STATS_SIZE = { width: 480, height: 340 };

const BAR = CURVES[0];
const SHADE = "#bfdbfe";
const HATCH = `<pattern id="st-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="${SHADE}"/><path d="M0 0V6" stroke="${BAR}" stroke-width="1.6"/></pattern>`;

/** Percent as people write it: "68,27%" → "68.27%" trimmed of noise. */
const pct = (p: number) => `${formatNumber(Math.round(p * 10000) / 100)}%`;

type Box = { left: number; right: number; top: number; bottom: number };

/**
 * Ticks at a nice step that cover [lo, hi] (the first at or below lo, the
 * last at or above hi). Counts never get half steps.
 */
function ticksFor(lo: number, hi: number, target = 6, whole = false): number[] {
  const step = Math.max(whole ? 1 : 0, niceStep(hi - lo || 1, target));
  const out: number[] = [];
  const last = Math.ceil(hi / step - 1e-9) * step;
  for (let v = Math.floor(lo / step + 1e-9) * step; v <= last + step * 1e-6; v += step) out.push(Math.round(v / step) * step);
  return out;
}

/** Ticks plus the values that must be named, without a tick crowding one of them. */
function withNamed(ticks: number[], named: number[], toPx: number, size = 11): number[] {
  const near = (a: number, b: number) => Math.abs(a - b) * toPx < Math.max(textWidth(formatNumber(a), size), textWidth(formatNumber(b), size)) + 6;
  return [...new Set([...ticks.filter((t) => !named.some((n) => n !== t && near(t, n))), ...named])].sort((a, b) => a - b);
}

/** A value axis on the left with grid lines; returns the scale. */
function valueAxis(parts: string[], b: Box, lo: number, hi: number, whole = false, fmt = formatNumber, given?: number[]) {
  // Ticks worked out once: recomputing them over an already rounded range
  // could start below it, under the x axis.
  const ticks = given ?? ticksFor(lo, hi, 6, whole);
  const top = Math.max(hi, ticks[ticks.length - 1] ?? hi);
  const y = (v: number) => b.bottom - ((v - lo) / (top - lo || 1)) * (b.bottom - b.top);
  parts.push(`<path d="${ticks.map((t) => `M${b.left} ${r2(y(t))}H${b.right}`).join("")}" stroke="${GRID}" stroke-width="1"/>`);
  for (const t of ticks) parts.push(label(b.left - 6, y(t) + 4, fmt(t), { anchor: "end", size: 11, fill: MUTED }));
  parts.push(`<path d="M${b.left} ${b.top - 6}V${b.bottom}" stroke="${INK}" stroke-width="1.3"/>`);
  return y;
}

/** A number line along the bottom with ticks; returns the scale. */
function numberAxis(parts: string[], b: Box, lo: number, hi: number, ticks = ticksFor(lo, hi), fmt = formatNumber) {
  const x = (v: number) => b.left + ((v - lo) / (hi - lo || 1)) * (b.right - b.left);
  parts.push(`<path d="M${b.left - 4} ${b.bottom}H${b.right + 4}" stroke="${INK}" stroke-width="1.3"/>`);
  // Tick numbers thin out when they would touch.
  const widest = Math.max(...ticks.map((t) => textWidth(fmt(t), 11)));
  const room = (b.right - b.left) / Math.max(1, ticks.length - 1);
  const every = Math.max(1, Math.ceil((widest + 6) / room));
  ticks.forEach((t, i) => {
    parts.push(`<path d="M${r2(x(t))} ${b.bottom}v5" stroke="${INK}" stroke-width="1.2"/>`);
    if (i % every === 0) parts.push(label(x(t), b.bottom + 18, fmt(t), { anchor: "middle", size: 11 }));
  });
  return x;
}

function axisNames(parts: string[], fig: StatsFigure, b: Box, width: number, height: number) {
  if (fig.xlabel) parts.push(label((b.left + b.right) / 2, height - 6, prettyLabel(fig.xlabel), { anchor: "middle", size: 12 }));
  // A curve has no y axis to name.
  if (fig.ylabel && fig.plot !== "dist") parts.push(label(Math.max(4, b.left - 30), b.top - 14, prettyLabel(fig.ylabel), { size: 12 }));
  void width;
}

// ---- grouped data: histogram, frequency polygon, cumulative curve ----

function renderClasses(fig: StatsFigure, width: number, height: number): string | null {
  const c = classesFor(fig);
  if (!c || !c.counts.length) return null;
  const total = c.counts.reduce((s, v) => s + v, 0) || 1;
  const relative = !!fig.show?.relative;
  const ogive = fig.plot === "ogive";
  const heights = ogive ? cumulative(c.counts) : c.counts.map((v) => (relative ? v / total : v));
  const edges = c.counts.map((_, i) => c.from + i * c.width).concat(c.from + c.counts.length * c.width);
  // A polygon starts and ends on the axis half a class outside the data.
  const polygon = fig.plot === "polygon";
  // Room for a polygon to reach the axis at the empty classes' midpoints.
  const wide = polygon || (fig.plot === "histogram" && !!fig.show?.polygon);
  const lo = wide ? c.from - c.width : c.from;
  const hi = wide ? edges[edges.length - 1] + c.width : edges[edges.length - 1];
  const top = Math.max(...heights, ogive && relative ? 1 : 0);

  const parts: string[] = [];
  const whole = !relative;
  const left = 18 + Math.max(...ticksFor(0, top, 6, whole).map((t) => textWidth(formatNumber(t), 11)));
  const b: Box = { left, right: width - 18, top: fig.ylabel ? 34 : 18, bottom: height - (fig.xlabel ? 44 : 30) };
  const y = valueAxis(parts, b, 0, top, whole);
  // Counted value by value: the values themselves under the bars, not class edges.
  const discrete = !fig.freq && isDiscrete(fig.data);
  const x = numberAxis(parts, b, lo, hi, discrete ? c.counts.map((_, i) => c.from + 0.5 + i) : wide ? [lo, ...edges, hi] : edges);

  if (fig.plot === "histogram") {
    // The bars' look: hatched blue unless chosen.
    const lk = lookOf(fig.look, 0, { color: "blue", pattern: "diagonal" });
    parts.push(`<defs>${patternSvg(`${figureUid(fig)}bars`, lk.color, lk.pattern)}</defs>`);
    c.counts.forEach((_, i) => {
      const [x0, x1] = [x(edges[i]), x(edges[i + 1])];
      parts.push(`<rect x="${r2(x0)}" y="${r2(y(heights[i]))}" width="${r2(x1 - x0)}" height="${r2(b.bottom - y(heights[i]))}" fill="url(#${figureUid(fig)}bars)" stroke="${lk.pattern === "solid" ? "#ffffff" : lk.ink}" stroke-width="1.2" data-el="series:0"/>`);
      if (fig.show?.values && heights[i] > 0) parts.push(label((x0 + x1) / 2 + (fig.show?.polygon ? 10 : 0), y(heights[i]) - 6, formatNumber(Math.round(heights[i] * 1000) / 1000), { anchor: "middle", size: 11 }));
    });
  }
  if (polygon || (fig.plot === "histogram" && fig.show?.polygon)) {
    const visible: [number, number][] = [[c.from - c.width / 2, 0], ...c.counts.map((_, i) => [edges[i] + c.width / 2, heights[i]] as [number, number]), [edges[edges.length - 1] + c.width / 2, 0]];
    // A polygon drawn alone is the figure's own line; over a histogram it is red.
    const lk = lookOf(polygon ? fig.look : undefined, 0, { color: "red", marker: "circle", line: "solid" });
    const el = polygon ? ` data-el="series:0"` : "";
    parts.push(`<path d="${visible.map(([px, py], i) => `${i ? "L" : "M"}${r2(x(px))} ${r2(y(py))}`).join("")}" fill="none" stroke="${lk.ink}" stroke-width="2.2" stroke-linejoin="round"${lk.dash ? ` stroke-dasharray="${lk.dash}"` : ""}${el}/>`);
    for (const [px, py] of visible.slice(1, -1)) parts.push(markerSvg(lk.marker, x(px), y(py), 3.6, lk.ink, el.trim()));
    if (polygon && fig.show?.values) c.counts.forEach((_, i) => parts.push(label(x(edges[i] + c.width / 2), y(heights[i]) - 8, formatNumber(Math.round(heights[i] * 1000) / 1000), { anchor: "middle", size: 11 })));
  }
  if (ogive) {
    const pts: [number, number][] = [[edges[0], 0], ...heights.map((h, i) => [edges[i + 1], h] as [number, number])];
    const lk = lookOf(fig.look, 0, { color: "blue", marker: "circle", line: "solid" });
    parts.push(`<path d="${pts.map(([px, py], i) => `${i ? "L" : "M"}${r2(x(px))} ${r2(y(py))}`).join("")}" fill="none" stroke="${lk.ink}" stroke-width="2.2" stroke-linejoin="round"${lk.dash ? ` stroke-dasharray="${lk.dash}"` : ""} data-el="series:0"/>`);
    for (const [px, py] of pts) parts.push(markerSvg(lk.marker, x(px), y(py), 3.4, lk.ink, `data-el="series:0"`));
    if (fig.show?.values) heights.forEach((h, i) => parts.push(label(x(edges[i + 1]) - 4, y(h) - 7, formatNumber(h), { anchor: "end", size: 11 })));
  }
  axisNames(parts, fig, b, width, height);
  return parts.join("");
}

// ---- box plot ----

function renderBox(fig: StatsFigure, width: number, height: number): string | null {
  const groups = (fig.groups?.length ? fig.groups : fig.data?.length ? [{ data: fig.data }] : []).filter((g) => g.data?.length);
  if (!groups.length) return null;
  const all = groups.flatMap((g) => g.data);
  const s = sorted(all);
  const ticks = ticksFor(s[0], s[s.length - 1] === s[0] ? s[0] + 1 : s[s.length - 1], 8);
  const [lo, hi] = [ticks[0], ticks[ticks.length - 1]];
  const named = groups.some((g) => g.label);
  const left = 18 + (named ? Math.min(110, Math.max(...groups.map((g) => textWidth(prettyLabel(g.label ?? ""), 12))) + 10) : 0);
  const b: Box = { left, right: width - 22, top: 22, bottom: height - (fig.xlabel ? 44 : 30) };
  const parts: string[] = [];
  const x = numberAxis(parts, b, lo, hi, ticks);
  parts.push(`<path d="${ticks.map((t) => `M${r2(x(t))} ${b.top}V${b.bottom}`).join("")}" stroke="${GRID}" stroke-width="1"/>`);
  const placer = new LabelPlacer({ x0: 2, y0: 2, x1: width - 2, y1: height - 2 });
  const row = (b.bottom - b.top) / groups.length;
  const boxColors = freeColors(groups.map((g) => (g as { look?: Look }).look));

  groups.forEach((g, i) => {
    const f = fiveNumbers(g.data)!;
    const o = fig.show?.outliers ? outliers(g.data)! : null;
    const [wl, wh] = o ? [o.low, o.high] : [f.min, f.max];
    const cy = b.top + row * (i + 0.5);
    const h = Math.min(46, row * 0.5);
    // Light blue for the first, hatched for the rest, unless chosen.
    const lk = lookOf(g.look, i, { pattern: i ? "diagonal" : "plain", color: boxColors[i] });
    const color = lk.ink;
    parts.push(`<defs>${patternSvg(`${figureUid(fig)}box${i}`, lk.color, lk.pattern)}</defs>`);
    parts.push(
      `<path d="M${r2(x(wl))} ${r2(cy)}H${r2(x(f.q1))}M${r2(x(f.q3))} ${r2(cy)}H${r2(x(wh))}M${r2(x(wl))} ${r2(cy - h / 4)}v${r2(h / 2)}M${r2(x(wh))} ${r2(cy - h / 4)}v${r2(h / 2)}" stroke="${INK}" stroke-width="1.6" fill="none"/>`,
      `<rect x="${r2(x(f.q1))}" y="${r2(cy - h / 2)}" width="${r2(Math.max(1, x(f.q3) - x(f.q1)))}" height="${r2(h)}" fill="url(#${figureUid(fig)}box${i})" stroke="${color}" stroke-width="1.6" data-el="series:${i}"/>`,
      `<path d="M${r2(x(f.q2))} ${r2(cy - h / 2)}v${r2(h)}" stroke="${INK}" stroke-width="2.4"/>`,
    );
    for (const v of o?.out ?? []) parts.push(`<circle cx="${r2(x(v))}" cy="${r2(cy)}" r="3.4" fill="#fff" stroke="${INK}" stroke-width="1.4"/>`);
    if (g.label) parts.push(label(b.left - 10, cy + 4, prettyLabel(g.label), { anchor: "end", size: 12 }));
    if (fig.show?.quartiles) {
      for (const v of [wl, f.q1, f.q2, f.q3, wh]) {
        parts.push(placer.place(x(v), cy - h / 2 - 6, formatNumber(v), { size: 11, spots: [{ dx: 0, dy: 0, anchor: "middle" }, { dx: 0, dy: h + 18, anchor: "middle" }, { dx: 0, dy: -13, anchor: "middle" }] }));
      }
    }
  });
  axisNames(parts, fig, b, width, height);
  return parts.join("");
}

// ---- dot plot ----

function renderDot(fig: StatsFigure, width: number, height: number): string | null {
  const parts: string[] = [];
  const dl = lookOf(fig.look, 0, { color: "blue", marker: "circle" });
  const b: Box = { left: 24, right: width - 24, top: 18, bottom: height - (fig.xlabel ? 44 : 30) };
  if (fig.cats?.length) {
    // Categories: one stack per name, as many dots as its value.
    const cats = fig.cats.slice(0, 12);
    const most = Math.max(1, ...cats.map((c) => Math.round(c.value)));
    const slot = (b.right - b.left) / cats.length;
    const r = Math.min(7, slot / 3, (b.bottom - b.top) / (most * 2.4));
    parts.push(`<path d="M${b.left} ${b.bottom}H${b.right}" stroke="${INK}" stroke-width="1.3"/>`);
    cats.forEach((c, i) => {
      const cx = b.left + slot * (i + 0.5);
      for (let k = 0; k < Math.round(c.value); k++) parts.push(markerSvg(dl.marker, cx, b.bottom - r * 1.3 - k * r * 2.3, r, dl.ink, `data-el="series:0"`));
      parts.push(label(cx, b.bottom + 18, prettyLabel(c.label), { anchor: "middle", size: 11 }));
    });
  } else {
    const s = sorted(fig.data ?? []);
    if (!s.length) return null;
    const ticks = ticksFor(s[0], s[s.length - 1] === s[0] ? s[0] + 1 : s[s.length - 1], 8, s.every(Number.isInteger));
    const x = numberAxis(parts, b, ticks[0], ticks[ticks.length - 1], ticks);
    const counts = new Map<number, number>();
    for (const v of s) counts.set(v, (counts.get(v) ?? 0) + 1);
    const most = Math.max(...counts.values());
    const r = Math.min(7, (b.bottom - b.top) / (most * 2.4), (b.right - b.left) / (counts.size * 3));
    for (const [v, n] of counts) for (let k = 0; k < n; k++) parts.push(markerSvg(dl.marker, x(v), b.bottom - r * 1.3 - k * r * 2.3, r, dl.ink, `data-el="series:0"`));
  }
  axisNames(parts, fig, b, width, height);
  return parts.join("");
}

// ---- stem-and-leaf ----

function renderStem(fig: StatsFigure): { body: string; height: number } | null {
  const sl = stemLeaf(fig.data ?? []);
  if (!sl) return null;
  const line = 24;
  const stemW = Math.max(...sl.rows.map((r) => textWidth(String(r.stem), 15))) + 18;
  const x0 = 40;
  const parts: string[] = [];
  sl.rows.forEach((r, i) => {
    const y = 34 + i * line;
    parts.push(label(x0 + stemW - 12, y, String(r.stem), { anchor: "end", size: 15 }));
    parts.push(`<text x="${x0 + stemW + 12}" y="${y}" font-family="${FONT}" font-size="15" fill="${INK}" letter-spacing="2">${esc(r.leaves.join(" "))}</text>`);
  });
  const bottom = 34 + (sl.rows.length - 1) * line + 8;
  parts.push(`<path d="M${x0 + stemW} 14V${bottom}" stroke="${INK}" stroke-width="1.6"/>`);
  // The key, as the book writes it: "4 | 7 = 47".
  const ex = sl.rows.find((r) => r.leaves.length) ?? sl.rows[0];
  const leaf = ex.leaves[0] ?? 0;
  const value = sl.unit === 1 ? ex.stem * 10 + leaf : (ex.stem * 10 + leaf) / 10;
  parts.push(label(x0, bottom + 26, `${ex.stem} | ${leaf} = ${formatNumber(value)}`, { size: 12, fill: MUTED }));
  return { body: parts.join(""), height: bottom + 40 };
}

// ---- pie ----

/** Pie slices pick from the shared looks (lib/figures/look.ts). */
export const PIE_COLORS = LOOK_COLORS;
export const PIE_PATTERNS = PATTERNS;

/** A slice's own colour and pattern, or the i-th default. */
export function pieStyle(c: { color?: StatsColor; pattern?: StatsPattern }, i: number): { color: StatsColor; pattern: StatsPattern } {
  const l = lookOf({ color: c.color, pattern: c.pattern }, i);
  return { color: l.color, pattern: l.pattern };
}

export const piePattern = patternSvg;

function renderPie(fig: StatsFigure, width: number, height: number): string | null {
  const cats = (fig.cats ?? []).filter((c) => c.value > 0).slice(0, 12);
  const total = cats.reduce((s, c) => s + c.value, 0);
  if (!total) return null;
  const parts: string[] = [];
  const named = cats.some((c) => c.label);
  const cx = named ? width * 0.36 : width / 2;
  const cy = height / 2;
  const R = Math.min(cy - 24, cx - 20);
  const shown = (fig.cats ?? []).filter((c) => c.value > 0).slice(0, 12);
  const sliceColors = freeColors(shown.map((c) => ({ color: c.color })));
  const styles = shown.map((c, i) => pieStyle({ ...c, color: sliceColors[i] }, i));
  parts.push(`<defs>${styles.map((st, i) => piePattern(`${figureUid(fig)}p${i}`, st.color, st.pattern)).join("")}</defs>`);
  let a = -Math.PI / 2;
  const at = (ang: number, r = R) => [cx + r * Math.cos(ang), cy + r * Math.sin(ang)] as const;
  cats.forEach((c, i) => {
    const sweep = (c.value / total) * Math.PI * 2;
    const [x0, y0] = at(a);
    const [x1, y1] = at(a + sweep);
    parts.push(
      cats.length === 1
        ? `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(R)}" fill="url(#${figureUid(fig)}p${i})" stroke="${INK}" stroke-width="1.4" data-el="slice:${i}"/>`
        : `<path d="M${r2(cx)} ${r2(cy)}L${r2(x0)} ${r2(y0)}A${r2(R)} ${r2(R)} 0 ${sweep > Math.PI ? 1 : 0} 1 ${r2(x1)} ${r2(y1)}Z" fill="url(#${figureUid(fig)}p${i})" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round" data-el="slice:${i}"/>`,
    );
    const share = c.value / total;
    // The slice's own number, its share, its angle — each only when asked for.
    const text = [
      fig.show?.values ? formatNumber(c.value) : "",
      fig.show?.percents ? pct(share) : "",
      fig.show?.degrees ? `${formatNumber(Math.round(share * 3600) / 10)}°` : "",
    ].filter(Boolean).join(" · ");
    if (text) {
      const [tx, ty] = at(a + sweep / 2, R * 0.62);
      parts.push(label(tx, ty + 4, text, { anchor: "middle", size: 12 }));
    }
    a += sweep;
  });
  // Names in a key beside the circle: a swatch for each, in the same order.
  if (named) {
    const x = cx + R + 28;
    cats.forEach((c, i) => {
      const y = cy - (cats.length * 22) / 2 + i * 22 + 12;
      parts.push(`<rect x="${r2(x)}" y="${r2(y - 11)}" width="16" height="14" fill="url(#${figureUid(fig)}p${i})" stroke="${INK}" stroke-width="1"/>`, label(x + 24, y + 1, prettyLabel(c.label), { size: 12 }));
    });
  }
  return parts.join("");
}

// ---- scatter ----

/** A scatter's groups: its "series", or its plain points as one group. */
export function scatterGroups(fig: StatsFigure): { label?: string; points: [number, number][]; look?: Look }[] {
  const ok = (p: [number, number]) => Number.isFinite(p[0]) && Number.isFinite(p[1]);
  const groups = fig.series?.length ? fig.series : [{ points: fig.xy ?? [], look: fig.look }];
  return groups.slice(0, 4).map((g) => ({ ...g, points: (g.points ?? []).filter(ok) }));
}

function renderScatter(fig: StatsFigure, width: number, height: number): string | null {
  const groups = scatterGroups(fig);
  const pts = groups.flatMap((g) => g.points);
  if (!pts.length) return null;
  const legend = groups.length > 1 || groups.some((g) => g.label);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const xt = ticksFor(Math.min(...xs), Math.max(...xs) === Math.min(...xs) ? Math.min(...xs) + 1 : Math.max(...xs));
  const [ylo, yhi] = [Math.min(...ys), Math.max(...ys) === Math.min(...ys) ? Math.min(...ys) + 1 : Math.max(...ys)];
  const yt = ticksFor(ylo - (yhi - ylo) * 0.04, yhi + (yhi - ylo) * 0.04);
  const parts: string[] = [];
  const left = 18 + Math.max(...yt.map((t) => textWidth(formatNumber(t), 11)));
  const b: Box = { left, right: width - 18, top: (fig.ylabel ? 34 : 18) + (legend ? 20 : 0), bottom: height - (fig.xlabel ? 44 : 30) };
  const y = valueAxis(parts, b, yt[0], yt[yt.length - 1], false, formatNumber, yt);
  // Half a step of air on each side, so no point sits on the frame.
  const half = (xt[1] - xt[0]) / 2 || 0.5;
  const [x0, x1] = [Math.min(xt[0], ...xs) - (xt[0] >= Math.min(...xs) ? half : 0), Math.max(xt[xt.length - 1], ...xs) + (xt[xt.length - 1] <= Math.max(...xs) ? half : 0)];
  const x = numberAxis(parts, b, x0, x1, xt);
  // Dots have no line unless one is chosen: then they are joined in x order, a line graph.
  const colors = freeColors(groups.map((g) => g.look));
  const looks = groups.map((g, i) => lookOf(g.look, i, { line: "none", color: colors[i] }));
  groups.forEach((g, gi) => {
    const lk = looks[gi];
    const out: string[] = [];
    if (lk.line !== "none" && g.points.length > 1) {
      const sortedPts = [...g.points].sort((p, q) => p[0] - q[0]);
      out.push(`<path d="${sortedPts.map(([px, py], i) => `${i ? "L" : "M"}${r2(x(px))} ${r2(y(py))}`).join("")}" fill="none" stroke="${lk.ink}" stroke-width="2"${lk.dash ? ` stroke-dasharray="${lk.dash}"` : ""} stroke-linejoin="round"/>`);
    }
    g.points.forEach(([px, py], i) => {
      out.push(markerSvg(lk.marker === "none" && lk.line === "none" ? "circle" : lk.marker, x(px), y(py), 3.8, lk.ink, `data-el="point:${gi}:${i}"`));
      // A finger-sized target around each dot.
      out.push(`<circle cx="${r2(x(px))}" cy="${r2(y(py))}" r="11" fill="transparent" data-el="point:${gi}:${i}"/>`);
    });
    parts.push(`<g data-el="series:${gi}">${out.join("")}</g>`);
  });
  const reg = regression(pts);
  if (fig.show?.trend && reg) {
    const tl = lookOf(fig.trendLook, 1, { line: "dashed", color: "red" });
    const [ya, yb] = [reg.a + reg.b * x0, reg.a + reg.b * x1];
    parts.push(`<path d="M${r2(x(x0))} ${r2(y(ya))}L${r2(x(x1))} ${r2(y(yb))}" stroke="${tl.ink}" stroke-width="2"${tl.dash ? ` stroke-dasharray="${tl.dash}"` : ""} data-el="trend"/>`);
    if (fig.show?.values) parts.push(label(b.left + 12, b.top + 24, `r = ${reg.r.toFixed(2).replace("-", "−")}`, { anchor: "end", size: 12 }));
  }
  if (legend) {
    let lx = b.left;
    groups.forEach((g, gi) => {
      const name = prettyLabel(g.label || String(gi + 1));
      parts.push(legendKey(lx, (fig.ylabel ? 34 : 18) - 2, { ...looks[gi], marker: looks[gi].marker === "none" && looks[gi].line === "none" ? "circle" : looks[gi].marker }, "line"), label(lx + 26, (fig.ylabel ? 34 : 18) + 2, name, { size: 12 }));
      lx += 26 + textWidth(name, 12) + 16;
    });
  }
  axisNames(parts, fig, b, width, height);
  return parts.join("");
}

// ---- distributions ----

function renderNormal(fig: StatsFigure, width: number, height: number): string | null {
  const { mu, sigma } = normalParams(fig.params);
  const z = fig.axis === "z";
  const [lo, hi] = z ? [-4, 4] : [mu - 4 * sigma, mu + 4 * sigma];
  const pdf = (v: number) => (z ? normalPdf(v) : normalPdf(v, mu, sigma));
  const nl = lookOf(fig.look, 0, { color: "black", line: "solid" });
  const peak = pdf(z ? 0 : mu);
  const parts: string[] = [];
  const b: Box = { left: 22, right: width - 22, top: 26, bottom: height - (fig.xlabel ? 46 : 32) };
  const show = fig.show ?? {};
  const k = [-3, -2, -1, 0, 1, 2, 3];
  const marks = k.map((i) => (z ? i : mu + i * sigma));
  const shade = fig.shade;
  // The shade's own edges are always named: they are what the question gives.
  const edges = shade && shade.mode !== "points" ? [shade.a, shade.b].filter((v): v is number => Number.isFinite(v)) : [];
  const toPx = (b.right - b.left) / (hi - lo);
  const base = show.sigma || show.rule || z ? marks : ticksFor(lo, hi, 8).filter((t) => t >= lo && t <= hi);
  const x = numberAxis(parts, b, lo, hi, withNamed(base, edges, toPx));
  const y = (v: number) => b.bottom - (v / peak) * (b.bottom - b.top - 8);

  // Shaded regions first, under the curve.
  const region = (from: number, to: number) => {
    const [a0, a1] = [Math.max(lo, Math.min(from, to)), Math.min(hi, Math.max(from, to))];
    if (a1 <= a0) return "";
    const n = 80;
    let d = `M${r2(x(a0))} ${b.bottom}`;
    for (let i = 0; i <= n; i++) {
      const v = a0 + ((a1 - a0) * i) / n;
      d += `L${r2(x(v))} ${r2(y(pdf(v)))}`;
    }
    return `<path d="${d}L${r2(x(a1))} ${b.bottom}Z" fill="url(#st-hatch)" stroke="none"/>`;
  };
  if (shade) {
    const { a, b: bb } = shade;
    if (shade.mode === "left" && a !== undefined) parts.push(region(lo, a));
    if (shade.mode === "right" && a !== undefined) parts.push(region(a, hi));
    if (shade.mode === "between" && a !== undefined && bb !== undefined) parts.push(region(a, bb));
    if (shade.mode === "tails" && a !== undefined && bb !== undefined) parts.push(region(lo, Math.min(a, bb)), region(Math.max(a, bb), hi));
    for (const e of edges) parts.push(`<path d="M${r2(x(e))} ${b.bottom}V${r2(y(pdf(e)))}" stroke="${BAR}" stroke-width="1.4"/>`);
  }
  if (show.rule) {
    for (const m of marks) parts.push(`<path d="M${r2(x(m))} ${b.bottom}V${r2(y(pdf(m)))}" stroke="${MUTED}" stroke-width="1" stroke-dasharray="4 3"/>`);
    // 34 / 13.5 / 2.35 / 0.15 % between the σ lines, the book's picture.
    // Inside each band low down, where the band is wide enough; the thin
    // outer band's number sits just above the curve.
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const mid = (marks[3 + side * i] + marks[3 + side * (i + 1)]) / 2;
        const ty = i === 2 ? y(pdf(mid)) - 8 : b.bottom - (b.bottom - y(pdf(mid))) * (i === 0 ? 0.45 : 0.3);
        parts.push(label(x(mid), ty, `${formatNumber(RULE_BANDS[i])}%`, { anchor: "middle", size: i === 2 ? 10 : 12 }));
      }
    }
  }
  const n = 160;
  parts.push(`<path d="${Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n).map((v, i) => `${i ? "L" : "M"}${r2(x(v))} ${r2(y(pdf(v)))}`).join("")}" fill="none" stroke="${nl.ink}" stroke-width="2.2"${nl.dash ? ` stroke-dasharray="${nl.dash}"` : ""} data-el="series:0"/>`);
  if (show.mean) {
    const m = z ? 0 : mu;
    parts.push(`<path d="M${r2(x(m))} ${b.bottom}V${r2(y(peak))}" stroke="${CURVES[1]}" stroke-width="1.6" stroke-dasharray="6 4"/>`);
  }
  if ((show.area || show.percents) && shade) {
    const P = (from: number, to: number) => (z ? normalCdf(to) - normalCdf(from) : normalCdf(to, mu, sigma) - normalCdf(from, mu, sigma));
    const unit = z ? 1 : sigma;
    // Each shaded piece says its own area: inside it when it is roomy, just
    // above the curve over a thin tail.
    const pieces: [number, number][] =
      shade.mode === "between" && shade.a !== undefined && shade.b !== undefined ? [[Math.min(shade.a, shade.b), Math.max(shade.a, shade.b)]]
      : shade.mode === "left" && shade.a !== undefined ? [[-Infinity, shade.a]]
      : shade.mode === "right" && shade.a !== undefined ? [[shade.a, Infinity]]
      : shade.mode === "tails" && shade.a !== undefined && shade.b !== undefined ? [[-Infinity, Math.min(shade.a, shade.b)], [Math.max(shade.a, shade.b), Infinity]]
      : [];
    for (const [from, to] of pieces) {
      const p = P(from, to);
      const a0 = Math.max(lo, from);
      const a1 = Math.min(hi, to);
      const roomy = p > 0.2 && (x(a1) - x(a0)) > 50;
      const spot = roomy ? (a0 + a1) / 2 : Number.isFinite(from) && !Number.isFinite(to) ? from + 0.6 * unit : to - 0.6 * unit;
      const ty = roomy ? (b.bottom + y(pdf(spot))) / 2 + 4 : y(pdf(spot)) - 10;
      parts.push(label(x(spot), ty, pct(p), { anchor: "middle", size: 12 }));
    }
  }
  axisNames(parts, fig, b, width, height);
  return parts.join("");
}

function renderSkew(fig: StatsFigure, width: number, height: number): string | null {
  const strength = fig.params?.strength;
  const at = fig.params?.at ?? {};
  const place = skewPlacement(fig.params);
  // With the teacher's numbers the shape stands on a real number line: the
  // lean comes from their order and the marks from the numbers themselves.
  const onAxis = place?.ok && place.dir !== "symmetric" ? place : null;
  const shape = onAxis ? onAxis.dir : place?.ok && place.dir === "symmetric" ? "symmetric" : (fig.params?.shape ?? "symmetric");
  const parts: string[] = [];
  const b: Box = { left: 24, right: width - 24, top: 22, bottom: height - (fig.xlabel ? 64 : 48) - (onAxis ? 18 : 0) };
  let f: (v: number) => number;
  let x: (v: number) => number;
  let lo: number, hi: number;
  let centres: { mode: number; median: number; mean: number };
  if (onAxis) {
    const g = shapePdf("right", strength);
    f = (v) => g(onAxis.toZ(v));
    const ticks = ticksFor(onAxis.range[0], onAxis.range[1], 7);
    [lo, hi] = [onAxis.range[0], onAxis.range[1]];
    const inside = ticks.filter((t) => t >= lo && t <= hi);
    x = numberAxis(parts, b, lo, hi, inside);
    centres = { mode: at.mode ?? onAxis.toX(shapeCentres("right", strength).mode), median: at.median ?? onAxis.toX(shapeCentres("right", strength).median), mean: at.mean ?? onAxis.toX(shapeCentres("right", strength).mean) };
  } else {
    f = shapePdf(shape, strength);
    [lo, hi] = shapeRange(shape, strength);
    x = (v: number) => b.left + ((v - lo) / (hi - lo)) * (b.right - b.left);
    centres = shapeCentres(shape, strength);
  }
  const n = 200;
  const pts = Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n);
  const peak = Math.max(...pts.map(f));
  const y = (v: number) => b.bottom - (v / peak) * (b.bottom - b.top - 12);
  const sl = lookOf(fig.look, 0, { color: "black", line: "solid" });
  parts.push(`<path d="${pts.map((v, i) => `${i ? "L" : "M"}${r2(x(v))} ${r2(y(f(v)))}`).join("")}" fill="none" stroke="${sl.ink}" stroke-width="2.2" stroke-linejoin="round"${sl.dash ? ` stroke-dasharray="${sl.dash}"` : ""} data-el="series:0"/>`);
  if (!onAxis) parts.push(`<path d="M${b.left - 4} ${b.bottom}H${b.right + 4}" stroke="${INK}" stroke-width="1.3"/>`);

  // Mean, median and mode as the books letter them: x̄, Me, Mo; with the
  // teacher's numbers under them when given ("Mo = 40").
  const same = place?.ok && place.dir === "symmetric";
  const name = (k: "mode" | "median" | "mean", short: string) => (at[k] !== undefined && !same ? `${short} = ${formatNumber(at[k]!)}` : short);
  // Drawn like the normal curve: a plain black curve, its marks in the one
  // accent colour, told apart by their dashes and the names under them.
  const marks: [boolean, number, string, string][] = [
    [!!fig.show?.mode || at.mode !== undefined, centres.mode, name("mode", "Mo"), CURVES[1]],
    [!!fig.show?.median || at.median !== undefined, centres.median, name("median", "Me"), CURVES[1]],
    [!!fig.show?.mean || at.mean !== undefined, centres.mean, name("mean", "x̄"), CURVES[1]],
  ];
  const under = b.bottom + (onAxis ? 34 : 16);
  if (same) {
    // One centre for all three: one line, one name ("Mo = Me = x̄ = 5").
    const shown = marks.filter((m) => m[0]);
    if (shown.length) {
      const c = centres.mode;
      parts.push(`<path d="M${r2(x(c))} ${b.bottom}V${r2(y(f(c)))}" stroke="${CURVES[1]}" stroke-width="1.8" stroke-dasharray="6 4"/>`);
      parts.push(label(x(c), under, `${shown.map((m) => m[2]).join(" = ")} = ${formatNumber((place as { at: number }).at)}`, { anchor: "middle", size: 12, fill: CURVES[1] }));
    }
  } else {
    // Names under the axis, left to right; one that would touch its
    // neighbour drops a line.
    let lastX = -Infinity;
    let lastW = 0;
    let row = 0;
    marks
      .map(([on, pos, text, color], i) => ({ on, pos, text, color, dash: ["", "6 4", "2 3"][i] }))
      .filter((m) => m.on)
      .sort((p, q) => p.pos - q.pos)
      .forEach((m) => {
        const w = textWidth(m.text, 12);
        parts.push(`<path d="M${r2(x(m.pos))} ${b.bottom}V${r2(y(f(m.pos)))}" stroke="${m.color}" stroke-width="1.8" stroke-dasharray="${m.dash}"/>`);
        row = x(m.pos) - lastX < (w + lastW) / 2 + 6 ? row + 1 : 0;
        lastX = x(m.pos);
        lastW = w;
        parts.push(label(x(m.pos), under + row * 15, m.text, { anchor: "middle", size: 12, fill: m.color }));
      });
  }
  axisNames(parts, fig, b, width, height);
  return parts.join("");
}

// ---- every other distribution (Release 2) ----

/** How the books name a distribution: Bin(10; 0,5), Po(3), t(10), χ²(5), F(5; 10)… */
export function distName(dist: StatsDist, params: StatsParams = {}): string {
  const q = distParams(dist, params);
  const f = (v: number) => formatNumber(Math.round(v * 1000) / 1000);
  switch (dist) {
    case "binomial": return `Bin(${q.n}; ${f(q.p)})`;
    case "poisson": return `Po(${f(q.lambda)})`;
    case "geometric": return `Geom(${f(q.p)})`;
    case "hypergeometric": return `H(${q.N}; ${q.K}; ${q.n})`;
    case "negbinomial": return `NB(${q.r}; ${f(q.p)})`;
    case "duniform": return `U{${q.a}…${q.b}}`;
    case "bernoulli": return `Bern(${f(q.p)})`;
    case "t": return `t(${q.df})`;
    case "chi2": return `χ²(${q.df})`;
    case "f": return `F(${q.df}; ${q.df2})`;
    case "uniform": return `U(${f(q.a)}; ${f(q.b)})`;
    case "exponential": return `Exp(${f(q.lambda)})`;
    case "gamma": return `Γ(${f(q.alpha)}; ${f(q.beta)})`;
    case "beta": return `B(${f(q.alpha)}; ${f(q.beta)})`;
    case "lognormal": return `LN(${f(q.mu)}; ${f(q.sigma)})`;
    case "normal": return `N(${f(q.mu)}; ${f(q.sigma)})`;
    default: return "";
  }
}

/** The letter a critical value is written with: z only on the standard normal curve, a value of X on any other. */
const critLetter = (dist: StatsDist, params: StatsParams) =>
  dist === "t" ? "t" : dist === "chi2" ? "χ²" : dist === "f" ? "F" : dist === "normal" && (params.mu ?? 0) === 0 && (params.sigma ?? 1) === 1 ? "z" : "x";

/** A probability as the tables write it: four places, trailing zeros dropped. */
const prob4 = (p: number) => String(Math.round(p * 10000) / 10000).replace("-", "−");

/** Legend lines top right: a short stroke in each curve's colour and dash, then its name. */
function legend(parts: string[], b: Box, rows: { text: string; color: string; dash: string }[]) {
  const w = Math.max(...rows.map((r) => textWidth(r.text, 12))) + 30;
  rows.forEach((r, i) => {
    const y = b.top + 4 + i * 17;
    parts.push(`<path d="M${r2(b.right - w)} ${r2(y - 4)}h20" stroke="${r.color}" stroke-width="2.2" stroke-dasharray="${r.dash}"/>`);
    parts.push(label(b.right - w + 26, y, r.text, { size: 12 }));
  });
}

function renderDiscrete(fig: StatsFigure, width: number, height: number): string | null {
  const dist = fig.dist as DiscreteDist;
  const params = fig.params ?? {};
  const shade = fig.shade;
  const show = fig.show ?? {};
  const named = [shade?.a, shade?.b, ...(shade?.k ?? [])].filter((v): v is number => Number.isFinite(v)).map(Math.round);
  const [k0, k1] = barRange(dist, params, named);
  const ks = Array.from({ length: k1 - k0 + 1 }, (_, i) => k0 + i);
  const inShade = (k: number): boolean => {
    if (!shade) return false;
    const { a, b: bb } = shade;
    switch (shade.mode) {
      case "points": return (shade.k ?? []).includes(k);
      case "left": return a !== undefined && k <= a;
      case "right": return a !== undefined && k >= a;
      case "between": return a !== undefined && bb !== undefined && k >= Math.min(a, bb) && k <= Math.max(a, bb);
      case "tails": return a !== undefined && bb !== undefined && (k <= Math.min(a, bb) || k >= Math.max(a, bb));
    }
  };
  const parts: string[] = [];
  const b: Box = { left: 52, right: width - 16, top: 30, bottom: height - (fig.xlabel ? 46 : 32) };
  const values = ks.map((k) => (fig.cumulative ? cdf(dist, params, k) : pmf(dist, params, k)));
  const y = valueAxis(parts, b, 0, fig.cumulative ? 1 : Math.max(...values) * 1.12, false, (v) => formatNumber(Math.round(v * 1000) / 1000));
  const bw = (b.right - b.left) / ks.length;
  const x = (k: number) => b.left + (k - k0 + 0.5) * bw;
  parts.push(`<path d="M${b.left} ${b.bottom}H${b.right + 4}" stroke="${INK}" stroke-width="1.3"/>`);
  const every = Math.max(1, Math.ceil((Math.max(...ks.map((k) => textWidth(String(k), 11))) + 6) / bw));
  ks.forEach((k, i) => {
    if (i % every === 0 || named.includes(k)) parts.push(label(x(k), b.bottom + 18, String(k), { anchor: "middle", size: 11 }));
  });

  if (fig.cumulative) {
    // A step function: each step from k to k + 1, closed on the left.
    ks.forEach((k, i) => {
      const yy = y(values[i]);
      const x1 = i < ks.length - 1 ? x(k + 1) : b.right;
      parts.push(`<path d="M${r2(x(k))} ${r2(yy)}H${r2(x1)}" stroke="${inShade(k) ? CURVES[1] : BAR}" stroke-width="2.2"/>`);
      parts.push(`<circle cx="${r2(x(k))}" cy="${r2(yy)}" r="3.2" fill="${BAR}"/>`);
      if (i < ks.length - 1) parts.push(`<circle cx="${r2(x1)}" cy="${r2(yy)}" r="3" fill="#fff" stroke="${BAR}" stroke-width="1.4"/>`);
    });
  } else {
    const gap = Math.min(6, bw * 0.18);
    const bars = lookOf(fig.look, 0, { color: "blue" });
    ks.forEach((k, i) => {
      const top = y(values[i]);
      const on = inShade(k);
      parts.push(`<rect x="${r2(x(k) - bw / 2 + gap / 2)}" y="${r2(top)}" width="${r2(Math.max(1, bw - gap))}" height="${r2(b.bottom - top)}" fill="${on ? "url(#st-hatch)" : bars.fill}" stroke="${bars.ink}" stroke-width="${on ? 1.6 : 1}" data-el="series:0"/>`);
    });
    // Each bar's probability — all of them when few, else only the shaded ones.
    if (show.values) {
      ks.forEach((k, i) => {
        if (ks.length <= 12 || inShade(k)) parts.push(label(x(k), y(values[i]) - 5, prob4(values[i]), { anchor: "middle", size: ks.length > 8 ? 9 : 10.5 }));
      });
    }
    // The normal approximation of a binomial, drawn over its bars.
    const over = (fig.overlay ?? []).find((o) => o.dist === "normal");
    if (over && dist === "binomial") {
      const q = distParams("binomial", params);
      const mu = q.n * q.p;
      const sd = Math.sqrt(q.n * q.p * (1 - q.p));
      const n = 160;
      const pts = Array.from({ length: n + 1 }, (_, i) => k0 - 0.5 + ((k1 - k0 + 1) * i) / n);
      parts.push(`<path d="${pts.map((v, i) => `${i ? "L" : "M"}${r2(b.left + (v - k0 + 0.5) * bw)} ${r2(y(normalPdf(v, mu, sd)))}`).join("")}" fill="none" stroke="${CURVES[1]}" stroke-width="2" stroke-dasharray="7 4"/>`);
      legend(parts, b, [
        { text: distName(dist, params), color: BAR, dash: "" },
        { text: `N(${formatNumber(Math.round(mu * 100) / 100)}; ${formatNumber(Math.round(sd * 100) / 100)})`, color: CURVES[1], dash: "7 4" },
      ]);
    }
  }
  if (show.mean) {
    const m = moments(dist, params).mean;
    if (m !== null) {
      const mx = b.left + (m - k0 + 0.5) * bw;
      parts.push(`<path d="M${r2(mx)} ${b.bottom}V${b.top}" stroke="${CURVES[1]}" stroke-width="1.6" stroke-dasharray="6 4"/>`);
      parts.push(label(mx, b.top - 8, `E(X) = ${formatNumber(Math.round(m * 1000) / 1000)}`, { anchor: "middle", size: 12, fill: CURVES[1] }));
    }
  }
  if ((show.area || show.percents) && shade) {
    const p = shadedProb(dist, params, shade);
    if (p !== null) parts.push(label(b.left + 8, b.top - 8, `P = ${prob4(p)}`, { size: 12 }));
  }
  axisNames(parts, fig, b, width, height);
  return parts.join("");
}

function renderContinuous(fig: StatsFigure, width: number, height: number): string | null {
  const dist = fig.dist as ContinuousDist;
  const params = fig.params ?? {};
  const shade = fig.shade;
  const show = fig.show ?? {};
  const overlays = (fig.overlay ?? []).slice(0, 2).map((o) => ({ dist: (o.dist && isContinuous(o.dist) ? o.dist : dist) as ContinuousDist, params: { ...params, ...o } }));
  const side = criticalSide(dist, shade);
  const crits = show.critical ? critical(dist, params, params.level ?? 0.05, side) : [];
  const edges = shade && shade.mode !== "points" ? [shade.a, shade.b].filter((v): v is number => Number.isFinite(v)) : [];
  let [lo, hi] = curveRange(dist, params);
  for (const o of overlays) {
    const [l, h] = curveRange(o.dist, o.params);
    [lo, hi] = [Math.min(lo, l), Math.max(hi, h)];
  }
  for (const v of [...edges, ...crits]) [lo, hi] = [Math.min(lo, v), Math.max(hi, v + (hi - lo) * 0.04)];
  const f = (v: number) => (fig.cumulative ? cdf(dist, params, v) : pdf(dist, params, v));
  const parts: string[] = [];
  const b: Box = { left: fig.cumulative ? 46 : 22, right: width - 22, top: 30, bottom: height - (fig.xlabel ? 46 : 32) };
  const n = 240;
  const xs = Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n);
  // A density that runs off to infinity at 0 (χ²(1), Γ with α < 1) is cut where most of it shows.
  const heights = [...xs.map(f), ...overlays.flatMap((o) => xs.map((v) => pdf(o.dist, o.params, v)))].filter(Number.isFinite).sort((p, q) => p - q);
  const peak = fig.cumulative ? 1 : Math.min(heights[heights.length - 1] ?? 1, (heights[Math.floor(heights.length * 0.97)] ?? 1) * 1.25) || 1;
  const named = withNamed(ticksFor(lo, hi, 7).filter((t) => t >= lo && t <= hi), [...edges, ...crits.map((c) => Math.round(c * 1000) / 1000)], (b.right - b.left) / (hi - lo || 1));
  const x = numberAxis(parts, b, lo, hi, named, (v) => formatNumber(Math.round(v * 1000) / 1000));
  const y = fig.cumulative
    ? valueAxis(parts, b, 0, 1, false)
    : (v: number) => b.bottom - (Math.min(v, peak) / peak) * (b.bottom - b.top - 10);

  const region = (from: number, to: number) => {
    const [a0, a1] = [Math.max(lo, Math.min(from, to)), Math.min(hi, Math.max(from, to))];
    if (a1 <= a0 || fig.cumulative) return "";
    const m = 80;
    let d = `M${r2(x(a0))} ${b.bottom}`;
    for (let i = 0; i <= m; i++) {
      const v = a0 + ((a1 - a0) * i) / m;
      d += `L${r2(x(v))} ${r2(y(f(v)))}`;
    }
    return `<path d="${d}L${r2(x(a1))} ${b.bottom}Z" fill="url(#st-hatch)" stroke="none"/>`;
  };
  // The asked region; with no shading, a critical value's tail is the picture the book draws.
  const pieces: [number, number][] = [];
  if (shade) {
    const { a, b: bb } = shade;
    if (shade.mode === "left" && a !== undefined) pieces.push([lo, a]);
    if (shade.mode === "right" && a !== undefined) pieces.push([a, hi]);
    if (shade.mode === "between" && a !== undefined && bb !== undefined) pieces.push([Math.min(a, bb), Math.max(a, bb)]);
    if (shade.mode === "tails" && a !== undefined && bb !== undefined) pieces.push([lo, Math.min(a, bb)], [Math.max(a, bb), hi]);
  } else if (crits.length) {
    if (side === "tails") pieces.push([lo, crits[0]], [crits[1], hi]);
    else pieces.push(side === "left" ? [lo, crits[0]] : [crits[0], hi]);
  }
  for (const [p0, p1] of pieces) parts.push(region(p0, p1));
  for (const e of edges) parts.push(`<path d="M${r2(x(e))} ${b.bottom}V${r2(y(f(e)))}" stroke="${BAR}" stroke-width="1.4"/>`);

  const path = (g: (v: number) => number) => xs.map((v, i) => `${i ? "L" : "M"}${r2(x(v))} ${r2(y(g(v)))}`).join("");
  // The curve black and solid, the overlays coloured and dashed, unless chosen.
  const main = lookOf(fig.look, 0, { color: "black", line: "solid" });
  const overLooks = (fig.overlay ?? []).slice(0, 2).map((o, i) => lookOf(o.look, i + 1, { line: (["dashed", "dotted"] as const)[i] }));
  parts.push(`<path d="${path(f)}" fill="none" stroke="${main.ink}" stroke-width="2.2" stroke-linejoin="round"${main.dash ? ` stroke-dasharray="${main.dash}"` : ""} data-el="series:0"/>`);
  overlays.forEach((o, i) => {
    const g = (v: number) => (fig.cumulative ? cdf(o.dist, o.params, v) : pdf(o.dist, o.params, v));
    parts.push(`<path d="${path(g)}" fill="none" stroke="${overLooks[i].ink}" stroke-width="2"${overLooks[i].dash ? ` stroke-dasharray="${overLooks[i].dash}"` : ""} data-el="series:${i + 1}"/>`);
  });
  if (overlays.length) {
    legend(parts, b, [
      { text: distName(dist, params), color: main.ink, dash: main.dash },
      ...overlays.map((o, i) => ({ text: distName(o.dist, o.params), color: overLooks[i].ink, dash: overLooks[i].dash })),
    ]);
  }

  // Critical values: a line up to the curve, named above it ("t = 2,228").
  for (const c of crits) {
    // Clear of the curve: the line rises above it and the name stands on the line's top.
    const top = Math.max(b.top + 14, Math.min(y(f(c)), b.bottom) - 34);
    parts.push(`<path d="M${r2(x(c))} ${b.bottom}V${r2(top)}" stroke="${CURVES[1]}" stroke-width="1.8"/>`);
    const text = `${critLetter(dist, params)} = ${formatNumber(Math.round(c * 1000) / 1000)}`;
    const half = textWidth(text, 12) / 2;
    parts.push(label(Math.min(b.right - half, Math.max(b.left + half, x(c))), top - 6, text, { anchor: "middle", size: 12, fill: CURVES[1] }));
  }
  if (show.mean) {
    const m = moments(dist, params).mean;
    if (m !== null && m >= lo && m <= hi) {
      parts.push(`<path d="M${r2(x(m))} ${b.bottom}V${r2(y(f(m)))}" stroke="${CURVES[2]}" stroke-width="1.6" stroke-dasharray="6 4"/>`);
    }
  }
  if ((show.area || show.percents) && !fig.cumulative) {
    // Each shaded piece says its own share: inside when roomy, else just above its tail.
    for (const [p0, p1] of pieces) {
      const share = p1 >= hi ? 1 - cdf(dist, params, p0) : p0 <= lo ? cdf(dist, params, p1) : cdf(dist, params, p1) - cdf(dist, params, p0);
      const [a0, a1] = [Math.max(lo, p0), Math.min(hi, p1)];
      const roomy = x(a1) - x(a0) > 60 && b.bottom - y(f((a0 + a1) / 2)) > 40;
      // A thin tail's number sits a little in from the end of the range, where the curve is still visible.
      const spot = roomy ? (a0 + a1) / 2 : p1 >= hi ? a0 + Math.min((hi - a0) * 0.35, (hi - lo) * 0.06) : a1 - Math.min((a1 - lo) * 0.35, (hi - lo) * 0.06);
      parts.push(label(x(spot), roomy ? (b.bottom + y(f(spot))) / 2 + 4 : y(f(spot)) - 10, pct(share), { anchor: "middle", size: 12 }));
    }
  }
  axisNames(parts, fig, b, width, height);
  return parts.join("");
}

/** The figure, or null when it holds nothing to draw. */
export function renderStats(fig: StatsFigure, width = STATS_SIZE.width, height = STATS_SIZE.height): Rendered | null {
  let body: string | null = null;
  let h = height;
  switch (fig.plot) {
    case "histogram":
    case "polygon":
    case "ogive":
      body = renderClasses(fig, width, height);
      break;
    case "box":
      body = renderBox(fig, width, Math.min(height, 120 + 70 * Math.max(1, fig.groups?.length ?? 1)));
      h = Math.min(height, 120 + 70 * Math.max(1, fig.groups?.length ?? 1));
      break;
    case "dot": {
      // As tall as the highest stack needs, not a fixed box of empty space.
      const counts = new Map<number | string, number>();
      for (const v of fig.data ?? []) counts.set(v, (counts.get(v) ?? 0) + 1);
      for (const c of fig.cats ?? []) counts.set(c.label, Math.round(c.value));
      const most = Math.max(1, ...counts.values());
      h = Math.min(height, Math.max(150, 80 + most * 17 + (fig.xlabel ? 16 : 0)));
      body = renderDot(fig, width, h);
      break;
    }
    case "stem": {
      const st = renderStem(fig);
      if (st) [body, h] = [st.body, st.height];
      break;
    }
    case "pie":
      body = renderPie(fig, width, height);
      break;
    case "scatter":
      body = renderScatter(fig, width, height);
      break;
    case "dist":
      body =
        fig.dist === "skew" ? renderSkew(fig, width, height)
        : fig.dist === "normal" || !fig.dist ? (fig.overlay?.length || fig.cumulative || fig.show?.critical ? renderContinuous({ ...fig, dist: "normal" }, width, height) : renderNormal(fig, width, height))
        : isDiscreteDist(fig.dist) ? renderDiscrete(fig, width, height)
        : isContinuous(fig.dist) ? renderContinuous(fig, width, height)
        : null;
      break;
  }
  if (body === null) return null;
  return { svg: svgDocument(width, h, `<defs>${HATCH}</defs><g font-family="${FONT}">${body}</g>`, fig.alt), width, height: h };
}

/** What a stats figure's data says, for the editor's one-line summary. */
export function statsSummary(fig: StatsFigure): { n: number; mean: number; median: number; modes: number[] } | null {
  const data = fig.data ?? fig.groups?.[0]?.data ?? [];
  if (!data.length) return null;
  return { n: data.length, mean: mean(data), median: median(data), modes: modes(data) };
}

