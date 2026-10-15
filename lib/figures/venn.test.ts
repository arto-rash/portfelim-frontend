import { test } from "node:test";
import assert from "node:assert/strict";
import { regionAt, renderVenn, vennLayout, vennRegions } from "./venn";
import { renderFigure } from "./render";
import type { VennFigure } from "./types";

const two: VennFigure = { v: 1, kind: "venn", sets: ["Qaraca qız", "Hacı Kərim"] };

test("a tap finds its part from the shapes", () => {
  const L = vennLayout(two);
  const [A, B] = L.shapes;
  assert.equal(regionAt(two, A.cx - A.rx * 0.7, A.cy), "a");
  assert.equal(regionAt(two, (A.cx + B.cx) / 2, A.cy), "ab");
  assert.equal(regionAt(two, B.cx + B.rx * 0.7, B.cy), "b");
  assert.equal(regionAt(two, 2, 2), null); // no box: outside is nothing
  const boxed: VennFigure = { ...two, universe: "U" };
  assert.equal(regionAt(boxed, 14, vennLayout(boxed).height - 14), "none");
  const three: VennFigure = { v: 1, kind: "venn", sets: ["A", "B", "C"], shape: "circle" };
  const c = vennLayout(three).centers;
  for (const r of ["a", "b", "c", "ab", "ac", "bc", "abc"] as const) assert.equal(regionAt(three, c[r]![0], c[r]![1]), r, r);
});

test("parts per diagram", () => {
  assert.deepEqual(vennRegions(2), ["a", "b", "ab", "none"]);
  assert.equal(vennRegions(3).length, 8);
});

test("words and numbers are written in their parts; shading and a box when asked", () => {
  const svg = renderVenn({ ...two, regions: { a: ["Kasıb"], ab: ["Kənddə yaşayır"] } }).svg;
  assert.ok(svg.includes(">• Kasıb<") === false && svg.includes(">Kasıb<"));
  assert.ok(svg.includes("Qaraca qız") && svg.includes("Hacı Kərim"));
  const maths = renderVenn({ ...two, shape: "circle", universe: "Sinif", regions: { ab: ["5"] }, shade: ["ab"] }).svg;
  assert.ok(maths.includes('font-size="22"') && maths.includes(">5<"));
  assert.ok(maths.includes("clip-path") && maths.includes("mask"));
  assert.ok(maths.includes(">Sinif<"));
  // A student's answer, in violet, beside the figure's own words.
  assert.ok(renderVenn(two, { b: ["Varlı"] }).svg.includes("#4f36dd"));
  assert.ok(renderFigure(two)?.svg.startsWith("<svg"));
});
