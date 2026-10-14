import { niceStep } from "./svg";
import type { StatsFigure, StatsParams, StatsShade } from "./types";

/**
 * The numbers behind a statistics figure, worked out the way the Azerbaijani
 * grade-11 book does them (backend App\Support\StatsMath mirrors this, so the
 * answer checker sees the same numbers the drawing shows):
 *
 *   variance  σ² = Σ(x − x̄)² / n   (the population form the book uses)
 *   quartiles Q1, Q3 = the medians of the lower and upper halves, the median
 *             itself left out when n is odd ("Qutu-qulp diaqramı": 15 scores
 *             give Q1 = 10, Q2 = 15, Q3 = 18)
 */

export const sorted = (data: number[]) => [...data].filter(Number.isFinite).sort((a, b) => a - b);

export function mean(data: number[]): number {
  return data.length ? data.reduce((s, v) => s + v, 0) / data.length : NaN;
}

/** The middle value of an already sorted list. */
export function medianOf(s: number[]): number {
  if (!s.length) return NaN;
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export const median = (data: number[]) => medianOf(sorted(data));

/** Every most-frequent value; none when all values occur equally often (the book: "modası olmaya bilər"). */
export function modes(data: number[]): number[] {
  const counts = new Map<number, number>();
  for (const v of data) counts.set(v, (counts.get(v) ?? 0) + 1);
  const top = Math.max(0, ...counts.values());
  if (top <= 1 || [...counts.values()].every((c) => c === top)) return [];
  return [...counts].filter(([, c]) => c === top).map(([v]) => v).sort((a, b) => a - b);
}

export function variance(data: number[], sample = false): number {
  const n = data.length;
  if (n < (sample ? 2 : 1)) return NaN;
  const m = mean(data);
  return data.reduce((s, v) => s + (v - m) ** 2, 0) / (sample ? n - 1 : n);
}

export const sd = (data: number[], sample = false) => Math.sqrt(variance(data, sample));

export type FiveNumbers = { min: number; q1: number; q2: number; q3: number; max: number };

/** Min, Q1, median, Q3, max by the book's halves rule. */
export function fiveNumbers(data: number[]): FiveNumbers | null {
  const s = sorted(data);
  if (!s.length) return null;
  const half = s.length >> 1;
  const lower = s.slice(0, Math.max(1, half));
  const upper = s.slice(s.length % 2 ? half + 1 : half);
  return { min: s[0], q1: medianOf(lower), q2: medianOf(s), q3: medianOf(upper.length ? upper : s.slice(-1)), max: s[s.length - 1] };
}

/** Values beyond 1.5·IQR from the box, and how far the whiskers then reach. */
export function outliers(data: number[]): { low: number; high: number; out: number[] } | null {
  const f = fiveNumbers(data);
  if (!f) return null;
  const iqr = f.q3 - f.q1;
  const [lo, hi] = [f.q1 - 1.5 * iqr, f.q3 + 1.5 * iqr];
  const inside = sorted(data).filter((v) => v >= lo && v <= hi);
  return { low: inside[0] ?? f.min, high: inside[inside.length - 1] ?? f.max, out: sorted(data).filter((v) => v < lo || v > hi) };
}

export type Classes = { from: number; width: number; counts: number[] };

/**
 * Raw values grouped into classes [from + i·w, from + (i+1)·w): a nice width
 * for about six classes, starting on a multiple of it. A value on a class's
 * upper edge belongs to the next class, as [a; b) says.
 */
export function classesOf(data: number[], target = 6): Classes | null {
  const s = sorted(data);
  if (!s.length) return null;
  const span = s[s.length - 1] - s[0];
  const width = span > 0 ? niceStep(span, target) : 1;
  const from = Math.floor(s[0] / width) * width;
  const n = Math.floor((s[s.length - 1] - from) / width + 1e-9) + 1;
  const counts = new Array(n).fill(0);
  for (const v of s) counts[Math.min(n - 1, Math.floor((v - from) / width + 1e-9))]++;
  return { from, width, counts };
}

/**
 * Whole numbers with few distinct values (marks 1–7, children per family) are
 * counted value by value: one bar centred on each value, from the smallest to
 * the largest, as a bar of width 1 around it.
 */
export function isDiscrete(data: number[] | undefined): boolean {
  if (!data?.length || !data.every(Number.isInteger)) return false;
  const s = sorted(data);
  return s[s.length - 1] - s[0] <= 20 && new Set(s).size <= 15;
}

/** The figure's classes: the grouped table given, or the raw values grouped. */
export function classesFor(fig: Pick<StatsFigure, "freq" | "data">): Classes | null {
  const f = fig.freq;
  if (f && f.counts?.length && f.width > 0) return { from: f.from, width: f.width, counts: f.counts.map((c) => Math.max(0, c)) };
  if (isDiscrete(fig.data)) {
    const s = sorted(fig.data!);
    const counts = new Array(s[s.length - 1] - s[0] + 1).fill(0);
    for (const v of s) counts[v - s[0]]++;
    return { from: s[0] - 0.5, width: 1, counts };
  }
  return fig.data?.length ? classesOf(fig.data) : null;
}

export const cumulative = (counts: number[]) => counts.reduce<number[]>((acc, c) => [...acc, (acc[acc.length - 1] ?? 0) + c], []);

/**
 * Stem-and-leaf rows. Whole numbers split into tens and units (47 → 4 | 7);
 * numbers with one decimal into units and tenths (4.7 → 4 | 7). Every stem
 * from the smallest to the largest is listed, empty or not.
 */
export function stemLeaf(data: number[]): { rows: { stem: number; leaves: number[] }[]; unit: 1 | 0.1 } | null {
  const s = sorted(data);
  if (!s.length) return null;
  const unit: 1 | 0.1 = s.every((v) => Number.isInteger(v)) ? 1 : 0.1;
  const scaled = s.map((v) => Math.round(v / unit));
  const stems = scaled.map((v) => Math.floor(v / 10));
  const rows: { stem: number; leaves: number[] }[] = [];
  for (let st = stems[0]; st <= stems[stems.length - 1]; st++) {
    rows.push({ stem: st, leaves: scaled.filter((v) => Math.floor(v / 10) === st).map((v) => v - st * 10) });
  }
  return { rows, unit };
}

/** Least-squares line y = a + b·x and Pearson's r. */
export function regression(xy: [number, number][]): { a: number; b: number; r: number } | null {
  const n = xy.length;
  if (n < 2) return null;
  const mx = mean(xy.map((p) => p[0]));
  const my = mean(xy.map((p) => p[1]));
  let sxy = 0, sxx = 0, syy = 0;
  for (const [x, y] of xy) {
    sxy += (x - mx) * (y - my);
    sxx += (x - mx) ** 2;
    syy += (y - my) ** 2;
  }
  if (sxx === 0) return null;
  const b = sxy / sxx;
  return { a: my - b * mx, b, r: syy === 0 ? 0 : sxy / Math.sqrt(sxx * syy) };
}

// ---- the normal curve ----

/** erf to about 1e-7 (Abramowitz–Stegun 7.1.26). */
export function erf(x: number): number {
  const t = 1 / (1 + 0.3275911 * Math.abs(x));
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return x >= 0 ? y : -y;
}

export const normalPdf = (x: number, mu = 0, sigma = 1) => Math.exp(-(((x - mu) / sigma) ** 2) / 2) / (sigma * Math.sqrt(2 * Math.PI));
export const normalCdf = (x: number, mu = 0, sigma = 1) => 0.5 * (1 + erf((x - mu) / (sigma * Math.SQRT2)));

/** Mean and σ of a normal figure, with the book's defaults. */
export function normalParams(p: StatsParams | undefined): { mu: number; sigma: number } {
  const sigma = p?.sigma && p.sigma > 0 ? p.sigma : 1;
  return { mu: Number.isFinite(p?.mu) ? (p!.mu as number) : 0, sigma };
}

/** The probability a normal figure's shading stands for. */
export function shadedNormal(p: StatsParams | undefined, shade: StatsShade | undefined): number | null {
  if (!shade) return null;
  const { mu, sigma } = normalParams(p);
  const F = (x: number) => normalCdf(x, mu, sigma);
  const { a, b } = shade;
  switch (shade.mode) {
    case "left":
      return a !== undefined ? F(a) : null;
    case "right":
      return a !== undefined ? 1 - F(a) : null;
    case "between":
      return a !== undefined && b !== undefined ? Math.abs(F(b) - F(a)) : null;
    case "tails":
      return a !== undefined && b !== undefined ? F(Math.min(a, b)) + 1 - F(Math.max(a, b)) : null;
    default:
      return null;
  }
}

/** The 68–95–99.7 bands as the book prints them, from the centre out. */
export const RULE_BANDS = [34, 13.5, 2.35, 0.15] as const;

// ---- skewed and other shapes (for "which shape is this?") ----

/** How strongly a skewed shape leans, as the gamma shape k behind it (smaller leans more). */
const STRENGTH_K: Record<NonNullable<StatsParams["strength"]>, number> = { weak: 7, medium: 3.6, strong: 2.8 };

/**
 * A density for each shape the book names: a gamma curve for skewed data
 * (the textbook's hump with one long tail; mirrored for left), the normal
 * curve for symmetric, two humps for mixed data, a plateau for uniform.
 * Unscaled: the drawing fits it to its box.
 */
export function shapePdf(shape: StatsParams["shape"] = "symmetric", strength: StatsParams["strength"] = "medium"): (z: number) => number {
  const k = STRENGTH_K[strength ?? "medium"] ?? STRENGTH_K.medium;
  const gamma = (z: number) => (z <= 0 ? 0 : Math.exp((k - 1) * Math.log(z) - z));
  switch (shape) {
    case "right":
      return gamma;
    case "left":
      return (z) => gamma(-z);
    case "bimodal":
      return (z) => 0.5 * normalPdf(z, -1.6, 0.75) + 0.5 * normalPdf(z, 1.6, 0.75);
    case "uniform": {
      // A plateau with softened edges, so it draws as one smooth outline.
      const edge = (t: number) => 1 / (1 + Math.exp(-12 * t));
      return (z) => 0.2 * edge(z + 2.5) * edge(2.5 - z);
    }
    default:
      return (z) => normalPdf(z);
  }
}

/**
 * Where a shape is worth drawing: from where it lifts off the axis to where
 * its tail has faded (0.5 % of its peak), with a little room either side so
 * the curve starts and ends on the axis instead of at the edge.
 */
export function shapeRange(shape: StatsParams["shape"] = "symmetric", strength?: StatsParams["strength"]): [number, number] {
  const f = shapePdf(shape, strength);
  const step = 0.01;
  let peak = 0;
  for (let z = -40; z <= 40; z += step) peak = Math.max(peak, f(z));
  let lo = Infinity;
  let hi = -Infinity;
  for (let z = -40; z <= 40; z += step) {
    if (f(z) >= peak * 0.005) {
      lo = Math.min(lo, z);
      hi = Math.max(hi, z);
    }
  }
  const pad = (hi - lo) * 0.05;
  // A gamma starts at zero: no room needed before the axis it rises from.
  return [shape === "right" ? Math.max(lo - pad, -pad) : lo - pad, shape === "left" ? Math.min(hi + pad, pad) : hi + pad];
}

/** Mean, median and mode of a shape, found on a fine grid. */
export function shapeCentres(shape: StatsParams["shape"], strength?: StatsParams["strength"]): { mean: number; median: number; mode: number } {
  const f = shapePdf(shape, strength);
  const [lo, hi] = shapeRange(shape, strength);
  const step = (hi - lo) / 4000;
  let total = 0, moment = 0, best = -Infinity, mode = 0;
  const xs: number[] = [];
  const cum: number[] = [];
  for (let z = lo; z <= hi + 1e-9; z += step) {
    const v = f(z);
    total += v * step;
    moment += z * v * step;
    if (v > best + 1e-12) {
      best = v;
      mode = z;
    }
    xs.push(z);
    cum.push(total);
  }
  const half = total / 2;
  const i = cum.findIndex((c) => c >= half);
  return { mean: moment / total, median: xs[Math.max(0, i)], mode };
}

export type SkewPlacement =
  | { ok: true; dir: "right" | "left"; toX: (z: number) => number; toZ: (x: number) => number; range: [number, number] }
  | { ok: true; dir: "symmetric"; at: number }
  | { ok: false; reason: "order" };

/**
 * A shape laid on a real number line from the teacher's Mo, Me, x̄: their
 * order says which way it leans (x̄ > Me > Mo leans right), and two of them
 * fix where the curve sits and how wide it is, so the marks stand at the
 * given numbers. Null with fewer than two numbers (the shape stays a
 * picture without an axis); not ok when the median is not between the mode
 * and the mean, which no single-humped shape allows.
 */
export function skewPlacement(params: StatsParams | undefined): SkewPlacement | null {
  const at = params?.at ?? {};
  const { mode, median, mean } = at;
  const given = [mode, median, mean].filter((v): v is number => Number.isFinite(v));
  if (given.length < 2) return null;
  if (given.every((v) => v === given[0])) return { ok: true, dir: "symmetric", at: given[0] };
  if (mode !== undefined && median !== undefined && mean !== undefined) {
    const between = (median - mode) * (mean - median) > 0;
    if (!between) return { ok: false, reason: "order" };
  }
  // Which way: the mean is pulled toward the long tail.
  const sign = Math.sign(mode !== undefined && mean !== undefined ? mean - mode : mean !== undefined ? mean - median! : median! - mode!);
  if (sign === 0) return { ok: false, reason: "order" };
  const dir = sign > 0 ? "right" : "left";
  // The gamma's own mode, median and mean (on its z), against the given ones.
  const c = shapeCentres("right", params?.strength);
  const theta =
    mode !== undefined && mean !== undefined ? Math.abs(mean - mode) / (c.mean - c.mode)
    : median !== undefined && mean !== undefined ? Math.abs(mean - median) / (c.mean - c.median)
    : Math.abs(median! - mode!) / (c.median - c.mode);
  const s = sign * theta;
  const [anchorX, anchorZ] = mode !== undefined ? [mode, c.mode] : [median!, c.median];
  const loc = anchorX - s * anchorZ;
  const toX = (z: number) => loc + s * z;
  const toZ = (x: number) => (x - loc) / s;
  const [zlo, zhi] = shapeRange("right", params?.strength);
  const ends = [toX(zlo), toX(zhi)].sort((a, b) => a - b) as [number, number];
  return { ok: true, dir, toX, toZ, range: ends };
}
