import { test } from "node:test";
import assert from "node:assert/strict";
import { angleValue, renderShape, repairShape, shapeHeight, shapePoints } from "./shape";
import { rightMarkPath, rightMarkSize } from "./svg";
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



/** The corner points of a right-angle square path "Mx yLx yLx y". */
const corners = (d: string) => d.replace(/^M/, "").split("L").map((p) => p.trim().split(/\s+/).map(Number));
const dashedPaths = (svg: string) => [...svg.matchAll(/<path d="([^"]+)"[^>]*stroke-dasharray/g)].map((m) => m[1]);

test("a right angle's square is sized to the shorter arm and sits inside the angle", () => {
  assert.equal(rightMarkSize(40), 6);
  assert.equal(rightMarkSize(75), 9);
  assert.equal(rightMarkSize(400), 12);
  // A corner at the origin with arms along +x (long) and −y (short, 50 px): 6 px, in the quadrant between them.
  const [p1, mid, p2] = corners(rightMarkPath([0, 0], [300, 0], [0, -50]));
  assert.deepEqual(p1, [6, 0]);
  assert.deepEqual(mid, [6, -6]);
  assert.deepEqual(p2, [0, -6]);
  assert.equal(rightMarkPath([0, 0], [0, 0], [0, 10]), "");
});

test("a height whose foot falls past the base extends the base to it, the square at the foot", () => {
  // Base AB 10 m, C far right above, beyond B: an obtuse triangle (as in a teacher's screenshot).
  const fig: ShapeFigure = { ...S("triangle"), dims: { c: 10, b: Math.hypot(13.5, 6), a: Math.hypot(3.5, 6) }, sides: ["10 m", "", "", "h"], show: { height: true } };
  const h = shapeHeight(fig, shapePoints(fig)!)!;
  assert.ok(h.t > 1);
  assert.equal(h.near, 1);
  assert.equal(h.side, null);
  const svg = renderShape(fig)!.svg;
  const dashed = dashedPaths(svg)[0];
  // Two dashed pieces: the height and the base's extension from B to the foot.
  assert.equal(dashed.split("M").filter(Boolean).length, 2);
  // The square sits at the foot, between the extension (toward B, to the left) and the height (up).
  const solid = [...svg.matchAll(/<path d="(M[^"]+)" stroke="#1f2937" stroke-width="1.3" fill="none"\/>/g)].map((m) => m[1]);
  const square = solid.find((d) => corners(d).length === 3)!;
  const [q1, qm, q2] = corners(square);
  const footX = q1[0] > q2[0] ? q1[0] : q2[0];
  assert.ok(qm[0] < footX, "the square opens toward B, not into empty space past the foot");
  assert.ok(Math.hypot(q1[0] - qm[0], q1[1] - qm[1]) <= 12.01);
});

test("a height inside the base gets a small square on the inner side", () => {
  const fig: ShapeFigure = { ...S("triangle"), dims: { a: 6, b: 5, c: 7 }, show: { height: true } };
  const h = shapeHeight(fig, shapePoints(fig)!)!;
  assert.ok(h.t > 0 && h.t < 1);
  assert.equal(h.near, null);
  assert.equal(dashedPaths(renderShape(fig)!.svg)[0].split("M").filter(Boolean).length, 1);
});

test("a height that is a side is not drawn again: the side carries its label", () => {
  // C straight above B: BC is the height to AB.
  const fig: ShapeFigure = { ...S("triangle"), dims: { c: 12, a: 5, b: 13 }, sides: ["12 sm", "", "", "h"], show: { height: true } };
  const h = shapeHeight(fig, shapePoints(fig)!)!;
  assert.equal(h.side, 1);
  const svg = renderShape(fig)!.svg;
  assert.equal(dashedPaths(svg).length, 0);
  assert.match(svg, />h</);
  assert.match(svg, />12 sm</);
});

test("a right triangle's height goes from the right angle to the hypotenuse", () => {
  const fig: ShapeFigure = { ...S("right_triangle"), dims: { a: 3, b: 4 }, sides: ["c", "a", "b", "h_c"], angles: ["", "", "90°"], show: { height: true } };
  const h = shapeHeight(fig, shapePoints(fig)!)!;
  assert.equal(h.top, 2);
  assert.deepEqual(h.base, [0, 1]);
  assert.ok(h.t > 0 && h.t < 1);
  const svg = renderShape(fig)!.svg;
  assert.equal(dashedPaths(svg).length, 1);
  assert.match(svg, /h<tspan|hc|h₍|>h/);
});
