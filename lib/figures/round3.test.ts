import { test } from "node:test";
import assert from "node:assert/strict";
import { waveFacts, renderWave } from "./wave";
import { heatingFacts } from "./heating";
import { opticsFacts, renderOptics } from "./optics";
import { renderFigure } from "./render";

const close = (a: number | null, b: number, eps = 1e-6) => assert.ok(a !== null && Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test("a wave: f = 1/T, v = λ/T; the unknown written ?", () => {
  close(waveFacts({ v: 1, kind: "wave", wave: "transverse", length: 4, period: 2, unknown: "v" }).value, 2);
  close(waveFacts({ v: 1, kind: "wave", wave: "transverse", length: 4, period: 0.5, unknown: "f" }).value, 2);
  assert.equal(waveFacts({ v: 1, kind: "wave", wave: "transverse", length: 4, unknown: "v" }).value, null);
  assert.match(renderWave({ v: 1, kind: "wave", wave: "transverse", length: 4, amplitude: 0.5, unknown: "lambda" }).svg, /λ = \?/);
  assert.match(renderWave({ v: 1, kind: "wave", wave: "transverse", length: 4, amplitude: 0.5, period: 2, lang: "ru", show: { values: true } }).svg, /0\.5 Гц/);
});

test("a heating curve: its flat pieces are the changes of state", () => {
  const f = heatingFacts({ points: [[0, -20], [4, 0], [10, 0], [16, 100], [22, 100]] });
  assert.deepEqual(f.plateaus.map((p) => [p.temp, p.to - p.from]), [[0, 6], [100, 6]]);
  assert.ok(f.heating);
  assert.ok(!heatingFacts({ points: [[0, 250], [5, 232], [15, 232], [20, 150]] }).heating);
});

test("refraction by Snell's law, total internal reflection past the critical angle", () => {
  close(opticsFacts({ v: 1, kind: "optics", setup: "refraction", n1: 1, n2: 1.5, angle: 30, unknown: "beta" }).value, 19.4712, 1e-3);
  close(opticsFacts({ v: 1, kind: "optics", setup: "refraction", n1: 1.5, n2: 1, unknown: "critical" }).value, 41.8103, 1e-3);
  assert.equal(opticsFacts({ v: 1, kind: "optics", setup: "refraction", n1: 1.5, n2: 1, angle: 50, unknown: "beta" }).value, null);
  // A 60° prism, n = 1.5, i = 40°: δ ≈ 38.47° (r₁ 25.37°, r₂ 34.63°, out at 58.47°).
  close(opticsFacts({ v: 1, kind: "optics", setup: "prism", apex: 60, n: 1.5, angle: 40, unknown: "deviation" }).value, 38.4656, 1e-3);
});

test("thin lenses: 1/F = 1/d + 1/f, one after the other", () => {
  close(opticsFacts({ v: 1, kind: "optics", setup: "lenses", lenses: [{ x: 0, f: 10 }], object: { x: -30, h: 4 }, unknown: "image" }).value, 15);
  // The first makes a real image at 20 cm, 5 cm before the second: a virtual image 10 cm before it.
  close(opticsFacts({ v: 1, kind: "optics", setup: "lenses", lenses: [{ x: 0, f: 10 }, { x: 25, f: 10 }], object: { x: -20, h: 3 }, unknown: "image" }).value, -10);
  for (const setup of ["refraction", "prism", "lenses"] as const) assert.ok(renderOptics({ v: 1, kind: "optics", setup }).svg.includes("<svg"));
  assert.ok(renderFigure({ v: 1, kind: "heating", points: [[0, 20], [5, 100]] })!.svg.includes("<svg"));
});
