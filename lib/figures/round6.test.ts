import { test } from "node:test";
import assert from "node:assert/strict";
import { oscillationFacts } from "./oscillation";
import { nucleusFacts } from "./nucleus";
import { collisionFacts } from "./collision";
import { circularFacts } from "./circular";

const close = (a: number | null, b: number, eps = 1e-9) => assert.ok(a !== null && Math.abs(a - b) < eps * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

test("oscillators: T = 2π√(l/g), T = 2π√(m/k)", () => {
  close(oscillationFacts({ v: 1, kind: "oscillation", setup: "pendulum", length: 1, unknown: "T" }).value, 2 * Math.PI * Math.sqrt(0.1));
  close(oscillationFacts({ v: 1, kind: "oscillation", setup: "spring", mass: 0.4, k: 40, unknown: "T" }).value, 2 * Math.PI * 0.1);
});

test("atoms and nuclei: a photon's energy, a half-life, a decay chain", () => {
  close(nucleusFacts({ v: 1, kind: "nucleus", setup: "levels", transitions: [{ from: 3, to: 2 }], unknown: "E" }).value, 1.89);
  close(nucleusFacts({ v: 1, kind: "nucleus", setup: "decay", n0: 1000, half: 2, at: 6, unknown: "N" }).value, 125);
  const c = nucleusFacts({ v: 1, kind: "nucleus", setup: "chain", z: 92, a: 238, steps: ["alpha", "beta", "beta"], unknown: "Z" });
  assert.deepEqual(c.chain.map((n) => `${n.a}${n.symbol}`), ["238U", "234Th", "234Pa", "234U"]);
  close(c.value, 92);
});

test("collisions keep momentum; equal masses in an elastic one swap velocities", () => {
  close(collisionFacts({ v: 1, kind: "collision", masses: [2, 1], before: [3, 0], stick: true, unknown: "u" }).value, 2);
  const e = collisionFacts({ v: 1, kind: "collision", masses: [1, 1], before: [4, -2] });
  close(e.u[0], -2);
  close(e.u[1], 4);
});

test("circular motion: a = v²/R, T = 2πR/v", () => {
  close(circularFacts({ v: 1, kind: "circular", radius: 2, speed: 4, unknown: "a" }).value, 8);
  close(circularFacts({ v: 1, kind: "circular", radius: 2, period: Math.PI, unknown: "v" }).value, 4);
});
