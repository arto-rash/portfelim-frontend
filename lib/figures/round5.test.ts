import { test } from "node:test";
import assert from "node:assert/strict";
import { buoyancyFacts } from "./buoyancy";
import { gasFacts, renderGas } from "./gas";
import { chargesFacts, renderCharges } from "./charges";

const close = (a: number | null, b: number, eps = 1e-9) => assert.ok(a !== null && Math.abs(a - b) < eps * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

test("Archimedes: a floating body's part under the surface, a dynamometer's two readings, a cylinder's rise", () => {
  const f = buoyancyFacts({ v: 1, kind: "buoyancy", setup: "float", rho: 600, liquid: 1000, volume: 200, unknown: "FA" });
  close(f.part, 0.6);
  close(f.value, 1.2); // 1000 · 10 · 0.0002 · 0.6
  close(buoyancyFacts({ v: 1, kind: "buoyancy", setup: "hang", p1: 5.4, liquid: 1000, volume: 200, unknown: "P2" }).value, 3.4);
  close(buoyancyFacts({ v: 1, kind: "buoyancy", setup: "hang", p1: 5.4, liquid: 1000, volume: 200, unknown: "rho" }).value, 2700);
  close(buoyancyFacts({ v: 1, kind: "buoyancy", setup: "cylinder", v1: 100, volume: 40, unknown: "V" }).value, 40);
});

test("a gas by its laws, and its work", () => {
  const f = gasFacts({ v: 1, kind: "gas", axes: "pV", start: { p: 200, V: 2, T: 300 }, steps: [{ process: "isobaric", to: 5 }, { process: "isochoric", to: 300 }, { process: "isothermal", to: 2 }], unknown: "T2" });
  close(f.value, 750);
  close(f.states[2].p, 80);
  close(f.states[3].p, 200); // back to the start
  close(f.work, 200 * 3 + 80 * 5 * Math.log(2 / 5));
  close(gasFacts({ v: 1, kind: "gas", axes: "pV", start: { p: 100, V: 2, T: 300 }, steps: [{ process: "isobaric", to: 6 }], unknown: "work" }).value, 400);
  assert.ok(renderGas({ v: 1, kind: "gas", axes: "pT", start: { p: 100, V: 2, T: 300 }, steps: [{ process: "isochoric", to: 600 }] }).svg.includes("<svg"));
});

test("Coulomb's law and a uniform field", () => {
  // 2 nC and −2 nC 3 cm apart: 9·10⁹ · 4·10⁻¹⁸ / 9·10⁻⁴ = 4·10⁻⁵ N.
  close(chargesFacts({ v: 1, kind: "charges", setup: "points", charges: [{ x: 0, y: 0, q: 2 }, { x: 3, y: 0, q: -2 }], unknown: "F" }).value, 4e-5);
  close(chargesFacts({ v: 1, kind: "charges", setup: "plates", voltage: 200, gap: 2, charge: 4, unknown: "E" }).value, 10000);
  assert.match(renderCharges({ v: 1, kind: "charges", setup: "plates", voltage: 200, gap: 2, charge: 4, show: { values: true } }).svg, /4·10⁻⁵/);
});
