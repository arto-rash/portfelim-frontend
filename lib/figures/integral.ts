import { canonical, tryCompile, type Fn } from "./expr";
import type { GraphArea, GraphFigure, GraphFunction } from "./types";

/**
 * An integral typed into a graph's formula field, as MathLive writes it in
 * ASCII ("int _3^4x^3 d x", "int _(-1)^(pi)sin x d x" — a one-character
 * limit bare, a longer one in brackets; after fromAscii).
 *
 *   ∫_a^b f(x) dx  →  the curve f, and the area under it from a to b shaded
 *   ∫_a^x f(t) dt  →  the curve F(x) = ∫_a^x f(t) dt, computed numerically
 *
 * The figure keeps f as the function's expr and the limits as its
 * `integral`; the field shows them again with integralText().
 */

export type GraphIntegral = { from: number; to?: number };

export type FormulaRead =
  | { kind: "plain" }
  | { kind: "integral"; expr: string; integral: GraphIntegral }
  /** limits: missing or not numbers; integrand: nothing after ∫; unsupported: ∑, ∏, lim. */
  | { kind: "error"; reason: "limits" | "integrand" | "unsupported" };

/** A limit: "(…)" with balanced brackets, or one character. Returns it and what follows. */
function limit(s: string): [string, string] | null {
  s = s.trimStart();
  if (s[0] !== "(") return s ? [s[0], s.slice(1)] : null;
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "(") depth++;
    else if (s[i] === ")" && --depth === 0) return [s.slice(1, i), s.slice(i + 1)];
  }

  return null;
}

/** A limit's value: a number, π, a fraction… — anything without x or a letter of its own. */
function limitValue(text: string): number | null {
  const fn = text.trim() ? tryCompile(text).fn : null;
  const v = fn ? fn(NaN) : NaN;

  return Number.isFinite(v) && Math.abs(v) <= 10000 ? v : null;
}

/** The integrand in x: an integral in t ("2t dt") is drawn over x. "t" inside sqrt, cbrt, tan, cot stays. */
const tToX = (expr: string) => expr.replace(/(sqrt|cbrt|tan|cot)|t/g, (m, name: string | undefined) => name ?? "x");
const xToT = (expr: string) => expr.replace(/(exp)|x/g, (m, name: string | undefined) => name ?? "t");

export function readFormula(text: string): FormulaRead {
  const s = text.trim().toLowerCase();
  // ("_" is a word character to \b, so the names are fenced by letters instead.)
  if (/[∑∏]/.test(s) || /(?<![a-z])(sum|prod|lim)(?![a-z])/.test(s)) return { kind: "error", reason: "unsupported" };
  const head = /^(?:int(?![a-z])|∫)\s*/.exec(s);
  if (!head) return { kind: "plain" };

  let rest = s.slice(head[0].length);
  let lower: string | null = null;
  let upper: string | null = null;
  for (let i = 0; i < 2; i++) {
    const mark = rest.trimStart()[0];
    if (mark !== "_" && mark !== "^") break;
    const read = limit(rest.trimStart().slice(1));
    if (!read) return { kind: "error", reason: "limits" };
    if (mark === "_") lower = read[0];
    else upper = read[0];
    rest = read[1];
  }
  if (lower === null || upper === null) return { kind: "error", reason: "limits" };

  const from = limitValue(lower);
  const to = upper.trim() === "x" ? undefined : limitValue(upper);
  if (from === null || to === null) return { kind: "error", reason: "limits" };

  // The differential at the end ("d x", "dt"), if written.
  const integrand = rest.replace(/\s*d\s*[a-z]\s*$/, "").trim();
  if (!integrand) return { kind: "error", reason: "integrand" };
  if (to === undefined) return { kind: "integral", expr: tToX(canonical(integrand)), integral: { from } };

  return { kind: "integral", expr: tToX(canonical(integrand)), integral: { from, to } };
}

/** A limit as the field writes it: 2, (-1.5), (pi), (2pi), (pi/2) — MathLive reads "^pi" as "^p i". */
function limitText(v: number): string {
  for (const den of [1, 2, 3, 4, 6]) {
    const num = (v * den) / Math.PI;
    // Stored numbers keep 4 decimals (backend FigureSpec), so π comes back as 3.1416.
    if (Math.round(num) !== 0 && Math.abs(v - (Math.round(num) * Math.PI) / den) < 6e-5) {
      const n = Math.round(num);
      const text = `${n === 1 ? "" : n === -1 ? "-" : n}pi${den > 1 ? `/${den}` : ""}`;
      return `(${text})`;
    }
  }
  const text = String(Math.round(v * 10000) / 10000);

  return text.length === 1 ? text : `(${text})`;
}

/** A stored formula as MathLive reads it back: d/dx → a fraction, y1 → y₁. */
export const toField = (expr: string) =>
  expr.replace(/d\/d([xt])\s*/g, "(d)/(d $1)").replace(/y(\d+)/g, (_m, n: string) => (n.length > 1 ? `y_(${n})` : `y_${n}`));

/** The field's ASCII for a stored integral: "int_0^2 x^2 dx", "int_0^x 2t dt". */
export function integralText(expr: string, integral: GraphIntegral): string {
  if (integral.to === undefined) return `int_${limitText(integral.from)}^x ${toField(xToT(expr))} dt`;

  return `int_${limitText(integral.from)}^${limitText(integral.to)} ${toField(expr)} dx`;
}

/** Cells of the running total; F at a cell's edge is kept, so each x costs one cell. */
const CELL = 1 / 16;
const MAX_REACH = 2500;

/**
 * F(x) = ∫_a^x f(t) dt. Adaptive Simpson within cells of a running total,
 * filled outwards from a as far as asked. Past a point where f is undefined
 * (ln x below 0) or the integral diverges (1/x across 0, tan across a pole),
 * F is undefined on that side: the curve stops there.
 */
export function accumulate(f: Fn, a: number): Fn {
  const sides: Record<1 | -1, number[]> = { 1: [0], [-1]: [0] };

  return (x) => {
    if (!Number.isFinite(x) || Math.abs(x - a) > MAX_REACH) return NaN;
    const dir: 1 | -1 = x >= a ? 1 : -1;
    const totals = sides[dir];
    const k = Math.floor(Math.abs(x - a) / CELL);
    while (totals.length <= k) {
      const j = totals.length;
      totals.push(totals[j - 1] + integrate(f, a + dir * (j - 1) * CELL, a + dir * j * CELL));
    }

    return totals[k] + integrate(f, a + dir * k * CELL, x);
  };
}

/** ∫_u^v f, or NaN where f is undefined or the integral does not settle. */
function integrate(f: Fn, u: number, v: number): number {
  if (u === v) return 0;
  const fu = f(u);
  const fv = f(v);
  const m = (u + v) / 2;
  const fm = f(m);
  if (![fu, fv, fm].every(Number.isFinite)) return NaN;

  return simpson(f, u, v, fu, fm, fv, ((v - u) / 6) * (fu + 4 * fm + fv), 1e-10, 14);
}

function simpson(f: Fn, u: number, v: number, fu: number, fm: number, fv: number, whole: number, eps: number, depth: number): number {
  const m = (u + v) / 2;
  const lm = (u + m) / 2;
  const rm = (m + v) / 2;
  const flm = f(lm);
  const frm = f(rm);
  if (!Number.isFinite(flm) || !Number.isFinite(frm)) return NaN;
  const left = ((m - u) / 6) * (fu + 4 * flm + fm);
  const right = ((v - m) / 6) * (fm + 4 * frm + fv);
  const diff = left + right - whole;
  if (Math.abs(diff) <= 15 * eps) return left + right + diff / 15;
  // Still far apart on a sliver of the axis: a pole, not a curve.
  if (depth <= 0) return Math.abs(diff) > 1e-6 ? NaN : left + right + diff / 15;

  return simpson(f, u, m, fu, flm, fm, left, eps / 2, depth - 1) + simpson(f, m, v, fm, frm, fv, right, eps / 2, depth - 1);
}

// What the graph editor does with these, kept here as plain functions of the figure.

/** The area an integral shades: the first one under curve i alone. */
export const linkedArea = (spec: GraphFigure, i: number) => (spec.areas ?? []).findIndex((a) => a.fn === i && a.other === undefined);

/**
 * The figure after the teacher typed `text` into curve i's formula field. An
 * integral stores its integrand and limits, and a definite one shades its
 * area (the one already linked keeps its colour). Half-typed, the text is kept
 * as it is and nothing else moves, so the area doesn't blink while typing.
 */
export function typeFormula(spec: GraphFigure, i: number, text: string): Pick<GraphFigure, "functions" | "areas"> {
  const functions = [...(spec.functions ?? [])];
  let areas = [...(spec.areas ?? [])];
  const old = functions[i];
  const linked = linkedArea(spec, i);
  const read = readFormula(text);
  const shaded = old.integral?.to !== undefined;

  if (read.kind === "error") {
    functions[i] = { ...old, expr: text };
  } else if (read.kind === "plain") {
    functions[i] = { ...old, expr: canonical(text), integral: undefined };
    if (shaded && linked >= 0) areas.splice(linked, 1);
  } else {
    const { from, to } = read.integral;
    functions[i] = { ...old, expr: read.expr, integral: read.integral };
    if (to === undefined) {
      if (shaded && linked >= 0) areas.splice(linked, 1);
    } else {
      const bounds = { from: Math.min(from, to), to: Math.max(from, to) };
      if (linked >= 0) areas = areas.map((a, k) => (k === linked ? { ...a, ...bounds } : a));
      else if (areas.length < 3) areas.push({ fn: i, ...bounds });
    }
  }

  return { functions, areas: areas.length ? areas : undefined };
}

/** The field's text for a curve: its integral written out, or its formula (a half-typed one as it is). */
export const formulaText = (f: GraphFunction) => (f.integral && readFormula(f.expr).kind === "plain" ? integralText(f.expr, f.integral) : toField(f.expr));

/** An area changed in the list: a definite integral it shades takes its limits. */
export function withArea(spec: GraphFigure, ai: number, area: GraphArea): Pick<GraphFigure, "functions" | "areas"> {
  const areas = (spec.areas ?? []).map((a, k) => (k === ai ? area : a));
  const functions = spec.functions ?? [];
  const f = functions[area.fn];
  const follows = area.other === undefined && f?.integral?.to !== undefined && linkedArea({ ...spec, areas }, area.fn) === ai;

  return {
    areas,
    functions: follows ? functions.map((g, k) => (k === area.fn ? { ...g, integral: { from: area.from, to: area.to } } : g)) : functions,
  };
}

/** An area removed: a definite integral it shaded becomes its plain curve. */
export function withoutArea(spec: GraphFigure, ai: number): Pick<GraphFigure, "functions" | "areas"> {
  const area = spec.areas![ai];
  const areas = spec.areas!.filter((_, k) => k !== ai);
  const functions = spec.functions ?? [];
  const shaded = area.other === undefined && functions[area.fn]?.integral?.to !== undefined && linkedArea(spec, area.fn) === ai;

  return {
    areas: areas.length ? areas : undefined,
    functions: shaded ? functions.map((g, k) => (k === area.fn ? { ...g, integral: undefined } : g)) : functions,
  };
}
