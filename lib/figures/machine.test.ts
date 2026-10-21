import { test } from "node:test";
import assert from "node:assert/strict";
import { machineFacts, renderMachine } from "./machine";
import { renderFigure } from "./render";
import type { MachineFigure } from "./types";

const M = (f: Partial<MachineFigure>): MachineFigure => ({ v: 1, kind: "machine", machine: "lever", ...f });
const close = (a: number | null, b: number) => assert.ok(a !== null && Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test("a lever balances: F₁l₁ = F₂l₂", () => {
  const f = machineFacts(M({ length: 1, pivot: 0.4, forces: [{ at: 0, size: 30 }, { at: 1, size: 20 }], unknown: "F2" }));
  close(f.value, 20); // 30 · 0.4 = F₂ · 0.6
  const arm = machineFacts(M({ length: 1, pivot: 0.4, forces: [{ at: 0, size: 30 }, { at: 1, size: 40 }], unknown: "l2" }));
  close(arm.value, 0.3);
  // An upward pull on the same side as the load balances it too.
  const up = machineFacts(M({ length: 1, pivot: 0, forces: [{ at: 0.2, size: 50 }, { at: 1, size: 1, up: true }], unknown: "F2" }));
  close(up.value, 10);
  // A load that cannot be balanced where asked has no answer.
  assert.equal(machineFacts(M({ length: 2, pivot: 0.5, forces: [{ at: 0, size: 60 }, { at: 1, size: 20 }, { at: 1.8, size: 10 }], unknown: "l3" })).value, null);
});

test("pulleys: a fixed one only turns the pull, a movable one halves it, a tackle divides by its ropes", () => {
  close(machineFacts(M({ machine: "pulley", setup: "fixed", load: 200, unknown: "effort" })).value, 200);
  close(machineFacts(M({ machine: "pulley", setup: "movable", load: 200, unknown: "effort" })).value, 100);
  close(machineFacts(M({ machine: "pulley", setup: "tackle", ropes: 4, load: 400, unknown: "effort" })).value, 100);
  close(machineFacts(M({ machine: "pulley", setup: "tackle", ropes: 4, load: 400, unknown: "load" })).value, 400);
});

test("an inclined plane: F = P·h / l", () => {
  close(machineFacts(M({ machine: "incline", length: 2, height: 0.5, load: 100, unknown: "effort" })).value, 25);
  close(machineFacts(M({ machine: "incline", length: 2, height: 0.5, load: 100, unknown: "h" })).value, 0.5);
  assert.ok(renderFigure(M({ machine: "incline", length: 10, height: 1, load: 500, unknown: "load", show: { values: true } }))!.svg.includes("mg = ?"));
});

test("a spring: F = kx", () => {
  close(machineFacts(M({ machine: "spring", k: 200, force: 10, unknown: "x" })).value, 0.05);
  close(machineFacts(M({ machine: "spring", k: 200, force: 10, unknown: "k" })).value, 200);
});

test("the unknown is written as ?, the rest named or valued", () => {
  const svg = renderMachine(M({ length: 1, pivot: 0.4, forces: [{ at: 0, size: 30 }, { at: 1, size: 20 }], unknown: "F2", show: { values: true } })).svg;
  assert.match(svg, / = \?/);
  assert.match(svg, / = 30 N/);
  assert.doesNotMatch(svg, / = 20 N/);
  assert.match(renderMachine(M({ machine: "spring", k: 200, force: 10, unknown: "x", show: { values: true } })).svg, /k = 200 N\/m/);
  for (const f of [M({ machine: "pulley", setup: "tackle", ropes: 5 }), M({ machine: "spring", view: "graph" }), M({})]) assert.ok(renderFigure(f)!.svg.includes("<svg"));
});

test("a wheel and axle: F·R = mg·r; efficiency makes the pull bigger", () => {
  close(machineFacts(M({ machine: "wheel", radius: 0.5, axle: 0.1, load: 500, unknown: "effort" })).value, 100);
  close(machineFacts(M({ machine: "wheel", radius: 0.5, axle: 0.1, load: 500, unknown: "effort", efficiency: 80 })).value, 125);
  close(machineFacts(M({ machine: "incline", length: 5, height: 2, load: 100, unknown: "effort", efficiency: 80 })).value, 50);
  close(machineFacts(M({ machine: "pulley", setup: "movable", load: 200, unknown: "eta", efficiency: 80 })).value, 80);
});

test("the teacher's names, masses, centimetres and the language's units", () => {
  const svg = renderMachine(M({ machine: "lever", length: 1, pivot: 0.4, forces: [{ at: 0, size: 30, box: true }, { at: 1, size: 20 }], unknown: "F2", mass: true, cm: true, lang: "az", show: { values: true } })).svg;
  assert.match(svg, /= 3 kq/);
  assert.match(svg, /= 40 sm/);
  assert.match(renderMachine(M({ machine: "pulley", setup: "fixed", load: 200, labels: { load: "P" }, show: { values: true } })).svg, /P = 200 N/);
  assert.match(renderMachine(M({ machine: "spring", k: 200, force: 10, lang: "ru", show: { values: true } })).svg, /200 Н\/м/);
  // The measuring lines can go, but never the one the student finds.
  const noDims = renderMachine(M({ machine: "incline", length: 2, height: 0.5, load: 100, unknown: "h", show: { dims: false } })).svg;
  assert.match(noDims, /h = \?/);
  assert.doesNotMatch(noDims, />l</);
});
