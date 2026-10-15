import { test } from "node:test";
import assert from "node:assert/strict";
import katex from "./katex";
import { augmentedLatex, hasMatrix, identityLatex, matrixLatex, resizeMatrix, tidyFormula, withoutPlaceholders } from "./matrixLatex";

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

test("the buttons resize the matrix itself, never the whole formula", () => {
  const two = "\\begin{pmatrix}2 & 1\\\\ 5 & 3\\end{pmatrix}";
  assert.equal(resizeMatrix(two, "addCol"), "\\begin{pmatrix}2&1&\\placeholder{}\\\\5&3&\\placeholder{}\\end{pmatrix}");
  assert.equal(resizeMatrix(two, "addRow"), "\\begin{pmatrix}2&1\\\\5&3\\\\\\placeholder{}&\\placeholder{}\\end{pmatrix}");
  assert.equal(resizeMatrix(two, "removeCol"), "\\begin{pmatrix}2\\\\5\\end{pmatrix}");
  assert.equal(resizeMatrix("\\begin{pmatrix}7\\end{pmatrix}", "removeRow"), "\\begin{pmatrix}7\\end{pmatrix}", "never below 1×1");
  assert.equal(resizeMatrix(augmentedLatex(2, 2), "addCol").match(/\{(c+\|c)\}/)?.[1], "ccc|c", "the bar stays before the last column");
});

test("kept formulas lose empty rows, columns and MathLive's wrappers", () => {
  // What a wrong press left in a teacher's question.
  const broken = "\\begin{split}\\begin{pmatrix}2 & 1 & \\\\ 5 & 3 & \\end{pmatrix} & \\end{split}";
  assert.equal(tidyFormula(broken), "\\begin{pmatrix}2&1\\\\5&3\\end{pmatrix}");
  assert.equal(tidyFormula("\\displaylines{\\begin{pmatrix}1&2\\end{pmatrix}\\\\ }"), "\\begin{pmatrix}1&2\\end{pmatrix}");
  assert.equal(tidyFormula("\\begin{pmatrix}1&\\placeholder{}\\\\\\placeholder{}&\\placeholder{}\\end{pmatrix}"), "\\begin{pmatrix}1\\end{pmatrix}");
  assert.equal(tidyFormula("\\begin{pmatrix}1&\\placeholder{}\\\\\\placeholder{}&4\\end{pmatrix}"), "\\begin{pmatrix}1&\\\\&4\\end{pmatrix}", "an empty cell inside stays");
  assert.equal(tidyFormula("x^2"), "x^2");
  assert.doesNotMatch(katex.renderToString(tidyFormula(broken), { throwOnError: false }), /katex-error/);
});
