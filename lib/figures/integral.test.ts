import { before, test } from "node:test";
import assert from "node:assert/strict";
import { fromAscii } from "../../components/figures/ExpressionInput";
import { compile } from "./expr";
import { compiled } from "./graph";
import { accumulate, formulaText, integralText, readFormula, typeFormula, withArea, withoutArea } from "./integral";
import { withoutFunction } from "./curves";
import type { GraphFigure } from "./types";

// The installed MathLive's own converters (its server build, ESM only).
let mathlive: typeof import("mathlive/ssr");
before(async () => {
  mathlive = await import("mathlive/ssr");
});

/** What the field hands the editor for this LaTeX: MathLive's ASCII, then fromAscii. */
const typed = (latex: string) => fromAscii(mathlive.convertLatexToAsciiMath(latex));
const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);

test("MathLive's ASCII for an integral, as the installed version writes it", () => {
  assert.equal(typed("\\int_{3}^{4}x^{3}\\,dx"), "int _3^4x^3 d x");
  assert.equal(typed("\\int_{3}^{4}x^{3}\\differentialD x"), "int _3^4x^3d x");
  assert.equal(typed("\\int_{-1}^{\\pi}\\sin x\\,\\mathrm{d}x"), "int _(-1)^(pi)sin x d x");
});

test("a definite integral reads as its curve and limits", () => {
  const cases: [string, string, number, number][] = [
    ["\\int_{3}^{4}x^{3}\\,dx", "x^3", 3, 4],
    ["\\int_{3}^{4}x^{3}\\differentialD x", "x^3", 3, 4],
    ["\\int_{-1}^{\\pi}\\sin x\\,\\mathrm{d}x", "sin x", -1, Math.PI],
    ["\\int_{0.5}^{2}\\frac{1}{x}\\differentialD x", "(1)/(x)", 0.5, 2],
    ["\\int_{-\\pi}^{\\frac{\\pi}{2}}\\cos x", "cos x", -Math.PI, Math.PI / 2],
    ["\\int_{3}^{40}5x", "5x", 3, 40],
    ["\\int_{0}^{4}\\left|x-2\\right|\\differentialD x", "|x-2|", 0, 4],
    ["\\int_{0}^{2}t^2\\differentialD t", "x^2", 0, 2],
  ];
  for (const [latex, expr, from, to] of cases) {
    const r = readFormula(typed(latex));
    assert.equal(r.kind, "integral", latex);
    if (r.kind !== "integral") continue;
    assert.equal(r.expr, expr, latex);
    close(r.integral.from, from);
    close(r.integral.to!, to);
  }
});

test("an upper limit x is the accumulation function", () => {
  const r = readFormula(typed("\\int_{0}^{x}2t\\differentialD t"));
  assert.deepEqual(r, { kind: "integral", expr: "2x", integral: { from: 0 } });
  const s = readFormula(typed("\\int_{1}^{x}\\sqrt{t}\\differentialD t"));
  assert.deepEqual(s, { kind: "integral", expr: "sqrt(x)", integral: { from: 1 } });
});

test("plain formulas, bad limits and what is not drawn", () => {
  assert.equal(readFormula("x^2-4x+3").kind, "plain");
  assert.equal(readFormula("sin x").kind, "plain");
  assert.deepEqual(readFormula(typed("\\int_{#?}^{#?}")), { kind: "error", reason: "limits" });
  assert.deepEqual(readFormula(typed("\\int x^2")), { kind: "error", reason: "limits" });
  assert.deepEqual(readFormula(typed("\\int_{a}^{b}x")), { kind: "error", reason: "limits" });
  assert.deepEqual(readFormula(typed("\\int_{x}^{2}x")), { kind: "error", reason: "limits" });
  assert.deepEqual(readFormula(typed("\\int_{3}^{4}")), { kind: "error", reason: "integrand" });
  for (const latex of ["\\sum_{k=1}^{n}k", "\\lim_{x\\to0}x", "\\prod_{1}^{2}x"]) {
    assert.deepEqual(readFormula(typed(latex)), { kind: "error", reason: "unsupported" }, latex);
  }
});

test("the field's text for a stored integral reads back the same, through MathLive", () => {
  const stored = [
    { expr: "x^3", integral: { from: 3, to: 4 } },
    { expr: "sin x", integral: { from: -1.5, to: Math.PI / 2 } },
    { expr: "cos x", integral: { from: -Math.PI, to: 2 * Math.PI } },
    { expr: "2x", integral: { from: 0 } },
    { expr: "x", integral: { from: 0, to: 3.1416 } }, // π as saved
    { expr: "exp(x)", integral: { from: 0.25 } },
  ];
  for (const { expr, integral } of stored) {
    const text = integralText(expr, integral);
    const back = readFormula(typed(mathlive.convertAsciiMathToLatex(text)));
    assert.equal(back.kind, "integral", text);
    if (back.kind !== "integral") continue;
    assert.equal(compile(back.expr)(1.3), compile(expr)(1.3), text);
    close(back.integral.from, integral.from, 1e-4);
    if (integral.to === undefined) assert.equal(back.integral.to, undefined);
    else close(back.integral.to!, integral.to, 1e-4);
  }
});

test("the accumulation function's values", () => {
  const square = accumulate(compile("2x"), 0); // ∫_0^x 2t dt = x²
  for (const x of [0, 0.3, 1, 2.5, -1.7, 7, -12.34]) close(square(x), x * x, 1e-8);
  const sin = accumulate(compile("cos x"), 0);
  for (const x of [0.5, Math.PI / 2, 4, -3]) close(sin(x), Math.sin(x), 1e-8);
  const root = accumulate(compile("sqrt(x)"), 0); // (2/3) x^1.5, undefined left of 0
  close(root(4), 16 / 3, 1e-6);
  assert.ok(Number.isNaN(root(-1)));
  const log = accumulate(compile("1/x"), 1); // ln x, and nothing across the pole at 0
  close(log(Math.E), 1, 1e-8);
  close(log(0.5), Math.log(0.5), 1e-8);
  assert.ok(Number.isNaN(log(-0.5)));
});

test("typing an integral keeps the curve, its limits and one shaded area in step", () => {
  let fig: GraphFigure = { v: 1, kind: "graph", functions: [{ expr: "x" }] };
  const type = (text: string) => (fig = { ...fig, ...typeFormula(fig, 0, text) });

  type("int _0^2x^2 d x");
  assert.deepEqual(fig.functions, [{ expr: "x^2", integral: { from: 0, to: 2 } }]);
  assert.deepEqual(fig.areas, [{ fn: 0, from: 0, to: 2 }]);
  fig.areas![0].fill = "green";

  type("int _0^(3)x^2 d x"); // new limit: the same area, its colour kept
  assert.deepEqual(fig.areas, [{ fn: 0, from: 0, to: 3, fill: "green" }]);
  type("int _(())^(3)x^2 d x"); // half-typed: nothing else moves
  assert.equal(fig.functions![0].expr, "int _(())^(3)x^2 d x");
  assert.equal(formulaText(fig.functions![0]), "int _(())^(3)x^2 d x");
  assert.equal(fig.areas!.length, 1);
  type("int _1^(3)x^2 d x");

  fig = { ...fig, ...withArea(fig, 0, { ...fig.areas![0], to: 4 }) }; // the list's x₂
  assert.deepEqual(fig.functions![0].integral, { from: 1, to: 4 });
  assert.equal(formulaText(fig.functions![0]), "int_1^4 x^2 dx");
  assert.equal(integralText("sin x", { from: -3.1416, to: 1.5708 }), "int_(-pi)^(pi/2) sin x dx");

  type("int _0^x 2t d t"); // accumulation: no area
  assert.deepEqual(fig.functions, [{ expr: "2x", integral: { from: 0 } }]);
  assert.equal(fig.areas, undefined);
  close(compiled(fig)[0].fn(3), 9, 1e-8);

  type("int _0^2x d x");
  fig = { ...fig, ...withoutArea(fig, 0) }; // the area removed: a plain curve again
  assert.deepEqual(fig.functions, [{ expr: "x", integral: undefined }]);

  type("int _0^2x d x");
  type("x+1"); // the integral erased: its area goes
  assert.equal(fig.areas, undefined);
});

test("removing a curve takes its areas and renumbers the rest", () => {
  const fig: GraphFigure = {
    v: 1,
    kind: "graph",
    functions: [{ expr: "x" }, { expr: "x^2" }, { expr: "1" }],
    areas: [{ fn: 0, from: 0, to: 1 }, { fn: 2, other: 1, from: 0, to: 1 }, { fn: 2, from: 1, to: 2 }],
  };
  assert.deepEqual(withoutFunction(fig, 1), { functions: [{ expr: "x" }, { expr: "1" }], areas: [{ fn: 0, from: 0, to: 1 }, { fn: 1, from: 1, to: 2 }] });
});
