import { test } from "node:test";
import assert from "node:assert/strict";
import { renderSolid } from "./solid";
import type { SolidFigure, SolidShape } from "./types";

const count = (svg: string, dashed: boolean) => {
  const m = svg.match(dashed ? /<path d="([^"]*)"[^>]*stroke-dasharray="5 4"/ : /<path d="([^"]*)"[^>]*stroke-width="1.8"/);
  return m ? (m[1].match(/M/g) ?? []).length : 0;
};

test("a cube from above-right: 9 visible edges, 3 hidden", () => {
  const svg = renderSolid({ v: 1, kind: "solid", shape: "cube" }).svg;
  assert.equal(count(svg, false), 9);
  assert.equal(count(svg, true), 3);
});

test("hidden edges can be turned off", () => {
  const svg = renderSolid({ v: 1, kind: "solid", shape: "cube", show: { hidden: false } }).svg;
  assert.equal(count(svg, true), 0);
});

test("turning the solid changes the drawing, deterministically", () => {
  const a = renderSolid({ v: 1, kind: "solid", shape: "cylinder" }).svg;
  const b = renderSolid({ v: 1, kind: "solid", shape: "cylinder", view: { azimuth: -40, elevation: 60 } }).svg;
  assert.notEqual(a, b);
  assert.equal(a, renderSolid({ v: 1, kind: "solid", shape: "cylinder" }).svg);
});

test("every shape draws clean SVG, labels escaped", () => {
  const shapes: SolidShape[] = ["cube", "cuboid", "cylinder", "cone", "sphere", "hemisphere", "pyramid4", "pyramid3", "prism3", "frustum"];
  for (const shape of shapes) {
    const fig: SolidFigure = { v: 1, kind: "solid", shape, labels: { a: "<a>", r: "r", h: "h" } };
    const svg = renderSolid(fig).svg;
    assert.ok(!svg.includes("NaN") && !svg.includes("Infinity"), shape);
    assert.ok(!svg.includes("<a>"), shape);
  }
});

test("labels the teacher gives are drawn", () => {
  const svg = renderSolid({ v: 1, kind: "solid", shape: "cylinder", labels: { r: "r = 3 sm", h: "h = 8 sm" } }).svg;
  assert.ok(svg.includes("r = 3 sm") && svg.includes("h = 8 sm"));
});
