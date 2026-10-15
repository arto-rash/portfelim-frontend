import { test } from "node:test";
import assert from "node:assert/strict";
import katex from "./katex";
import { markupToHtml } from "./examMarkup";

test("chemistry formulas draw: \\ce works everywhere formulas are drawn", () => {
  const html = katex.renderToString("\\ce{2H2 + O2 -> 2H2O}", { throwOnError: true });
  assert.ok(html.includes("katex") && !html.includes("katex-error"));
  assert.ok(!katex.renderToString("\\ce{Fe^3+}", { throwOnError: false }).includes("katex-error"));
  assert.ok(!katex.renderToString("\\ce{N2 + 3H2 <=> 2NH3}", { throwOnError: false }).includes("katex-error"));
  // In question text, through the markup renderer.
  assert.ok(!markupToHtml("Reaksiya: $\\ce{CuSO4 * 5H2O}$").includes("katex-error"));
});
