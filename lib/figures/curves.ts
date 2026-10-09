import { antiderivative, hasOpaque, show, simplify } from "./calculus";
import { ExprError, canonical, compileNode, derivative, parse, substitute, type Fn, type Node } from "./expr";
import { accumulate } from "./integral";
import type { GraphFigure } from "./types";

/**
 * A graph's curves as functions, each able to use the others: y1, y2… by
 * place, or the name its label gives ("f" for "f(x)"). "y2 = d/dx(y1)" is
 * worked out symbolically (lib/figures/calculus shows it: 3x² + 8x − 5); an
 * integral's running total is a formula where it is a textbook one, else
 * numbers. The renderer, the editor and the PDF route all draw from here.
 */

/** Letters a label may name a curve by: none of them a parameter, x, e, t or y. */
export const LABEL_NAMES = ["f", "g", "h", "r", "s", "u", "v", "w"];

/** "f(x)" or "f" names its curve f; other labels name nothing. */
export function labelName(label?: string): string | null {
  const m = /^\s*([a-z])\s*(?:\(\s*x\s*\))?\s*$/.exec((label ?? "").toLowerCase());
  return m && LABEL_NAMES.includes(m[1]) ? m[1] : null;
}

/** Every name a curve can be referred to by: y1 → 0, f → 0. */
export function curveNames(spec: GraphFigure): Record<string, number> {
  const names: Record<string, number> = {};
  (spec.functions ?? []).forEach((f, i) => {
    names[`y${i + 1}`] = i;
    const label = labelName(f.label);
    if (label && !(label in names)) names[label] = i;
  });
  return names;
}

export type Curve = {
  fn: Fn | null;
  error: { code?: "ref" | "cycle"; message: string } | null;
  /** The worked-out formula (a derivative, a reference, a running integral) or a definite integral's value, for "= …". */
  shown: string | null;
};

/** Does the formula lean on something to work out: a curve, a d/dx? */
function worked(node: Node): boolean {
  switch (node.k) {
    case "ref":
    case "d":
      return true;
    case "num":
    case "x":
    case "const":
    case "param":
    case "opaque":
      return false;
    case "fn":
      return worked(node.arg);
    case "neg":
      return worked(node.a);
    default:
      return worked(node.a) || worked(node.b);
  }
}

/** Running totals by integrand and start, kept: a figure is drawn several times over. */
const totals = new Map<string, Fn>();
function cachedTotal(integrand: Node, from: number, params: Record<string, number>): Fn {
  const fn = () => accumulate(compileNode(integrand, params), from);
  if (hasOpaque(integrand)) return fn();
  const key = JSON.stringify([show(integrand), from, params]);
  let F = totals.get(key);
  if (!F) {
    F = fn();
    if (totals.size >= 16) totals.delete(totals.keys().next().value!);
    totals.set(key, F);
  }
  return F;
}

/** F(x) = ∫ from `from` to x: A(x) − A(from) when A is a textbook antiderivative, else numbers. */
function runningIntegral(integrand: Node, from: number, params: Record<string, number>): Node {
  const A = antiderivative(integrand);
  if (A) {
    const F: Node = { k: "sub", a: A, b: substitute(A, { k: "num", v: from }, params) };
    try {
      if (Number.isFinite(compileNode(F, params)(from))) return F;
    } catch {
      /* a parameter without a value: the numbers below */
    }
  }
  return { k: "opaque", fn: cachedTotal(integrand, from, params), d: integrand };
}

export function resolveCurves(spec: GraphFigure): Curve[] {
  const functions = spec.functions ?? [];
  const params = Object.fromEntries((spec.params ?? []).map((p) => [p.name, p.value]));
  const names = curveNames(spec);
  const parsed: (Node | ExprError | undefined)[] = [];
  const trees: (Node | ExprError | undefined)[] = [];
  const visiting = new Set<number>();

  const read = (i: number): Node => {
    const memo = parsed[i];
    if (memo instanceof ExprError) throw memo;
    if (memo) return memo;
    try {
      return (parsed[i] = parse(functions[i].expr, { params: Object.keys(params), curves: Object.keys(names) }));
    } catch (e) {
      throw (parsed[i] = e instanceof ExprError ? e : new ExprError(String(e), 0));
    }
  };

  /** Curve i's tree in x, references and d/dx worked out. */
  const tree = (i: number): Node => {
    const memo = trees[i];
    if (memo instanceof ExprError) throw memo;
    if (memo) return memo;
    if (visiting.has(i)) throw new ExprError("Curves refer to each other in a circle", 0, "cycle");
    visiting.add(i);
    try {
      const own = expand(read(i));
      const integral = functions[i].integral;
      return (trees[i] = integral && integral.to === undefined ? runningIntegral(own, integral.from, params) : own);
    } catch (e) {
      throw (trees[i] = e instanceof ExprError ? e : new ExprError(String(e), 0));
    } finally {
      visiting.delete(i);
    }
  };

  const expand = (node: Node): Node => {
    switch (node.k) {
      case "ref": {
        const j = names[node.name];
        if (j === undefined) throw new ExprError(`No curve ${node.name}`, 0, "ref");
        let t = tree(j);
        // y1'': each derivative only where the one before it is defined.
        for (let n = 0; n < node.order; n++) t = { k: "guard", a: t, b: derivative(t) };
        return substitute(t, expand(node.arg), params);
      }
      case "d": {
        const inner = expand(node.a);
        return { k: "guard", a: inner, b: derivative(inner) };
      }
      case "num":
      case "x":
      case "const":
      case "param":
      case "opaque":
        return node;
      case "fn":
        return { ...node, arg: expand(node.arg) };
      case "neg":
        return { ...node, a: expand(node.a) };
      default:
        return { ...node, a: expand(node.a), b: expand(node.b) };
    }
  };

  return functions.map((f, i): Curve => {
    try {
      const t = tree(i);
      const fn = compileNode(t, params);
      const integral = f.integral;
      if (integral?.to !== undefined) {
        const area = accumulate(fn, integral.from)(integral.to);
        return { fn, error: null, shown: Number.isFinite(area) ? show({ k: "num", v: area }) : null };
      }
      const tidy = worked(read(i)) || integral ? simplify(t) : null;
      return { fn, error: null, shown: tidy && !hasOpaque(tidy) ? show(tidy) : null };
    } catch (e) {
      const err = e instanceof ExprError ? e : new ExprError(e instanceof Error ? e.message : "Invalid expression", 0);
      return { fn: null, error: { code: err.code, message: err.message }, shown: null };
    }
  });
}

/**
 * Curve i removed: the others keep meaning the same. A reference to it
 * becomes its formula in brackets (or, for an integral, a name with no
 * curve, which the editor flags), and the higher numbers move down one.
 */
function renumberWithout(spec: GraphFigure, i: number): string[] {
  const functions = spec.functions ?? [];
  const removed = functions[i];
  const shift = (expr: string, inline: string) =>
    canonical(expr).replace(/y(\d+)/g, (m, n: string) => {
      const k = Number(n);
      return k === i + 1 ? inline : k > i + 1 ? `y${k - 1}` : `y${k}`;
    });
  const inline = removed && !removed.integral && removed.expr.trim() ? `(${shift(removed.expr, "y0")})` : "y0";

  return functions.filter((_, k) => k !== i).map((f) => shift(f.expr, inline));
}

/** A curve removed: its areas go too, the others keep pointing at their curves, and formulas that used it keep their meaning. */
export function withoutFunction(spec: GraphFigure, i: number): Pick<GraphFigure, "functions" | "areas"> {
  const shift = (k: number) => (k > i ? k - 1 : k);
  const areas = (spec.areas ?? [])
    .filter((a) => a.fn !== i && a.other !== i)
    .map((a) => ({ ...a, fn: shift(a.fn), ...(a.other !== undefined ? { other: shift(a.other) } : {}) }));
  const exprs = renumberWithout(spec, i);
  const functions = (spec.functions ?? []).filter((_, k) => k !== i).map((f, k) => (exprs[k] === f.expr ? f : { ...f, expr: exprs[k] }));

  return { functions, areas: areas.length ? areas : undefined };
}
