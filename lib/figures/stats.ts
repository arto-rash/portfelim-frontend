import type { Rendered, StatsFigure } from "./types";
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
function valueAxis(parts: string[], b: Box, lo: number, hi: number, whole = false, fmt = formatNumber) {
  const ticks = ticksFor(lo, hi, 6, whole);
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
    c.counts.forEach((_, i) => {
      const [x0, x1] = [x(edges[i]), x(edges[i + 1])];
      parts.push(`<rect x="${r2(x0)}" y="${r2(y(heights[i]))}" width="${r2(x1 - x0)}" height="${r2(b.bottom - y(heights[i]))}" fill="url(#st-hatch)" stroke="${BAR}" stroke-width="1.2"/>`);
      if (fig.show?.values && heights[i] > 0) parts.push(label((x0 + x1) / 2 + (fig.show?.polygon ? 10 : 0), y(heights[i]) - 6, formatNumber(Math.round(heights[i] * 1000) / 1000), { anchor: "middle", size: 11 }));
    });
  }
  if (polygon || (fig.plot === "histogram" && fig.show?.polygon)) {
    const visible: [number, number][] = [[c.from - c.width / 2, 0], ...c.counts.map((_, i) => [edges[i] + c.width / 2, heights[i]] as [number, number]), [edges[edges.length - 1] + c.width / 2, 0]];
    parts.push(`<path d="${visible.map(([px, py], i) => `${i ? "L" : "M"}${r2(x(px))} ${r2(y(py))}`).join("")}" fill="none" stroke="${CURVES[1]}" stroke-width="2.2" stroke-linejoin="round"/>`);
    for (const [px, py] of visible.slice(1, -1)) parts.push(`<circle cx="${r2(x(px))}" cy="${r2(y(py))}" r="3.6" fill="${CURVES[1]}"/>`);
    if (polygon && fig.show?.values) c.counts.forEach((_, i) => parts.push(label(x(edges[i] + c.width / 2), y(heights[i]) - 8, formatNumber(Math.round(heights[i] * 1000) / 1000), { anchor: "middle", size: 11 })));
  }
  if (ogive) {
    const pts: [number, number][] = [[edges[0], 0], ...heights.map((h, i) => [edges[i + 1], h] as [number, number])];
    parts.push(`<path d="${pts.map(([px, py], i) => `${i ? "L" : "M"}${r2(x(px))} ${r2(y(py))}`).join("")}" fill="none" stroke="${BAR}" stroke-width="2.2" stroke-linejoin="round"/>`);
    for (const [px, py] of pts) parts.push(`<circle cx="${r2(x(px))}" cy="${r2(y(py))}" r="3.4" fill="${BAR}"/>`);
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

  groups.forEach((g, i) => {
    const f = fiveNumbers(g.data)!;
    const o = fig.show?.outliers ? outliers(g.data)! : null;
    const [wl, wh] = o ? [o.low, o.high] : [f.min, f.max];
    const cy = b.top + row * (i + 0.5);
    const h = Math.min(46, row * 0.5);
    const color = CURVES[i % CURVES.length];
    parts.push(
      `<path d="M${r2(x(wl))} ${r2(cy)}H${r2(x(f.q1))}M${r2(x(f.q3))} ${r2(cy)}H${r2(x(wh))}M${r2(x(wl))} ${r2(cy - h / 4)}v${r2(h / 2)}M${r2(x(wh))} ${r2(cy - h / 4)}v${r2(h / 2)}" stroke="${INK}" stroke-width="1.6" fill="none"/>`,
      `<rect x="${r2(x(f.q1))}" y="${r2(cy - h / 2)}" width="${r2(Math.max(1, x(f.q3) - x(f.q1)))}" height="${r2(h)}" fill="${i ? "url(#st-hatch)" : SHADE}" stroke="${color}" stroke-width="1.6"/>`,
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
      for (let k = 0; k < Math.round(c.value); k++) parts.push(`<circle cx="${r2(cx)}" cy="${r2(b.bottom - r * 1.3 - k * r * 2.3)}" r="${r2(r)}" fill="${BAR}"/>`);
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
    for (const [v, n] of counts) for (let k = 0; k < n; k++) parts.push(`<circle cx="${r2(x(v))}" cy="${r2(b.bottom - r * 1.3 - k * r * 2.3)}" r="${r2(r)}" fill="${BAR}"/>`);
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

function renderPie(fig: StatsFigure, width: number, height: number): string | null {
  const cats = (fig.cats ?? []).filter((c) => c.value > 0).slice(0, 12);
  const total = cats.reduce((s, c) => s + c.value, 0);
  if (!total) return null;
  const parts: string[] = [];
  const named = cats.some((c) => c.label);
  const cx = named ? width * 0.36 : width / 2;
  const cy = height / 2;
  const R = Math.min(cy - 24, cx - 20);
  const tones = ["#dbeafe", "#fee2e2", "#dcfce7", "#ede9fe", "#ffedd5", "#e5e7eb"];
  const patterns = cats
    .map((_, i) => `<pattern id="st-p${i}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(${[0, 45, -45, 90, 0, 45][i % 6]})"><rect width="7" height="7" fill="${tones[i % tones.length]}"/>${i % 6 === 0 ? "" : `<path d="M0 0V7" stroke="${CURVES[i % CURVES.length]}" stroke-width="${i < 6 ? 1.4 : 2.6}"/>`}</pattern>`)
    .join("");
  parts.push(`<defs>${patterns}</defs>`);
  let a = -Math.PI / 2;
  const at = (ang: number, r = R) => [cx + r * Math.cos(ang), cy + r * Math.sin(ang)] as const;
  cats.forEach((c, i) => {
    const sweep = (c.value / total) * Math.PI * 2;
    const [x0, y0] = at(a);
    const [x1, y1] = at(a + sweep);
    parts.push(
      cats.length === 1
        ? `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(R)}" fill="url(#st-p${i})" stroke="${INK}" stroke-width="1.4"/>`
        : `<path d="M${r2(cx)} ${r2(cy)}L${r2(x0)} ${r2(y0)}A${r2(R)} ${r2(R)} 0 ${sweep > Math.PI ? 1 : 0} 1 ${r2(x1)} ${r2(y1)}Z" fill="url(#st-p${i})" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`,
    );
    const share = c.value / total;
    const text = fig.show?.percents ? pct(share) : fig.show?.values ? `${formatNumber(Math.round(share * 3600) / 10)}°` : "";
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
      parts.push(`<rect x="${r2(x)}" y="${r2(y - 11)}" width="16" height="14" fill="url(#st-p${i})" stroke="${INK}" stroke-width="1"/>`, label(x + 24, y + 1, prettyLabel(c.label), { size: 12 }));
    });
  }
  return parts.join("");
}

// ---- scatter ----

function renderScatter(fig: StatsFigure, width: number, height: number): string | null {
  const pts = (fig.xy ?? []).filter(([px, py]) => Number.isFinite(px) && Number.isFinite(py));
  if (!pts.length) return null;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const xt = ticksFor(Math.min(...xs), Math.max(...xs) === Math.min(...xs) ? Math.min(...xs) + 1 : Math.max(...xs));
  const [ylo, yhi] = [Math.min(...ys), Math.max(...ys) === Math.min(...ys) ? Math.min(...ys) + 1 : Math.max(...ys)];
  const yt = ticksFor(ylo - (yhi - ylo) * 0.04, yhi + (yhi - ylo) * 0.04);
  const parts: string[] = [];
  const left = 18 + Math.max(...yt.map((t) => textWidth(formatNumber(t), 11)));
  const b: Box = { left, right: width - 18, top: fig.ylabel ? 34 : 18, bottom: height - (fig.xlabel ? 44 : 30) };
  const y = valueAxis(parts, b, yt[0], yt[yt.length - 1]);
  // Half a step of air on each side, so no point sits on the frame.
  const half = (xt[1] - xt[0]) / 2 || 0.5;
  const [x0, x1] = [Math.min(xt[0], ...xs) - (xt[0] >= Math.min(...xs) ? half : 0), Math.max(xt[xt.length - 1], ...xs) + (xt[xt.length - 1] <= Math.max(...xs) ? half : 0)];
  const x = numberAxis(parts, b, x0, x1, xt);
  for (const [px, py] of pts) parts.push(`<circle cx="${r2(x(px))}" cy="${r2(y(py))}" r="3.8" fill="${BAR}"/>`);
  const reg = regression(pts);
  if (fig.show?.trend && reg) {
    const [ya, yb] = [reg.a + reg.b * x0, reg.a + reg.b * x1];
    parts.push(`<path d="M${r2(x(x0))} ${r2(y(ya))}L${r2(x(x1))} ${r2(y(yb))}" stroke="${CURVES[1]}" stroke-width="2" stroke-dasharray="7 5"/>`);
    if (fig.show?.values) parts.push(label(b.left + 12, b.top + 24, `r = ${reg.r.toFixed(2).replace("-", "−")}`, { anchor: "end", size: 12 }));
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
  parts.push(`<path d="${Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n).map((v, i) => `${i ? "L" : "M"}${r2(x(v))} ${r2(y(pdf(v)))}`).join("")}" fill="none" stroke="${INK}" stroke-width="2.2"/>`);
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
  parts.push(`<path d="${pts.map((v, i) => `${i ? "L" : "M"}${r2(x(v))} ${r2(y(f(v)))}`).join("")}" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`);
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
      body = fig.dist === "skew" ? renderSkew(fig, width, height) : fig.dist === "normal" || !fig.dist ? renderNormal(fig, width, height) : null;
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

