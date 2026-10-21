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
  assert.ok(renderFigure(M({ machine: "incline", length: 10, height: 1, load: 500, unknown: "load", show: { values: true } }))!.svg.includes("P = ?"));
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
