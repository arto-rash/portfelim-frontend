import { test } from "node:test";
import assert from "node:assert/strict";
import { buildScene, SCENE_DEFAULTS } from "./physicsScene";
import { renderConstruction } from "./construction";
import { renderCircuit } from "./circuit";
import type { CircuitPartType } from "./types";

test("a force's colour reaches its arrow; unset forces stay ink", () => {
  const fig = buildScene({ ...SCENE_DEFAULTS.floor, body_fill: "yellow", forces: [{ label: "mg", direction: "down", color: "red" }, { label: "N", direction: "up" }] });
  assert.deepEqual(fig.objects.find((o) => o.id === "f1")?.style, { color: "red" });
  assert.equal(fig.objects.find((o) => o.id === "f2")?.style, undefined);
  assert.equal(fig.objects.find((o) => o.id === "body")?.style?.fill, "yellow");
  const svg = renderConstruction(fig).svg;
  assert.ok(svg.includes('stroke="#dc2626"') && svg.includes('data-el="f1"'));
  // Nothing chosen: exactly what it drew before.
  assert.ok(!renderConstruction(buildScene(SCENE_DEFAULTS.floor)).svg.includes("#dc2626"));
});

test("every circuit part can be tapped, and each symbol draws alone", () => {
  const svg = renderCircuit({ v: 1, kind: "circuit", main: [{ type: "battery" }, { type: "resistor", label: "R" }], branches: [[{ type: "lamp" }], [{ type: "resistor" }]] }).svg;
  for (const id of ["part:main:0", "part:main:1", "part:b0:0", "part:b1:0"]) assert.ok(svg.includes(`data-el="${id}"`), id);
  const types: CircuitPartType[] = ["battery", "resistor", "rheostat", "lamp", "switch", "ammeter", "capacitor", "voltmeter"];
  for (const type of types) {
    const icon = renderCircuit({ v: 1, kind: "circuit", main: [] }, 120, 56, { type }).svg;
    assert.ok(icon.includes("<path") && !icon.includes("data-el"), type);
  }
});
