import { test } from "node:test";
import assert from "node:assert/strict";
import katex from "katex";
import { augmentedLatex, hasMatrix, identityLatex, matrixLatex, withoutPlaceholders } from "./matrixLatex";

test("the picker's shapes", () => {
  assert.equal(matrixLatex(2, 3, "p"), "\\begin{pmatrix}\\placeholder{}&\\placeholder{}&\\placeholder{}\\\\\\placeholder{}&\\placeholder{}&\\placeholder{}\\end{pmatrix}");
  assert.equal(identityLatex(2, "b"), "\\begin{bmatrix}1&0\\\\0&1\\end{bmatrix}");
  assert.match(augmentedLatex(2, 2), /^\\left\[\\begin\{array\}\{cc\|c\}.*\\end\{array\}\\right\]$/);
  assert.ok(hasMatrix(matrixLatex(1, 1, "v")) && hasMatrix(augmentedLatex(3, 3)) && !hasMatrix("x^2"));
});

test("cells left empty print empty and KaTeX draws every shape", () => {
  for (const latex of [matrixLatex(3, 3, "p"), matrixLatex(2, 2, "v"), identityLatex(3, "b"), augmentedLatex(3, 3)]) {
    const clean = withoutPlaceholders(latex);
    assert.ok(!clean.includes("placeholder"));
    assert.doesNotMatch(katex.renderToString(clean, { throwOnError: false }), /katex-error/);
  }
  assert.equal(withoutPlaceholders("\\begin{pmatrix}1&\\placeholder{}\\end{pmatrix}"), "\\begin{pmatrix}1&\\end{pmatrix}");
});
