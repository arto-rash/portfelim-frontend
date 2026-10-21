import { test } from "node:test";
import assert from "node:assert/strict";
import { areaUnder, motionPoints, renderMotion, slopes, valueAt } from "./motion";
import { renderFigure } from "./render";
import type { MotionFigure } from "./types";

const F = (extra: Partial<MotionFigure>): MotionFigure => ({ v: 1, kind: "motion", graph: "v", points: [[0, 0], [4, 8], [10, 8], [12, 0]], ...extra });

test("the distance is the area under a v–t graph", () => {
  const pts = motionPoints(F({}));
  assert.equal(areaUnder(pts, 0, 4), 16); // a triangle: ½ · 4 · 8
  assert.equal(areaUnder(pts, 4, 10), 48); // a rectangle
  assert.equal(areaUnder(pts, 0, 12), 72);
  assert.equal(areaUnder(pts, 2, 5), 20); // 2→4 under the slope (12) plus 4→5 (8)
});

test("slopes are the acceleration (v–t) or speed (s–t); values between points are straight", () => {
  assert.deepEqual(slopes(motionPoints(F({}))), [2, 0, -4]);
  assert.equal(valueAt(motionPoints(F({})), 2), 4);
});

test("points are kept usable: rising time, at most eight, a default when too few", () => {
  assert.deepEqual(motionPoints(F({ points: [[0, 1], [2, 3], [1, 9], [3, 5]] })), [[0, 1], [2, 3], [3, 5]]);
  assert.deepEqual(motionPoints(F({ points: [[0, 1]] })), [[0, 0], [4, 8]]);
});

test("a v–t graph shades its distance and names its axes", () => {
  const { svg } = renderMotion(F({ shade: [0, 4], show: { values: true } }));
  assert.match(svg, /url\(#mo-hatch\)/);
  assert.match(svg, /v, m\/s/);
  assert.match(svg, /t, s/);
  assert.ok(renderFigure(F({ graph: "s" }))!.svg.includes("s, m"));
});
