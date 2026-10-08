import { test } from "node:test";
import assert from "node:assert/strict";
import { compile } from "./expr";
import { autoView, graphLayout, landmarks, renderGraph, sampleCurve } from "./graph";
import type { GraphFigure } from "./types";

const quad: GraphFigure = { v: 1, kind: "graph", functions: [{ expr: "x^2-4x+3" }] };

test("landmarks: roots and the vertex, and no root at a pole", () => {
  const marks = landmarks(compile("x^2-4x+3")).sort((a, b) => a - b);
  assert.equal(marks.length, 3);
  [1, 2, 3].forEach((want, i) => assert.ok(Math.abs(marks[i] - want) < 0.06, `${marks[i]} ≈ ${want}`));
  assert.deepEqual(landmarks(compile("1/x")), []);
  assert.deepEqual(landmarks(compile("1/(x-1)+2")).map((x) => Math.round(x * 10) / 10), [0.5]);
});

test("the automatic window shows the roots, the vertex and the origin", () => {
  const v = autoView(quad);
  assert.ok(v.xmin < 0 && v.xmax > 3 && v.ymin < -1 && v.ymax > 3);
});

test("a point lands on the right pixel", () => {
  const layout = graphLayout({ ...quad, view: { xmin: -2, xmax: 6, ymin: -2, ymax: 4 } });
  const [x0, y0] = layout.px(0, 0);
  const [xr, yr] = layout.px(1, 0);
  assert.equal(y0, yr); // a root sits on the x-axis
  assert.ok(xr > x0);
  const [ux, uy] = layout.unpx(...layout.px(2.5, -1));
  assert.ok(Math.abs(ux - 2.5) < 1e-9 && Math.abs(uy + 1) < 1e-9);
});

test("curves break at asymptotes instead of joining across them", () => {
  const layout = graphLayout({ v: 1, kind: "graph", functions: [{ expr: "1/x" }], view: { xmin: -4, xmax: 4, ymin: -4, ymax: 4 } });
  assert.equal(sampleCurve(compile("1/x"), layout).length, 2);
  assert.equal(sampleCurve(compile("x^2"), layout).length, 1);
});

test("the SVG is clean: no NaN, the same every time, labels escaped", () => {
  const spec: GraphFigure = { ...quad, points: [{ x: 2, y: -1, label: "<T>" }], functions: [{ expr: "x^2-4x+3", label: "f(x)=x^2" }] };
  const a = renderGraph(spec).svg;
  assert.ok(!a.includes("NaN") && !a.includes("Infinity"));
  assert.equal(a, renderGraph(spec).svg);
  assert.ok(a.includes("&lt;T&gt;") && !a.includes("<T>"));
  assert.ok(a.includes("x²"));
});

test("the window includes where two curves cross", () => {
  const v = autoView({ v: 1, kind: "graph", functions: [{ expr: "x^2" }, { expr: "3x" }] });
  assert.ok(v.xmax > 3 && v.ymax > 9, JSON.stringify(v));
});
