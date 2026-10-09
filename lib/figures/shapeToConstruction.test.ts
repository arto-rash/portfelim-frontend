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
