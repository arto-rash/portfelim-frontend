import { test } from "node:test";
import assert from "node:assert/strict";
import katex, { tidyChem } from "./katex";
import { markupToHtml } from "./examMarkup";

test("chemistry formulas draw: \\ce works everywhere formulas are drawn", () => {
  const html = katex.renderToString("\\ce{2H2 + O2 -> 2H2O}", { throwOnError: true });
  assert.ok(html.includes("katex") && !html.includes("katex-error"));
  assert.ok(!katex.renderToString("\\ce{Fe^3+}", { throwOnError: false }).includes("katex-error"));
  assert.ok(!katex.renderToString("\\ce{N2 + 3H2 <=> 2NH3}", { throwOnError: false }).includes("katex-error"));
  // In question text, through the markup renderer.
  assert.ok(!markupToHtml("Reaksiya: $\\ce{CuSO4 * 5H2O}$").includes("katex-error"));
});

test("a plus between formulas typed without spaces is a plus, a charge stays a charge", () => {
  assert.equal(tidyChem("2H2+O2 -> 2H2O + Q"), "2H2 + O2 -> 2H2O + Q");
  assert.equal(tidyChem("CaCO3+2HCl"), "CaCO3 + 2HCl");
  assert.equal(tidyChem("Ca(OH)2+CO2"), "Ca(OH)2 + CO2");
  for (const ion of ["Fe3+", "H+ + OH- -> H2O", "Fe^3+", "SO4^2-", "Na+"]) assert.equal(tidyChem(ion), ion);
  // Drawn: the same as with spaces.
  assert.equal(katex.renderToString("\\ce{2H2+O2}"), katex.renderToString("\\ce{2H2 + O2}"));
});
