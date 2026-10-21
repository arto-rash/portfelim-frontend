import { test } from "node:test";
import assert from "node:assert/strict";
import { pressureFacts } from "./pressure";
import { ohmFacts, renderOhm } from "./ohm";
import { energyFacts, renderEnergy } from "./energy";
import { coilNorth, renderMagnet } from "./magnet";
import { renderFigure } from "./render";

const close = (a: number | null, b: number, eps = 1e-6) => assert.ok(a !== null && Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test("pressure: p = ρgh, ρ₁h₁ = ρ₂h₂, F₁/S₁ = F₂/S₂", () => {
  close(pressureFacts({ v: 1, kind: "pressure", setup: "vessels", rho: 1000, depth: 0.3, unknown: "p" }).value, 3000);
  close(pressureFacts({ v: 1, kind: "pressure", setup: "utube", rho1: 800, rho2: 1000, h1: 0.1, unknown: "h2" }).value, 0.08);
  close(pressureFacts({ v: 1, kind: "pressure", setup: "utube", rho2: 1000, h1: 0.1, h2: 0.08, unknown: "rho1" }).value, 800);
  close(pressureFacts({ v: 1, kind: "pressure", setup: "press", f1: 100, s1: 5, s2: 100, unknown: "f2" }).value, 2000);
});

test("Ohm's law in series and in parallel", () => {
  const s = ohmFacts({ v: 1, kind: "ohm", wiring: "series", resistors: [4, 6], voltage: 12, unknown: "I" });
  close(s.value, 1.2);
  close(s.voltages[0], 4.8);
  const p = ohmFacts({ v: 1, kind: "ohm", wiring: "parallel", resistors: [6, 3, 2], voltage: 12, unknown: "R" });
  close(p.value, 1);
  close(p.current, 12);
  // The total is written only when asked: otherwise it does half the question.
  assert.doesNotMatch(renderOhm({ v: 1, kind: "ohm", wiring: "series", resistors: [4, 6], voltage: 12, unknown: "I", show: { values: true } }).svg, /R = 10/);
});

test("energy is kept: Ep + Ek the same at every point", () => {
  const f = energyFacts({ v: 1, kind: "energy", mass: 2, points: [{ h: 5 }, { h: 2 }, { h: 0 }], unknown: "EkB" });
  close(f.value, 60);
  close(energyFacts({ v: 1, kind: "energy", mass: 2, points: [{ h: 5 }, { h: 2 }, { h: 0 }], unknown: "vC" }).value, 10);
  // Never reached: no speed there.
  assert.equal(energyFacts({ v: 1, kind: "energy", mass: 1, points: [{ h: 1 }, { h: 3 }], unknown: "vB" }).value, null);
  assert.match(renderEnergy({ v: 1, kind: "energy", mass: 2, points: [{ h: 5 }, { h: 0 }], unknown: "vB" }).svg, /v<tspan[^>]*>B<\/tspan><tspan[^>]*> = \?/);
});

test("magnets: the right-hand grip, and every setup draws", () => {
  assert.equal(coilNorth({}), "left");
  assert.equal(coilNorth({ flip: true }), "right");
  for (const setup of ["bar", "wire", "coil"] as const) assert.ok(renderMagnet({ v: 1, kind: "magnet", setup, compass: true }).svg.includes("<svg"));
  assert.ok(renderFigure({ v: 1, kind: "pressure", setup: "press" })!.svg.includes("<svg"));
});
