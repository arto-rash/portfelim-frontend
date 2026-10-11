import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluate, measure } from "./construction";
import { shapeObjects, shapeToConstruction } from "./shapeToConstruction";

test("a placed 3-4-5 right triangle measures 3, 4, 5 and marks its right angle", () => {
  const objects = shapeObjects({ v: 1, kind: "shape", shape: "right_triangle", dims: { a: 3, b: 4 } }, 10, 10);
  const values = evaluate(objects);
  const lengths = objects.filter((o) => o.type === "segment").map((o) => Math.round(measure(o, values)!.value * 1000) / 1000).sort();
  assert.deepEqual(lengths, [3, 4, 5]);
  const mark = objects.find((o) => o.type === "right_mark")!;
  assert.equal(Math.round(measure(mark, values)!.value), 90);
});

test("names avoid the ones already taken", () => {
  const objects = shapeObjects({ v: 1, kind: "shape", shape: "square", dims: { a: 2 } }, 0, 0, [{ id: "A", type: "point", x: 0, y: 0 }]);
  const names = objects.filter((o) => o.type === "point").map((o) => o.id);
  assert.ok(!names.includes("A"));
  assert.equal(new Set(names).size, 4);
});

test("an impossible triangle is placed repaired, a circle as centre and radius", () => {
  const tri = shapeObjects({ v: 1, kind: "shape", shape: "triangle", dims: { a: 2, b: 2, c: 10 } }, 0, 0);
  assert.equal(tri.filter((o) => o.type === "point").length, 3);
  const circle = shapeToConstruction({ v: 1, kind: "shape", shape: "circle", dims: { r: 4 }, sides: ["r"] });
  assert.equal(circle.objects[1].type, "circle_r");
  assert.equal(circle.objects[1].value, 4);
  assert.equal(circle.objects[1].label, "r");
});

test("a shape's height comes along: foot, dashed segment with its label, right angle; a height that is a side labels it", () => {
  const obtuse = shapeObjects({ v: 1, kind: "shape", shape: "triangle", dims: { c: 10, b: Math.hypot(13.5, 6), a: Math.hypot(3.5, 6) }, sides: ["10 m", "", "", "h"], show: { height: true } }, 0, 0);
  const foot = obtuse.find((o) => o.type === "foot")!;
  assert.deepEqual(foot.refs, ["C", "AB"]);
  const h = obtuse.find((o) => o.id === `h_${foot.id}`)!;
  assert.equal(h.label, "h");
  assert.equal(h.style?.dashed, true);
  // The square at the foot opens toward B, the corner the base is extended from.
  assert.deepEqual(obtuse.find((o) => o.type === "right_mark")!.refs, ["C", foot.id, "B"]);

  const right = shapeObjects({ v: 1, kind: "shape", shape: "triangle", dims: { c: 12, a: 5, b: 13 }, sides: ["12 sm", "", "", "h"], show: { height: true } }, 0, 0);
  assert.equal(right.find((o) => o.type === "foot"), undefined);
  assert.equal(right.find((o) => o.id === "BC")!.label, "h");
  assert.deepEqual(right.find((o) => o.type === "right_mark")!.refs, ["A", "B", "C"]);
});
