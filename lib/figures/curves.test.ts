import { before, test } from "node:test";
import assert from "node:assert/strict";
import { fromAscii } from "../../components/figures/ExpressionInput";
import { resolveCurves, withoutFunction } from "./curves";
import { canonical } from "./expr";
import { formulaText, typeFormula } from "./integral";
import { renderGraph } from "./graph";
import type { GraphFigure, GraphFunction } from "./types";

// The installed MathLive's own converters (its server build, ESM only).
let mathlive: typeof import("mathlive/ssr");
before(async () => {
  mathlive = await import("mathlive/ssr");
});
/** What the field hands the editor for this LaTeX: MathLive's ASCII, then fromAscii. */
const typed = (latex: string) => fromAscii(mathlive.convertLatexToAsciiMath(latex));

const close = (a: number, b: number, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} ≠ ${b}`);
const graph = (functions: (string | GraphFunction)[], extra: Partial<GraphFigure> = {}): GraphFigure => ({
  v: 1,
  kind: "graph",
  functions: functions.map((f) => (typeof f === "string" ? { expr: f } : f)),
  ...extra,
});

test("MathLive's ASCII for d/dx, y₁ and a prime, as the installed version writes it", () => {
  assert.equal(typed("\\frac{d}{dx}y_1"), "(d)/(d x)y_1");
  assert.equal(typed("\\frac{d}{dx}\\left(x^3+4x^2\\right)"), "(d)/(d x)(x^3+4x^2)");
  assert.equal(typed("y_{1}"), "y_1");
  assert.equal(typed("y_1'"), "y_1^′");
  assert.equal(typed("\\frac{dy_1}{dx}"), "(d y_1)/(d x)");
  assert.equal(canonical(typed("\\frac{d}{dx}y_1")), "d/dx y1");
  assert.equal(canonical(typed("y_{1}^{\\prime}")), "y1'");
  assert.equal(canonical(typed("\\frac{dy_1}{dx}")), "d/dx (y1)");
});

test("the user's example: y2 = d/dx(y1) is worked out, drawn and shown", () => {
  for (const latex of ["\\frac{d}{dx}y_1", "\\frac{d}{dx}\\left(y_1\\right)", "y_1'", "\\frac{dy_1}{dx}"]) {
    const [y1, y2] = resolveCurves(graph(["x^3+4x^2-5x+3", typed(latex)]));
    assert.equal(y1.shown, null, "a plain formula needs no '= …'");
    assert.equal(y2.error, null, latex);
    assert.equal(y2.shown, "3x² + 8x − 5", latex);
    for (const x of [-2, 0, 1.5]) close(y2.fn!(x), 3 * x * x + 8 * x - 5);
  }
  assert.equal(resolveCurves(graph(["d/dx(x^3+4x^2-5x+3)"]))[0].shown, "3x² + 8x − 5");
  assert.equal(resolveCurves(graph(["x^3+4x^2-5x+3", "y1''"]))[1].shown, "6x + 8");
});

test("the chain, product and quotient rules", () => {
  const shown = (expr: string) => resolveCurves(graph([expr], { params: [{ name: "a", value: 2, min: -5, max: 5 }] }))[0];
  const chain = shown("d/dx(sin(x^2))");
  assert.equal(chain.shown, "2x·cos(x²)");
  close(chain.fn!(1.3), 2 * 1.3 * Math.cos(1.69));
  assert.equal(shown("d/dx(x sin x)").shown, "x·cos(x) + sin(x)");
  assert.equal(shown("d/dx(ln x)").shown, "1/x");
  assert.ok(Number.isNaN(shown("d/dx(ln x)").fn!(-1)), "no derivative where ln is undefined");
  assert.equal(shown("d/dx(a x^2)").shown, "2ax");
  close(shown("d/dx((x^2+1)/(x-1))").fn!(3), (2 * 3 * 2 - 10) / 4);
  close(shown("d/dx(sqrt(x))").fn!(4), 0.25);
  close(shown("d/dx(e^(2x))").fn!(0.5), 2 * Math.E);
});

test("d alone stays a parameter; d/dx is the operator", () => {
  const params = [{ name: "d", value: 3, min: 0, max: 5 }];
  const [plain, both] = resolveCurves(graph(["dx", "d/dx(d x^2)"], { params }));
  close(plain.fn!(2), 6);
  assert.equal(both.shown, "2dx");
  close(both.fn!(2), 12);
});

test("curves that lean on each other in a circle, or on a curve that isn't there", () => {
  const [a, b, c] = resolveCurves(graph(["y2+1", "d/dx(y1)", "x"]));
  assert.equal(a.error?.code, "cycle");
  assert.equal(b.error?.code, "cycle");
  assert.equal(c.error, null);
  assert.equal(resolveCurves(graph(["y1"]))[0].error?.code, "cycle");
  assert.equal(resolveCurves(graph(["x", "y3+1"]))[1].error?.code, "ref");
});

test("a label names its curve: f(x)", () => {
  const curves = resolveCurves(graph([{ expr: "x^2", label: "f(x)" }, "f'", "f(2x)"]));
  assert.equal(curves[1].shown, "2x");
  close(curves[2].fn!(3), 36);
});

test("∫ with a reference: shaded under the curve, or its running total", () => {
  let fig = graph(["x^3+4x^2-5x+3", "x"]);
  fig = { ...fig, ...typeFormula(fig, 1, typed("\\int_{0}^{2}y_1\\differentialD x")) };
  assert.deepEqual(fig.functions![1], { expr: "y1", integral: { from: 0, to: 2 } });
  assert.deepEqual(fig.areas, [{ fn: 1, from: 0, to: 2 }]);
  const definite = resolveCurves(fig)[1];
  close(definite.fn!(1.5), 1.5 ** 3 + 4 * 1.5 ** 2 - 7.5 + 3);
  assert.equal(definite.shown, "10.6667"); // 4 + 32/3 − 10 + 6
  assert.equal(formulaText(fig.functions![1]), "int_0^2 y_1 dx");
  assert.match(renderGraph(fig).svg, /fill-opacity="0.85"/);

  fig = { ...fig, ...typeFormula(fig, 1, typed("\\int_{0}^{x}y_1\\differentialD t")) };
  const running = resolveCurves(fig)[1];
  assert.equal(running.shown, "x⁴/4 + 4x³/3 − 5x²/2 + 3x");
  close(running.fn!(2), 4 + 32 / 3 - 10 + 6);

  // No textbook antiderivative: drawn from the numbers, no formula shown.
  const [bell] = resolveCurves(graph([{ expr: "e^(-x^2)", integral: { from: 0 } }]));
  assert.equal(bell.shown, null);
  close(bell.fn!(10), Math.sqrt(Math.PI) / 2, 1e-6);
  // Its derivative is its integrand again.
  assert.equal(resolveCurves(graph([{ expr: "e^(-x^2)", integral: { from: 0 } }, "y1'"]))[1].shown, "e^(−x²)");
});

test("removing a curve keeps the others meaning the same", () => {
  const fig = graph(["x^2", "d/dx(y1)", "y2+y3", "1"]);
  const after = withoutFunction(fig, 0);
  assert.deepEqual(after.functions!.map((f) => f.expr), ["d/dx ((x^2))", "y1+y2", "1"]);
  assert.equal(resolveCurves({ ...fig, ...after })[0].shown, "2x");
  // An integral can't be written inline: its users are flagged instead.
  const gone = withoutFunction(graph([{ expr: "x", integral: { from: 0 } }, "y1+1"]), 0);
  assert.equal(resolveCurves({ ...graph([]), ...gone })[0].error?.code, "ref");
});

test("a stored formula goes back into the field and reads the same", () => {
  for (const expr of ["d/dx y1", "d/dx (x^3+4x^2)", "y1'", "2y2+1", "y12"]) {
    const back = canonical(typed(mathlive.convertAsciiMathToLatex(formulaText({ expr }))));
    assert.equal(back.replace(/\s+/g, ""), expr.replace(/\s+/g, ""), expr);
  }
});
