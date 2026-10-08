import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluate, generalPosition, renderConstruction, unbuilt } from "./construction";
import type { ConstructionFigure, ConstructionObject } from "./types";

const ABC: ConstructionObject[] = [
  { id: "A", type: "point", x: 0, y: 0 },
  { id: "B", type: "point", x: 6, y: 0 },
  { id: "C", type: "point", x: 1, y: 4 },
];
const at = (values: Map<string, unknown>, id: string) => {
  const v = values.get(id) as { kind: string; x: number; y: number } | undefined;
  return v?.kind === "pt" ? [Math.round(v.x * 1000) / 1000, Math.round(v.y * 1000) / 1000] : null;
};

test("derived points sit where geometry says", () => {
  const v = evaluate([
    ...ABC,
    { id: "M", type: "midpoint", refs: ["A", "B"] },
    { id: "AB", type: "segment", refs: ["A", "B"] },
    { id: "H", type: "foot", refs: ["C", "AB"] },
    { id: "G", type: "centroid", refs: ["A", "B", "C"] },
    { id: "O", type: "circumcenter", refs: ["A", "B", "C"] },
    { id: "Hh", type: "orthocenter", refs: ["A", "B", "C"] },
    { id: "Cr", type: "reflection", refs: ["C", "AB"] },
  ]);
  assert.deepEqual(at(v, "M"), [3, 0]);
  assert.deepEqual(at(v, "H"), [1, 0]);
  assert.deepEqual(at(v, "G"), [7 / 3, 4 / 3].map((n) => Math.round(n * 1000) / 1000));
  assert.deepEqual(at(v, "O"), [3, 1.375]);
  // Euler: H = A + B + C − 2O.
  assert.deepEqual(at(v, "Hh"), [1, 1.25]);
  assert.deepEqual(at(v, "Cr"), [1, -4]);
});

test("the incircle touches every side", () => {
  const v = evaluate([...ABC, { id: "w", type: "incircle", refs: ["A", "B", "C"] }]);
  const w = v.get("w") as { c: { x: number; y: number }; r: number };
  const side = (p: number[], q: number[]) => Math.abs((q[0] - p[0]) * (p[1] - w.c.y) - (p[0] - w.c.x) * (q[1] - p[1])) / Math.hypot(q[0] - p[0], q[1] - p[1]);
  for (const [p, q] of [[[0, 0], [6, 0]], [[6, 0], [1, 4]], [[1, 4], [0, 0]]]) assert.ok(Math.abs(side(p, q) - w.r) < 1e-9);
});

test("tangents from a point touch the circle at right angles", () => {
  const v = evaluate([
    { id: "O", type: "point", x: 0, y: 0 },
    { id: "w", type: "circle_r", refs: ["O"], value: 2 },
    { id: "P", type: "point", x: 5, y: 0 },
    { id: "T1", type: "tangent_point", refs: ["P", "w"], value: 0 },
    { id: "T2", type: "tangent_point", refs: ["P", "w"], value: 1 },
  ]);
  for (const id of ["T1", "T2"]) {
    const [x, y] = at(v, id)!;
    assert.ok(Math.abs(Math.hypot(x, y) - 2) < 1e-3);
    assert.ok(Math.abs(x * (x - 5) + y * y) < 1e-3);
  }
  assert.notDeepEqual(at(v, "T1"), at(v, "T2"));
});

test("what cannot be built is undefined, and so is what depends on it", () => {
  const v = evaluate([
    ...ABC,
    { id: "l", type: "line", refs: ["A", "B"] },
    { id: "m", type: "parallel", refs: ["C", "l"] },
    { id: "X", type: "intersection", refs: ["l", "m"] },
    { id: "XC", type: "segment", refs: ["X", "C"] },
    { id: "w", type: "circle_r", refs: ["A"], value: 1 },
    { id: "T", type: "tangent_point", refs: ["A", "w"] },
    { id: "Y", type: "midpoint", refs: ["missing", "A"] },
  ]);
  assert.equal(v.has("X"), false);
  assert.equal(v.has("XC"), false);
  assert.equal(v.has("T"), false);
  assert.equal(v.has("Y"), false);
  assert.equal(v.has("m"), true);
});

test("a glider moves along what it is on", () => {
  const v = evaluate([...ABC, { id: "AB", type: "segment", refs: ["A", "B"] }, { id: "P", type: "glider", refs: ["AB"], value: 0.25 }, { id: "Q", type: "glider", refs: ["AB"], value: 3 }]);
  assert.deepEqual(at(v, "P"), [1.5, 0]);
  assert.deepEqual(at(v, "Q"), [6, 0]); // a segment holds its glider
});

test("a construction renders with every name once", () => {
  const fig: ConstructionFigure = {
    v: 1,
    kind: "construction",
    objects: [
      ...ABC,
      { id: "t", type: "polygon", refs: ["A", "B", "C"] },
      { id: "w", type: "circumcircle", refs: ["A", "B", "C"], label: "ω" },
      { id: "M", type: "midpoint", refs: ["A", "B"] },
      { id: "AB", type: "segment", refs: ["A", "B"], style: { hidden: true } },
      { id: "H", type: "foot", refs: ["C", "AB"] },
      { id: "CH", type: "segment", refs: ["C", "H"], style: { dashed: true } },
      { id: "r", type: "right_mark", refs: ["C", "H", "B"] },
      { id: "k", type: "ticks", refs: ["A", "M"] },
      { id: "k2", type: "ticks", refs: ["M", "B"] },
      { id: "a", type: "angle_mark", refs: ["B", "A", "C"], label: "α" },
    ],
  };
  const { svg } = renderConstruction(fig);
  for (const name of ["A", "B", "C", "M", "H", "ω", "α"]) assert.equal(svg.split(`>${name}</text>`).length - 1, 2, name); // halo + text
  assert.ok(svg.includes('stroke-dasharray="6 4"'));
  assert.ok(!svg.includes("NaN"));
});

test("a special position is nudged into a general one", () => {
  // A straight above the middle of BC: the foot of the altitude is the midpoint, and HM has no length.
  const fig: ConstructionFigure = {
    v: 1,
    kind: "construction",
    objects: [
      { id: "A", type: "point", x: 0, y: 5 },
      { id: "B", type: "point", x: -4, y: -2 },
      { id: "C", type: "point", x: 4, y: -2 },
      { id: "BC", type: "segment", refs: ["B", "C"] },
      { id: "H", type: "foot", refs: ["A", "BC"] },
      { id: "M", type: "midpoint", refs: ["B", "C"] },
      { id: "HM", type: "segment", refs: ["H", "M"] },
    ],
  };
  assert.equal(unbuilt(fig)?.id, "HM");
  const fixed = generalPosition(fig)!;
  assert.equal(unbuilt(fixed), null);
  for (const o of fixed.objects.filter((o) => o.type === "point")) {
    const was = fig.objects.find((p) => p.id === o.id)!;
    assert.ok(Math.hypot(o.x! - was.x!, o.y! - was.y!) < 2.5, "a small nudge");
  }
  assert.equal(generalPosition({ ...fig, objects: [...fig.objects.slice(0, 3), { id: "X", type: "midpoint", refs: ["A", "A"] }, { id: "XA", type: "segment", refs: ["X", "A"] }] }), null);
});
