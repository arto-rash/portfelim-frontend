import type { StatsDist, StatsParams, StatsShade } from "./types";
import { normalCdf, normalPdf } from "./statsMath";

/**
 * The distributions a statistics figure can draw besides the normal curve and
 * the schematic skew shape: their probabilities, cumulative probabilities,
 * means, variances and critical values, computed to the four digits the
 * tables print. Mirrors backend App\Support\DistMath, which checks answer
 * keys with the same numbers.
 */

export type DiscreteDist = "binomial" | "poisson" | "geometric" | "hypergeometric" | "negbinomial" | "duniform" | "bernoulli";
export type ContinuousDist = "t" | "chi2" | "f" | "uniform" | "exponential" | "gamma" | "beta" | "lognormal" | "normal";

export const DISCRETE: readonly DiscreteDist[] = ["binomial", "poisson", "geometric", "hypergeometric", "negbinomial", "duniform", "bernoulli"];
export const CONTINUOUS: readonly ContinuousDist[] = ["t", "chi2", "f", "uniform", "exponential", "gamma", "beta", "lognormal"];

export const isDiscrete = (d: StatsDist | undefined): d is DiscreteDist => DISCRETE.includes(d as DiscreteDist);
export const isContinuous = (d: StatsDist | undefined): d is ContinuousDist => CONTINUOUS.includes(d as ContinuousDist) || d === "normal";

// ---- special functions ------------------------------------------------------

const LANCZOS = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];

/** ln Γ(x), x > 0 (Lanczos, g = 7). */
export function lnGamma(x: number): number {
  if (x < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * x)) - lnGamma(1 - x);
  x -= 1;
  let a = LANCZOS[0];
  const t = x + 7.5;
  for (let i = 1; i < 9; i++) a += LANCZOS[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
}

const lnChoose = (n: number, k: number) => lnGamma(n + 1) - lnGamma(k + 1) - lnGamma(n - k + 1);

/** The regularised lower incomplete gamma P(a, x). */
export function gammaP(a: number, x: number): number {
  if (x <= 0) return 0;
  if (x < a + 1) {
    let sum = 1 / a;
    let term = sum;
    for (let n = 1; n < 500; n++) {
      term *= x / (a + n);
      sum += term;
      if (Math.abs(term) < Math.abs(sum) * 1e-15) break;
    }
    return Math.min(1, sum * Math.exp(-x + a * Math.log(x) - lnGamma(a)));
  }
  // Continued fraction for Q(a, x) (Lentz).
  let b = x + 1 - a;
  let c = 1e300;
  let d = 1 / b;
  let h = d;
  for (let i = 1; i < 500; i++) {
    const an = -i * (i - a);
    b += 2;
    d = an * d + b;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    c = b + an / c;
    if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-15) break;
  }
  return Math.max(0, 1 - Math.exp(-x + a * Math.log(x) - lnGamma(a)) * h);
}

function betaCf(x: number, a: number, b: number): number {
  const qab = a + b;
  const qap = a + 1;
  const qam = a - 1;
  let c = 1;
  let d = 1 - (qab * x) / qap;
  if (Math.abs(d) < 1e-300) d = 1e-300;
  d = 1 / d;
  let h = d;
  for (let m = 1; m < 500; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    c = 1 + aa / c;
    if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d;
    if (Math.abs(d) < 1e-300) d = 1e-300;
    c = 1 + aa / c;
    if (Math.abs(c) < 1e-300) c = 1e-300;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < 1e-15) break;
  }
  return h;
}

/** The regularised incomplete beta I_x(a, b). */
export function betaI(x: number, a: number, b: number): number {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const front = Math.exp(lnGamma(a + b) - lnGamma(a) - lnGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2) ? (front * betaCf(x, a, b)) / a : 1 - (front * betaCf(1 - x, b, a)) / b;
}

// ---- parameters ---------------------------------------------------------------

/** Each distribution's parameters with the book's defaults, kept in range. */
export function distParams(dist: StatsDist, p: StatsParams = {}): Required<Pick<StatsParams, "n" | "p" | "lambda" | "df" | "df2" | "a" | "b" | "N" | "K" | "r" | "alpha" | "beta" | "mu" | "sigma">> {
  const num = (v: number | undefined, d: number) => (Number.isFinite(v) ? (v as number) : d);
  const int = (v: number | undefined, d: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(num(v, d))));
  const prob = (v: number | undefined, d: number) => Math.min(0.999, Math.max(0.001, num(v, d)));
  const pos = (v: number | undefined, d: number) => (num(v, d) > 0 ? num(v, d) : d);
  const N = int(p.N, 20, 2, 500);
  const K = int(p.K, 7, 1, N);
  const isDiscreteUniform = dist === "duniform";
  const a = isDiscreteUniform ? Math.round(num(p.a, 1)) : num(p.a, 0);
  const b = isDiscreteUniform ? Math.max(a + 1, Math.round(num(p.b, 6))) : Math.max(a + 1e-6, num(p.b, a + 1));
  return {
    n: int(p.n, dist === "hypergeometric" ? 5 : 10, 1, dist === "hypergeometric" ? N : 200),
    p: prob(p.p, dist === "geometric" ? 0.3 : 0.5),
    lambda: pos(p.lambda, dist === "exponential" ? 1 : 3),
    df: int(p.df, dist === "chi2" ? 5 : dist === "f" ? 5 : 10, 1, 1000),
    df2: int(p.df2, 10, 1, 1000),
    a,
    b,
    N,
    K,
    r: int(p.r, 3, 1, 100),
    alpha: pos(p.alpha, 2),
    beta: pos(p.beta, dist === "beta" ? 5 : 2),
    mu: num(p.mu, 0),
    sigma: pos(p.sigma, 1),
  };
}

// ---- discrete -----------------------------------------------------------------

/** The values X can take: [first, last] (the last may be Infinity). */
export function support(dist: DiscreteDist, params: StatsParams = {}): [number, number] {
  const q = distParams(dist, params);
  switch (dist) {
    case "binomial":
      return [0, q.n];
    case "poisson":
      return [0, Infinity];
    case "geometric":
      return [1, Infinity];
    case "hypergeometric":
      return [Math.max(0, q.n - (q.N - q.K)), Math.min(q.n, q.K)];
    case "negbinomial":
      return [q.r, Infinity];
    case "duniform":
      return [q.a, q.b];
    case "bernoulli":
      return [0, 1];
  }
}

/** P(X = k). */
export function pmf(dist: DiscreteDist, params: StatsParams = {}, k: number): number {
  const q = distParams(dist, params);
  const [lo, hi] = support(dist, params);
  if (!Number.isInteger(k) || k < lo || k > hi) return 0;
  switch (dist) {
    case "binomial":
      return Math.exp(lnChoose(q.n, k) + k * Math.log(q.p) + (q.n - k) * Math.log(1 - q.p));
    case "poisson":
      return Math.exp(k * Math.log(q.lambda) - q.lambda - lnGamma(k + 1));
    case "geometric":
      return (1 - q.p) ** (k - 1) * q.p;
    case "hypergeometric":
      return Math.exp(lnChoose(q.K, k) + lnChoose(q.N - q.K, q.n - k) - lnChoose(q.N, q.n));
    case "negbinomial":
      return Math.exp(lnChoose(k - 1, q.r - 1) + q.r * Math.log(q.p) + (k - q.r) * Math.log(1 - q.p));
    case "duniform":
      return 1 / (q.b - q.a + 1);
    case "bernoulli":
      return k === 1 ? q.p : 1 - q.p;
  }
}

// ---- continuous -----------------------------------------------------------------

export function pdf(dist: ContinuousDist, params: StatsParams = {}, x: number): number {
  const q = distParams(dist, params);
  switch (dist) {
    case "normal":
      return normalPdf(x, q.mu, q.sigma);
    case "t": {
      const v = q.df;
      return Math.exp(lnGamma((v + 1) / 2) - lnGamma(v / 2) - 0.5 * Math.log(v * Math.PI) - ((v + 1) / 2) * Math.log(1 + (x * x) / v));
    }
    case "chi2":
      return x <= 0 ? 0 : Math.exp((q.df / 2 - 1) * Math.log(x) - x / 2 - (q.df / 2) * Math.LN2 - lnGamma(q.df / 2));
    case "f": {
      if (x <= 0) return 0;
      const [d1, d2] = [q.df, q.df2];
      const lnB = lnGamma(d1 / 2) + lnGamma(d2 / 2) - lnGamma((d1 + d2) / 2);
      return Math.exp(0.5 * (d1 * Math.log(d1 * x) + d2 * Math.log(d2) - (d1 + d2) * Math.log(d1 * x + d2)) - Math.log(x) - lnB);
    }
    case "uniform":
      return x < q.a || x > q.b ? 0 : 1 / (q.b - q.a);
    case "exponential":
      return x < 0 ? 0 : q.lambda * Math.exp(-q.lambda * x);
    case "gamma":
      return x <= 0 ? 0 : Math.exp((q.alpha - 1) * Math.log(x) - x / q.beta - lnGamma(q.alpha) - q.alpha * Math.log(q.beta));
    case "beta":
      return x <= 0 || x >= 1 ? 0 : Math.exp((q.alpha - 1) * Math.log(x) + (q.beta - 1) * Math.log(1 - x) - (lnGamma(q.alpha) + lnGamma(q.beta) - lnGamma(q.alpha + q.beta)));
    case "lognormal":
      return x <= 0 ? 0 : normalPdf(Math.log(x), q.mu, q.sigma) / x;
  }
}

/** P(X ≤ x). */
export function cdf(dist: StatsDist, params: StatsParams = {}, x: number): number {
  if (isDiscrete(dist)) {
    const [lo, hi] = support(dist, params);
    const top = Math.min(Math.floor(x), hi);
    if (top < lo) return 0;
    if (top >= hi) return 1;
    let s = 0;
    for (let k = lo; k <= top; k++) s += pmf(dist, params, k);
    return Math.min(1, s);
  }
  const q = distParams(dist, params);
  switch (dist as ContinuousDist) {
    case "normal":
      return normalCdf(x, q.mu, q.sigma);
    case "t": {
      const v = q.df;
      const tail = 0.5 * betaI(v / (v + x * x), v / 2, 0.5);
      return x >= 0 ? 1 - tail : tail;
    }
    case "chi2":
      return gammaP(q.df / 2, Math.max(0, x) / 2);
    case "f":
      return x <= 0 ? 0 : betaI((q.df * x) / (q.df * x + q.df2), q.df / 2, q.df2 / 2);
    case "uniform":
      return Math.min(1, Math.max(0, (x - q.a) / (q.b - q.a)));
    case "exponential":
      return x <= 0 ? 0 : 1 - Math.exp(-q.lambda * x);
    case "gamma":
      return gammaP(q.alpha, Math.max(0, x) / q.beta);
    case "beta":
      return betaI(x, q.alpha, q.beta);
    case "lognormal":
      return x <= 0 ? 0 : normalCdf(Math.log(x), q.mu, q.sigma);
  }
  return NaN;
}

/** The smallest x with P(X ≤ x) ≥ prob (a discrete one is a whole number). */
export function quantile(dist: StatsDist, params: StatsParams = {}, prob: number): number {
  if (isDiscrete(dist)) {
    const [lo, hi] = support(dist, params);
    let s = 0;
    for (let k = lo; k <= Math.min(hi, lo + 10000); k++) {
      s += pmf(dist, params, k);
      if (s >= prob - 1e-12) return k;
    }
    return hi;
  }
  let lo = -1;
  let hi = 1;
  const F = (x: number) => cdf(dist, params, x);
  while (F(lo) > prob && lo > -1e9) lo *= 2;
  while (F(hi) < prob && hi < 1e9) hi *= 2;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (F(mid) < prob) lo = mid;
    else hi = mid;
    if (hi - lo < 1e-10 * Math.max(1, Math.abs(mid))) break;
  }
  return (lo + hi) / 2;
}

/** Mean and variance (null where they do not exist, as t with df ≤ 2). */
export function moments(dist: StatsDist, params: StatsParams = {}): { mean: number | null; variance: number | null } {
  const q = distParams(dist, params);
  const m = (mean: number | null, variance: number | null) => ({ mean, variance });
  switch (dist) {
    case "binomial":
      return m(q.n * q.p, q.n * q.p * (1 - q.p));
    case "poisson":
      return m(q.lambda, q.lambda);
    case "geometric":
      return m(1 / q.p, (1 - q.p) / q.p ** 2);
    case "hypergeometric":
      return m((q.n * q.K) / q.N, q.N > 1 ? ((q.n * q.K) / q.N) * (1 - q.K / q.N) * ((q.N - q.n) / (q.N - 1)) : 0);
    case "negbinomial":
      return m(q.r / q.p, (q.r * (1 - q.p)) / q.p ** 2);
    case "duniform":
      return m((q.a + q.b) / 2, ((q.b - q.a + 1) ** 2 - 1) / 12);
    case "bernoulli":
      return m(q.p, q.p * (1 - q.p));
    case "normal":
      return m(q.mu, q.sigma ** 2);
    case "t":
      return m(q.df > 1 ? 0 : null, q.df > 2 ? q.df / (q.df - 2) : null);
    case "chi2":
      return m(q.df, 2 * q.df);
    case "f":
      return m(
        q.df2 > 2 ? q.df2 / (q.df2 - 2) : null,
        q.df2 > 4 ? (2 * q.df2 ** 2 * (q.df + q.df2 - 2)) / (q.df * (q.df2 - 2) ** 2 * (q.df2 - 4)) : null,
      );
    case "uniform":
      return m((q.a + q.b) / 2, (q.b - q.a) ** 2 / 12);
    case "exponential":
      return m(1 / q.lambda, 1 / q.lambda ** 2);
    case "gamma":
      return m(q.alpha * q.beta, q.alpha * q.beta ** 2);
    case "beta": {
      const s = q.alpha + q.beta;
      return m(q.alpha / s, (q.alpha * q.beta) / (s * s * (s + 1)));
    }
    case "lognormal":
      return m(Math.exp(q.mu + q.sigma ** 2 / 2), (Math.exp(q.sigma ** 2) - 1) * Math.exp(2 * q.mu + q.sigma ** 2));
    default:
      return m(null, null);
  }
}

/**
 * The probability a figure's shading stands for. A discrete distribution's
 * ends count in: "X ≤ 3", "X ≥ 3", "2 ≤ X ≤ 5", the listed k ("X = 2 or 3").
 */
export function shadedProb(dist: StatsDist, params: StatsParams = {}, shade?: StatsShade): number | null {
  if (!shade) return null;
  const { a, b } = shade;
  const F = (x: number) => cdf(dist, params, x);
  const disc = isDiscrete(dist);
  const below = (x: number) => (disc ? F(Math.ceil(x) - 1) : F(x)); // P(X < x)
  switch (shade.mode) {
    case "points":
      return disc && shade.k?.length ? [...new Set(shade.k)].reduce((s, k) => s + pmf(dist, params, k), 0) : null;
    case "left":
      return a !== undefined ? F(a) : null;
    case "right":
      return a !== undefined ? 1 - below(a) : null;
    case "between":
      return a !== undefined && b !== undefined ? Math.max(0, F(Math.max(a, b)) - below(Math.min(a, b))) : null;
    case "tails":
      return a !== undefined && b !== undefined ? F(Math.min(a, b)) + 1 - below(Math.max(a, b)) : null;
  }
}

/** Which tail a critical value is read from: a test's own, else the book's habit for the curve. */
export function criticalSide(dist: StatsDist, shade?: StatsShade): "left" | "right" | "tails" {
  if (shade?.mode === "left" || shade?.mode === "right" || shade?.mode === "tails") return shade.mode;
  return dist === "t" || dist === "normal" ? "tails" : "right";
}

/** The critical value(s) cutting off α: one for a tail, two (α/2 each) for both. */
export function critical(dist: StatsDist, params: StatsParams = {}, level = 0.05, side: "left" | "right" | "tails" = "right"): number[] {
  const alpha = Math.min(0.5, Math.max(0.0001, level));
  if (side === "tails") return [quantile(dist, params, alpha / 2), quantile(dist, params, 1 - alpha / 2)];
  return [quantile(dist, params, side === "left" ? alpha : 1 - alpha)];
}

/** The x range a curve is drawn over: where its density is at least 0.5 % of its peak. */
export function curveRange(dist: ContinuousDist, params: StatsParams = {}): [number, number] {
  const q = distParams(dist, params);
  if (dist === "uniform") {
    const pad = (q.b - q.a) * 0.15;
    return [q.a - pad, q.b + pad];
  }
  if (dist === "beta") return [0, 1];
  let lo = dist === "t" || dist === "normal" ? quantile(dist, params, 0.0005) : 0;
  let hi = quantile(dist, params, 0.9995);
  if (dist === "t") [lo, hi] = [Math.max(lo, -8), Math.min(hi, 8)];
  const n = 400;
  const xs = Array.from({ length: n + 1 }, (_, i) => lo + ((hi - lo) * i) / n);
  const ys = xs.map((x) => pdf(dist, params, x));
  const peak = Math.max(...ys.filter(Number.isFinite));
  const keep = xs.filter((_, i) => ys[i] >= peak * 0.005);
  if (!keep.length) return [lo, hi];
  const first = lo >= 0 && dist !== "t" && dist !== "normal" ? lo : keep[0];
  return [first, keep[keep.length - 1]];
}

/** The k a bar chart shows: the likely ones (P ≥ 0.1 % of the peak), at most 40, always the shaded ones. */
export function barRange(dist: DiscreteDist, params: StatsParams = {}, extra: number[] = []): [number, number] {
  const [lo, hi] = support(dist, params);
  const top = Math.min(hi, lo + 400);
  let peak = 0;
  for (let k = lo; k <= top; k++) peak = Math.max(peak, pmf(dist, params, k));
  let first = lo;
  let last = top;
  while (first < last && pmf(dist, params, first) < peak * 0.001) first++;
  while (last > first && pmf(dist, params, last) < peak * 0.001) last--;
  for (const k of extra) {
    if (Number.isFinite(k) && k >= lo && k <= hi) {
      first = Math.min(first, k);
      last = Math.max(last, k);
    }
  }
  if (last - first > 39) last = first + 39;
  return [first, last];
}
