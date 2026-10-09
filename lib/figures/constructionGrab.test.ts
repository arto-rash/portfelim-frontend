import { test } from "node:test";
import assert from "node:assert/strict";
import { CONSTRUCTION_SIZE, bodyShape, constructionLayout, evaluate } from "./construction";
import { dragTo, grabAt, snapTip } from "./constructionGrab";
import { buildScene, SCENE_DEFAULTS } from "./physicsScene";
import type { ConstructionFigure, ConstructionObject } from "./types";

const { width, height } = CONSTRUCTION_SIZE;
const fig = (objects: ConstructionObject[]): ConstructionFigure => ({ v: 1, kind: "construction", objects });
const grab = (f: ConstructionFigure, at: { x: number; y: number }) => {
  const l = constructionLayout(f);
  const [x, y] = l.px(at);
  return { g: grab0(f, l, x, y), l };
};
const grab0 = (f: ConstructionFigure, l: ReturnType<typeof constructionLayout>, x: number, y: number) => grabAt(f.objects, l, x, y, width, height);

const TRIANGLE: ConstructionObject[] = [
  { id: "A", type: "point", x: 0, y: 0 },
  { id: "B", type: "point", x: 6, y: 0 },
  { id: "C", type: "point", x: 1, y: 4 },
  { id: "AB", type: "segment", refs: ["A", "B"] },
  { id: "BC", type: "segment", refs: ["B", "C"] },
  { id: "CA", type: "segment", refs: ["C", "A"] },
  { id: "M", type: "midpoint", refs: ["A", "B"] },
  { id: "D", type: "point", x: 9, y: 9 },
];

test("a side drags the whole triangle, not only its two ends", () => {
  const f = fig(TRIANGLE);
  const { g, l } = grab(f, { x: 4, y: 0 }); // on AB, away from M
  assert.equal(g?.kind, "move");
  assert.deepEqual(g?.kind === "move" && [...g.points].sort(), ["A", "B", "C"]);
  const moved = dragTo(f.objects, g!, { x: 4, y: 0 }, { x: 5, y: 2 }, l.values);
  const v = evaluate(moved);
  assert.deepEqual([moved[0].x, moved[0].y, moved[2].x, moved[2].y], [1, 2, 2, 6]);
  assert.equal(moved.find((o) => o.id === "D")!.x, 9); // a separate point stays
  const m = v.get("M");
  assert.ok(m?.kind === "pt" && m.x === 4 && m.y === 2);
});

test("a corner still reshapes; a built point cannot be dragged by itself; empty paper is nothing", () => {
  const f = fig(TRIANGLE);
  assert.deepEqual(grab(f, { x: 1, y: 4 }).g, { kind: "point", id: "C" });
  assert.deepEqual(grab(f, { x: 3, y: 0 }).g, { kind: "fixed", id: "M" });
  const l = constructionLayout(f);
  assert.equal(grab0(f, l, 2, 2), null); // the far corner of the paper
});

test("a body on a slope slides along it, and its forces come along", () => {
  const f = buildScene(SCENE_DEFAULTS.incline);
  const l = constructionLayout(f);
  const box = bodyShape(f.objects.find((o) => o.id === "body")!, l.values, l.px, l.scale);
  assert.ok(box?.kind === "box");
  const [cx, cy] = [box.corners.reduce((a, c) => a + c[0], 0) / 4, box.corners.reduce((a, c) => a + c[1], 0) / 4];
  const g = grab0(f, l, cx, cy);
  assert.deepEqual(g, { kind: "slide", id: "body", glider: "P" });
  const from = l.unpx(cx, cy);
  const moved = dragTo(f.objects, g!, from, { x: from.x + 2, y: from.y + 2 }, l.values);
  const p = moved.find((o) => o.id === "P")!;
  assert.ok(p.value! > 0.5 && p.value! < 1, `slid up the slope: ${p.value}`);
  // The slope itself did not move.
  assert.deepEqual(moved.filter((o) => o.type === "point"), f.objects.filter((o) => o.type === "point"));
});

test("a force's tip turns and stretches it, caught at whole 15°", () => {
  const f = buildScene({ scene: "floor", forces: [{ label: "F", direction: "right", size: 3 }] });
  const l = constructionLayout(f);
  const force = l.values.get("f1");
  assert.ok(force?.kind === "ln");
  const [tx, ty] = l.px(force.b);
  const g = grab0(f, l, tx, ty);
  assert.deepEqual(g, { kind: "tip", id: "f1" });
  // Up and a little: 3 right, 1.7 up is about 29.5°, caught at 30°.
  const moved = dragTo(f.objects, g!, force.b, { x: force.b.x, y: force.b.y + 1.7 }, l.values);
  const v = moved.find((o) => o.id === "f1")!;
  const deg = (Math.atan2(v.y!, v.x!) * 180) / Math.PI;
  assert.ok(Math.abs(deg - 30) < 0.5, `angle ${deg}`);
  assert.equal(Math.round(Math.hypot(v.x!, v.y!) * 10) / 10, 3.4);

  // The shaft is the body it pushes: grabbing it slides the body.
  const [ax, ay] = l.px(force.a);
  const mid = grab0(f, l, ax + (tx - ax) * 0.75, ay + (ty - ay) * 0.75);
  assert.deepEqual(mid, { kind: "slide", id: "body", glider: "P" });
});

test("snapping keeps free angles free", () => {
  assert.equal(snapTip({ x: 0, y: 0 }, { x: 2, y: 2 }).degrees, 45);
  const t = snapTip({ x: 0, y: 0 }, { x: 3, y: 1.3 }); // 23.4°: not near 15 or 30
  assert.equal(t.degrees, 23);
});
