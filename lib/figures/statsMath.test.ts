import { test } from "node:test";
import assert from "node:assert/strict";
import { classesFor, classesOf, isDiscrete, cumulative, fiveNumbers, mean, median, modes, normalCdf, outliers, regression, sd, shadedNormal, shapeCentres, stemLeaf, variance } from "./statsMath";

const close = (a: number, b: number, eps = 1e-4) => assert.ok(Math.abs(a - b) < eps, `${a} ≈ ${b}`);

// The grade-11 book's own examples ("Qutu-qulp diaqramı", "Statistik göstəricilər").
const SCORES = [13, 9, 18, 15, 14, 21, 7, 10, 11, 20, 5, 18, 37, 16, 17];
const SALARIES = [120, 160, 90, 175, 110, 80, 220, 150, 300, 95];

test("quartiles follow the book: medians of the halves, the median left out", () => {
  assert.deepEqual(fiveNumbers(SCORES), { min: 5, q1: 10, q2: 15, q3: 18, max: 37 });
  assert.deepEqual(fiveNumbers([1, 2, 3, 4, 5, 6, 7, 8]), { min: 1, q1: 2.5, q2: 4.5, q3: 6.5, max: 8 });
  assert.deepEqual(fiveNumbers([4]), { min: 4, q1: 4, q2: 4, q3: 4, max: 4 });
  assert.equal(fiveNumbers([]), null);
});

test("mean, median, mode and σ as the book computes them", () => {
  assert.equal(mean(SALARIES), 150);
  assert.equal(median(SALARIES), 135);
  assert.deepEqual(modes([2, 3, 3, 5, 5, 7]), [3, 5]);
  assert.deepEqual(modes([1, 2, 3]), []); // every value once: no mode
  assert.deepEqual(modes([4, 4, 6, 6]), []); // all equally often: no mode
  close(variance([2, 4, 4, 4, 5, 5, 7, 9]), 4); // population form, σ² = Σ/n
  close(sd([2, 4, 4, 4, 5, 5, 7, 9]), 2);
  close(variance([2, 4, 4, 4, 5, 5, 7, 9], true), 32 / 7);
});

test("outliers lie beyond 1.5·IQR, and the whiskers stop at the last value inside", () => {
  const o = outliers(SCORES)!;
  assert.deepEqual(o.out, [37]); // IQR 8: fences −2 and 30
  assert.equal(o.high, 21);
  assert.equal(o.low, 5);
});

test("classes cover every value once, [a; b)", () => {
  const c = classesOf(SCORES)!;
  assert.equal(c.counts.reduce((s, v) => s + v, 0), SCORES.length);
  assert.ok(c.from <= 5 && c.from + c.width * c.counts.length > 37);
  const edge = classesOf([0, 10, 20, 30, 40, 50, 60])!;
  assert.deepEqual(edge, { from: 0, width: 10, counts: [1, 1, 1, 1, 1, 1, 1] });
  assert.deepEqual(cumulative([2, 3, 5]), [2, 5, 10]);
});

test("stem-and-leaf lists every stem, empty ones too", () => {
  assert.deepEqual(stemLeaf([12, 15, 31, 33, 47])!.rows, [
    { stem: 1, leaves: [2, 5] },
    { stem: 2, leaves: [] },
    { stem: 3, leaves: [1, 3] },
    { stem: 4, leaves: [7] },
  ]);
  const dec = stemLeaf([4.7, 5.1, 5.3])!;
  assert.equal(dec.unit, 0.1);
  assert.deepEqual(dec.rows, [{ stem: 4, leaves: [7] }, { stem: 5, leaves: [1, 3] }]);
});

test("a straight line through points has r = 1", () => {
  const r = regression([[1, 3], [2, 5], [3, 7]])!;
  close(r.b, 2);
  close(r.a, 1);
  close(r.r, 1);
});

test("the normal curve's areas match the 68–95–99.7 rule", () => {
  close(normalCdf(1) - normalCdf(-1), 0.6827);
  close(normalCdf(2) - normalCdf(-2), 0.9545);
  close(normalCdf(3) - normalCdf(-3), 0.9973);
  close(shadedNormal({ mu: 100, sigma: 15 }, { mode: "right", a: 130 })!, 0.02275);
  close(shadedNormal({ mu: 0, sigma: 1 }, { mode: "tails", a: -1.96, b: 1.96 })!, 0.05);
});

test("skewed shapes put mean, median and mode in the book's order", () => {
  const right = shapeCentres("right");
  assert.ok(right.mode < right.median && right.median < right.mean);
  const left = shapeCentres("left");
  assert.ok(left.mean < left.median && left.median < left.mode);
  const sym = shapeCentres("symmetric");
  close(sym.mean, 0, 0.01);
  close(sym.median, 0, 0.01);
});

test("whole numbers with few values are counted value by value", () => {
  assert.deepEqual(classesFor({ data: [1, 1, 2, 4, 4, 4] }), { from: 0.5, width: 1, counts: [2, 1, 0, 3] });
  assert.equal(isDiscrete([1.5, 2, 3]), false);
  assert.notEqual(classesFor({ data: [5, 95, 40, 60] })!.width, 1); // a wide spread is grouped
});
