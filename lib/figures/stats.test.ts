import { test } from "node:test";
import assert from "node:assert/strict";
import { renderFigure } from "./render";
import { renderStats } from "./stats";
import type { StatsFigure } from "./types";

const F = (extra: Partial<StatsFigure>): StatsFigure => ({ v: 1, kind: "stats", plot: "histogram", ...extra });
const SCORES = [13, 9, 18, 15, 14, 21, 7, 10, 11, 20, 5, 18, 37, 16, 17];
const texts = (svg: string) => [...svg.matchAll(/<text [^>]*fill="(?!none)[^"]*"[^>]*>([^<]*)/g)].map((m) => m[1]);

test("a histogram draws one bar per class, and only the numbers asked for", () => {
  const plain = renderStats(F({ freq: { from: 140, width: 10, counts: [3, 7, 13, 9, 4] } }))!;
  assert.equal((plain.svg.match(/url\(#st-hatch\)" stroke/g) ?? []).length, 5);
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
