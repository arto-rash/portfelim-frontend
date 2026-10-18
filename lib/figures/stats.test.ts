import { test } from "node:test";
import assert from "node:assert/strict";
import { renderFigure } from "./render";
import { renderStats } from "./stats";
import { shapeCentres, shapeRange, skewPlacement } from "./statsMath";
import type { StatsFigure } from "./types";

const F = (extra: Partial<StatsFigure>): StatsFigure => ({ v: 1, kind: "stats", plot: "histogram", ...extra });
const SCORES = [13, 9, 18, 15, 14, 21, 7, 10, 11, 20, 5, 18, 37, 16, 17];
const texts = (svg: string) => [...svg.matchAll(/<text [^>]*fill="(?!none)[^"]*"[^>]*>([^<]*)/g)].map((m) => m[1]);

test("a histogram draws one bar per class, and only the numbers asked for", () => {
  const plain = renderStats(F({ freq: { from: 140, width: 10, counts: [3, 7, 13, 9, 4] } }))!;
  assert.equal((plain.svg.match(/url\(#f[a-z0-9]*bars\)" stroke/g) ?? []).length, 5);
  assert.ok(!texts(plain.svg).includes("13")); // the tallest bar's count is the student's to read
  const valued = renderStats(F({ freq: { from: 140, width: 10, counts: [3, 7, 13, 9, 4] }, show: { values: true } }))!;
  assert.ok(texts(valued.svg).includes("13"));
});

test("a box plot uses the book's quartiles and labels them only when asked", () => {
  const quiet = renderStats(F({ plot: "box", data: SCORES }))!;
  assert.ok(!texts(quiet.svg).includes("18"));
  const told = renderStats(F({ plot: "box", data: SCORES, show: { quartiles: true } }))!;
  for (const v of ["5", "10", "15", "18", "37"]) assert.ok(texts(told.svg).includes(v), v);
  // With outliers on, 37 is a dot and the whisker stops at 21.
  const out = renderStats(F({ plot: "box", data: SCORES, show: { outliers: true } }))!;
  assert.equal((out.svg.match(/<circle /g) ?? []).length, 1);
});

test("several groups stack their boxes, each named", () => {
  const r = renderStats(F({ plot: "box", groups: [{ label: "9A", data: SCORES }, { label: "9B", data: [8, 12, 30] }] }))!;
  assert.ok(texts(r.svg).includes("9A") && texts(r.svg).includes("9B"));
  assert.ok(r.height > renderStats(F({ plot: "box", data: SCORES }))!.height);
});

test("a normal curve names the shaded edges and writes the area only when asked", () => {
  const fig = F({ plot: "dist", dist: "normal", params: { mu: 70, sigma: 8 }, shade: { mode: "between", a: 62, b: 86 } });
  const quiet = renderStats(fig)!;
  assert.ok(texts(quiet.svg).includes("62") && texts(quiet.svg).includes("86"));
  assert.ok(!quiet.svg.includes("81.86%"));
  assert.ok(renderStats({ ...fig, show: { area: true } })!.svg.includes("81.86%"));
  // Two tails: each tail's own area.
  const tails = renderStats(F({ plot: "dist", dist: "normal", axis: "z", shade: { mode: "tails", a: -1.96, b: 1.96 }, show: { area: true } }))!;
  assert.equal(texts(tails.svg).filter((t) => t === "2.5%").length, 2);
});

test("the 68–95–99.7 picture carries the book's band percentages", () => {
  const r = renderStats(F({ plot: "dist", dist: "normal", params: { mu: 100, sigma: 15 }, show: { rule: true } }))!;
  for (const p of ["34%", "13.5%", "2.35%"]) assert.ok(texts(r.svg).includes(p), p);
});

test("a skewed shape marks Mo, Me and x̄ only when asked", () => {
  const plain = renderStats(F({ plot: "dist", dist: "skew", params: { shape: "right" } }))!;
  assert.ok(!texts(plain.svg).includes("Mo"));
  const marked = renderStats(F({ plot: "dist", dist: "skew", params: { shape: "right" }, show: { mean: true, median: true, mode: true } }))!;
  for (const m of ["Mo", "Me", "x̄"]) assert.ok(texts(marked.svg).includes(m), m);
});

test("pie, dot, stem and scatter draw; empty figures draw nothing", () => {
  const pie = renderStats(F({ plot: "pie", cats: [{ label: "A", value: 1 }, { label: "B", value: 3 }], show: { percents: true } }))!;
  assert.ok(texts(pie.svg).includes("25%") && texts(pie.svg).includes("75%"));
  assert.equal((renderStats(F({ plot: "dot", data: [1, 2, 2, 3] }))!.svg.match(/<circle /g) ?? []).length, 4);
  assert.ok(texts(renderStats(F({ plot: "stem", data: [12, 15, 47] }))!.svg).includes("1 | 2 = 12"));
  const sc = renderStats(F({ plot: "scatter", xy: [[1, 3], [2, 5], [3, 7]], show: { trend: true, values: true } }))!;
  assert.ok(texts(sc.svg).includes("r = 1.00"));
  assert.equal(renderStats(F({ plot: "histogram" })), null);
  assert.equal(renderStats(F({ plot: "pie", cats: [] })), null);
  assert.ok(renderFigure(F({ plot: "box", data: SCORES })));
});

test("a curve never names a y axis it does not have", () => {
  const normal = renderStats(F({ plot: "dist", dist: "normal", params: { mu: 70, sigma: 5 }, xlabel: "Qiymət", ylabel: "Tezlik" }))!;
  assert.ok(texts(normal.svg).includes("Qiymət"));
  assert.ok(!texts(normal.svg).includes("Tezlik"));
});

test("a skewed shape fills its box, leans as strongly as asked, and writes the teacher's numbers", () => {
  const path = (svg: string) => [...svg.matchAll(/<path d="M([\d.]+) ([\d.]+)((?:L[\d.]+ [\d.]+)+)" fill="none"/g)][0];
  const curve = path(renderStats(F({ plot: "dist", dist: "skew", params: { shape: "right" } }))!.svg)!;
  const xs = [...curve[3].matchAll(/L([\d.]+) ([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  const peakX = xs.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
  // The hump sits left of centre with the long tail to the right, and no long flat run before it.
  assert.ok(peakX > 80 && peakX < 240, `peak at ${peakX}`);

  const weak = shapeCentres("right", "weak");
  const strong = shapeCentres("right", "strong");
  const gap = (c: { mean: number; mode: number }, w: number) => (c.mean - c.mode) / w;
  const [wl, wh] = shapeRange("right", "weak");
  const [sl, sh] = shapeRange("right", "strong");
  assert.ok(gap(strong, sh - sl) > gap(weak, wh - wl), "strong leans further than weak");

  const marked = renderStats(F({ plot: "dist", dist: "skew", params: { shape: "right", at: { mode: 40, mean: 50 } } }))!;
  assert.ok(texts(marked.svg).includes("Mo = 40"));
  assert.ok(texts(marked.svg).includes("x̄ = 50"));
  assert.ok(!texts(marked.svg).some((s) => s.startsWith("Me")), "the median is the student's to find");
});

test("Mo, Me, x̄ decide the lean and stand at their own numbers", () => {
  const left = skewPlacement({ shape: "right", at: { mode: 5, median: 3, mean: 2 } });
  assert.ok(left?.ok && left.dir === "left", "x̄ < Me < Mo leans left, whatever the chip said");
  const right = skewPlacement({ at: { mode: 40, mean: 50 } });
  assert.ok(right?.ok && right.dir === "right" && Math.abs(right.toX(shapeCentres("right").mode) - 40) < 0.5);
  assert.equal(skewPlacement({ at: { mode: 5, median: 6, mean: 2 } })?.ok, false, "Me outside Mo…x̄ is no single-humped shape");
  assert.equal(skewPlacement({ at: { mode: 5 } }), null);

  const svg = renderStats(F({ plot: "dist", dist: "skew", params: { shape: "right", at: { mode: 5, median: 3, mean: 2 } } }))!.svg;
  for (const s of ["x̄ = 2", "Me = 3", "Mo = 5", "0", "10"]) assert.ok(texts(svg).includes(s), s);
});

test("the normal curve's mean line carries no μ at the top", () => {
  const svg = renderStats(F({ plot: "dist", dist: "normal", params: { mu: 0, sigma: 1 }, show: { mean: true } }))!.svg;
  assert.ok(!texts(svg).includes("μ"));
});

test("release 2: a binomial's bars, its shaded k and the printed probabilities", () => {
  const r = renderStats(F({ plot: "dist", dist: "binomial", params: { n: 10, p: 0.5 }, shade: { mode: "points", k: [3] }, show: { values: true, area: true } }))!;
  assert.ok(r);
  assert.equal((r.svg.match(/<rect [^>]*url\(#st-hatch\)/g) ?? []).length, 1, "one shaded bar");
  const t = texts(r.svg);
  assert.ok(t.includes("0.1172") && t.includes("P = 0.1172"));
  // Unasked numbers stay off.
  assert.ok(!texts(renderStats(F({ plot: "dist", dist: "binomial", params: { n: 10, p: 0.5 } }))!.svg).includes("0.1172"));
});

test("a normal curve's critical values are z only when it is the standard one", () => {
  const z = texts(renderStats(F({ plot: "dist", dist: "normal", show: { critical: true } }))!.svg);
  assert.ok(z.includes("z = 1.96") || z.includes("z = −1.96"), z.join(" | "));
  const x = texts(renderStats(F({ plot: "dist", dist: "normal", params: { mu: 70, sigma: 10 }, show: { critical: true } }))!.svg);
  assert.ok(x.includes("x = 89.6"), x.join(" | "));
  assert.ok(!x.some((t) => t.startsWith("z =")));
});

test("release 2: critical values, the overlay legend and the step CDF", () => {
  const t = texts(renderStats(F({ plot: "dist", dist: "t", params: { df: 10 }, show: { critical: true, area: true } }))!.svg);
  assert.ok(t.includes("t = 2.228") && t.includes("t = −2.228"));
  assert.equal(t.filter((s) => s === "2.5%").length, 2, "each tail its own share");
  const chi = texts(renderStats(F({ plot: "dist", dist: "chi2", params: { df: 5 }, show: { critical: true, area: true } }))!.svg);
  assert.ok(chi.includes("χ² = 11.07") && chi.includes("5%"));
  const over = texts(renderStats(F({ plot: "dist", dist: "t", params: { df: 3 }, overlay: [{ dist: "normal" }] }))!.svg);
  assert.ok(over.includes("t(3)") && over.includes("N(0; 1)"));
  const step = renderStats(F({ plot: "dist", dist: "poisson", params: { lambda: 3 }, cumulative: true }))!.svg;
  assert.ok((step.match(/fill="#fff"/g) ?? []).length > 5, "open circles at each step's end");
  // Every new distribution draws something.
  for (const dist of ["geometric", "hypergeometric", "negbinomial", "duniform", "bernoulli", "f", "uniform", "exponential", "gamma", "beta", "lognormal"] as const) {
    assert.ok(renderStats(F({ plot: "dist", dist })), dist);
  }
});

test("a pie writes its numbers, shares or angles as asked, in each slice's own colour and pattern", () => {
  const cats = [{ label: "A", value: 3, color: "teal" as const, pattern: "dots" as const }, { label: "B", value: 5 }, { label: "C", value: 2 }];
  assert.deepEqual(texts(renderStats(F({ plot: "pie", cats, show: { values: true } }))!.svg).slice(0, 3), ["3", "5", "2"]);
  assert.ok(texts(renderStats(F({ plot: "pie", cats, show: { degrees: true } }))!.svg).includes("108°"));
  assert.ok(texts(renderStats(F({ plot: "pie", cats, show: { values: true, percents: true } }))!.svg).includes("3 · 30%"));
  const svg = renderStats(F({ plot: "pie", cats }))!.svg;
  assert.ok(svg.includes('fill="#ccfbf1"') && svg.includes("<circle cx=\"3.5\""), "teal with dots");
});
