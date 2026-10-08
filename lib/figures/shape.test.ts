import { test } from "node:test";
import assert from "node:assert/strict";
import { angleValue, repairShape, shapePoints } from "./shape";
import type { ShapeFigure } from "./types";

const angles = (f: ShapeFigure) => {
  const p = shapePoints(f);
  if (!p) return null;
  return p.map((v, i) => {
    const a = p[(i + p.length - 1) % p.length];
    const c = p[(i + 1) % p.length];
    const u = [a[0] - v[0], a[1] - v[1]];
    const w = [c[0] - v[0], c[1] - v[1]];
    return Math.round((Math.acos((u[0] * w[0] + u[1] * w[1]) / Math.hypot(u[0], u[1]) / Math.hypot(w[0], w[1])) * 180) / Math.PI);
  });
};
const S = (shape: ShapeFigure["shape"], extra: Partial<ShapeFigure> = {}): ShapeFigure => ({ v: 1, kind: "shape", shape, ...extra });

test("an angle is a number, a name is a label", () => {
  assert.equal(angleValue("60°"), 60);
  assert.equal(angleValue("α = 40°"), 40);
  assert.equal(angleValue("72,5"), 72.5);
  assert.equal(angleValue("α"), null);
  assert.equal(angleValue("?"), null);
  assert.equal(angleValue("200°"), null);
});

test("written angles build the triangle", () => {
  assert.deepEqual(angles(S("triangle", { angles: ["50°", "70°"] })), [50, 70, 60]);
  assert.equal(angles(S("triangle", { angles: ["60°"] }))![0], 60);
  assert.equal(angles(S("triangle", { angles: ["", "100"] }))![1], 100);
  // Impossible angles are scaled back, never refused: the drawing stays a triangle.
  assert.equal(angles(S("triangle", { angles: ["100°", "90°"] }))!.length, 3);
});

test("other shapes take their angles too", () => {
  assert.deepEqual(angles(S("right_triangle", { angles: ["30°"] })), [30, 60, 90]);
  assert.deepEqual(angles(S("parallelogram", { angles: ["45°"] })), [45, 135, 45, 135]);
  assert.deepEqual(angles(S("trapezoid", { angles: ["60°"] })), [60, 60, 120, 120]);
});

test("the editor fixes the others, keeping what was just changed", () => {
  const f = repairShape(S("triangle", { dims: { a: 12, b: 5, c: 7 } }), { side: "a" });
  assert.equal(f.dims!.a, 12);
  assert.ok(f.dims!.b! + f.dims!.c! > 12);
  const g = repairShape(S("triangle", { angles: ["90°", "100°"] }), { angle: 1 });
  assert.equal(g.angles![1], "100°");
  assert.equal(g.angles![0], "60°"); // the third angle keeps a readable 20°
  // A possible pair is never touched.
  assert.deepEqual(repairShape(S("triangle", { angles: ["80°", "85°"] }), { angle: 1 }).angles, ["80°", "85°"]);
});
