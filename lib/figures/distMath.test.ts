import { test } from "node:test";
import assert from "node:assert/strict";
import { barRange, cdf, critical, curveRange, moments, pmf, quantile, shadedProb } from "./distMath";

const close = (a: number, b: number, eps = 5e-4) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);

test("discrete probabilities as the tables print them", () => {
  close(pmf("binomial", { n: 10, p: 0.5 }, 3), 0.1172);
  close(cdf("binomial", { n: 10, p: 0.3 }, 2), 0.3828);
  close(pmf("poisson", { lambda: 3 }, 2), 0.224);
  close(cdf("poisson", { lambda: 3 }, 2), 0.4232);
  close(pmf("geometric", { p: 0.2 }, 3), 0.128);
  close(pmf("hypergeometric", { N: 20, K: 7, n: 5 }, 2), 0.3874);
  close(pmf("negbinomial", { r: 3, p: 0.5 }, 5), 0.1875);
  close(pmf("duniform", { a: 1, b: 6 }, 4), 1 / 6);
  close(pmf("bernoulli", { p: 0.3 }, 1), 0.3);
  // Every distribution sums to 1.
  for (const [d, p] of [["binomial", { n: 12, p: 0.4 }], ["poisson", { lambda: 4 }], ["hypergeometric", { N: 30, K: 10, n: 8 }]] as const) {
    let s = 0;
    for (let k = 0; k <= 60; k++) s += pmf(d, p, k);
    close(s, 1, 1e-9);
  }
});

test("continuous distributions: the critical values of the tables", () => {
  close(quantile("t", { df: 10 }, 0.975), 2.228);
  close(quantile("t", { df: 1 }, 0.975), 12.706, 2e-3);
  close(quantile("chi2", { df: 5 }, 0.95), 11.07, 1e-3);
  close(quantile("chi2", { df: 10 }, 0.05), 3.94, 1e-3);
  close(quantile("f", { df: 5, df2: 10 }, 0.95), 3.326, 1e-3);
  close(cdf("exponential", { lambda: 0.5 }, 2), 0.6321);
  close(cdf("gamma", { alpha: 2, beta: 2 }, 4), 0.594);
  close(cdf("beta", { alpha: 2, beta: 5 }, 0.3), 0.5798);
  close(cdf("lognormal", { mu: 0, sigma: 1 }, 1), 0.5);
  close(cdf("uniform", { a: 2, b: 6 }, 3), 0.25);
  assert.deepEqual(critical("t", { df: 10 }, 0.05, "tails").map((v) => Math.round(v * 1000) / 1000), [-2.228, 2.228]);
});

test("shaded probabilities count the ends of a discrete range in", () => {
  const p = { n: 10, p: 0.5 };
  close(shadedProb("binomial", p, { mode: "points", k: [3] })!, 0.1172);
  close(shadedProb("binomial", p, { mode: "left", a: 3 })!, 0.1719);
  close(shadedProb("binomial", p, { mode: "right", a: 8 })!, 0.0547);
  close(shadedProb("binomial", p, { mode: "between", a: 4, b: 6 })!, 0.6562);
  close(shadedProb("t", { df: 10 }, { mode: "tails", a: -2.228, b: 2.228 })!, 0.05);
  close(shadedProb("chi2", { df: 5 }, { mode: "right", a: 11.07 })!, 0.05);
});

test("moments and drawing ranges", () => {
  assert.deepEqual(moments("binomial", { n: 10, p: 0.3 }), { mean: 3, variance: 2.0999999999999996 });
  assert.equal(moments("t", { df: 2 }).variance, null);
  const [lo, hi] = barRange("poisson", { lambda: 3 });
  assert.ok(lo === 0 && hi >= 10 && hi - lo <= 39);
  assert.deepEqual(barRange("binomial", { n: 100, p: 0.5 }, [5]).map((v) => v >= 0), [true, true]);
  const [a, b] = curveRange("chi2", { df: 5 });
  assert.ok(a === 0 && b > 15 && b < 30);
});
