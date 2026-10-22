import { test } from "node:test";
import assert from "node:assert/strict";
import { emFacts } from "./emforce";
import { powerFacts } from "./power";
import { soundFacts } from "./sound";
import { heatFacts } from "./heat";
import { vectorFacts } from "./vectors";

const close = (a: number | null, b: number, eps = 1e-9) => assert.ok(a !== null && Math.abs(a - b) < eps * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

test("magnetic forces by the left-hand rule, induction by Lenz, a transformer's ratio", () => {
  // B out of the page, I to the right: F down. Into the page: up. A negative charge: the other way.
  assert.equal(emFacts({ v: 1, kind: "emforce", setup: "current", field: "out", dir: "right" }).force, "down");
  assert.equal(emFacts({ v: 1, kind: "emforce", setup: "current", field: "in", dir: "right" }).force, "up");
  assert.equal(emFacts({ v: 1, kind: "emforce", setup: "charge", field: "in", dir: "right", q: -1 }).force, "down");
  close(emFacts({ v: 1, kind: "emforce", setup: "current", b: 0.5, i: 2, l: 0.4, unknown: "F" }).value, 0.4);
  assert.equal(emFacts({ v: 1, kind: "emforce", setup: "induction", pole: "N", motion: "in" }).nearPole, "N");
  assert.equal(emFacts({ v: 1, kind: "emforce", setup: "induction", pole: "N", motion: "out" }).nearPole, "S");
  close(emFacts({ v: 1, kind: "emforce", setup: "transformer", n1: 100, n2: 500, u1: 220, unknown: "U2" }).value, 1100);
});

test("power, sound, heat, vectors", () => {
  close(powerFacts({ v: 1, kind: "power", setup: "lamp", u: 220, i: 0.5, unknown: "P" }).value, 110);
  close(powerFacts({ v: 1, kind: "power", setup: "meter", before: 1250.4, after: 1310.9, price: 0.08, unknown: "cost" }).value, 4.84);
  close(soundFacts({ v: 1, kind: "sound", setup: "echo", time: 2, speed: 340, unknown: "s" }).value, 340);
  close(heatFacts({ v: 1, kind: "heat", setup: "calorimeter", bodies: [{ m: 0.2, c: 4200, t: 80 }, { m: 0.3, c: 4200, t: 20 }], unknown: "t" }).value, 44);
  close(vectorFacts({ v: 1, kind: "vectors", setup: "add", vectors: [{ size: 3, angle: 0 }, { size: 4, angle: 90 }], unknown: "R" }).value, 5);
  close(vectorFacts({ v: 1, kind: "vectors", setup: "components", vectors: [{ size: 10, angle: 30 }], unknown: "y" }).value, 5);
});
