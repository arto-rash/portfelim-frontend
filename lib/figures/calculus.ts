import { FUNCTIONS, compileNode, hasX, type FnName, type Node } from "./expr";

/**
 * Worked-out formulas for the graph editor's "= …" line: a tree tidied into
 * a sum of terms (like terms collected, 0 and 1 dropped, small products of
 * sums multiplied out), printed as a textbook prints it: 3x² + 8x − 5.
 * Also the antiderivative where it is a textbook one (polynomials, sin, cos,
 * eˣ, 1/x); anything else is left to the numbers.
 */

type Factor = { base: Node; e: number };
type Term = { c: number; f: Map<string, Factor> };
type Sum = Map<string, Term>;

const num = (v: number): Node => ({ k: "num", v });
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b));

const termKey = (f: Map<string, Factor>) =>
  [...f.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([k, { e }]) => `${k}^${e}`)
    .join("*");

function add(into: Sum, t: Term, sign = 1) {
  if (t.c === 0) return;
  const key = termKey(t.f);
  const had = into.get(key);
  const c = (had?.c ?? 0) + sign * t.c;
  if (near(c, 0)) into.delete(key);
  else into.set(key, { c, f: t.f });
}

const single = (t: Term): Sum => {
  const s: Sum = new Map();
  add(s, t);
  return s;
};

const constant = (v: number): Sum => single({ c: v, f: new Map() });

function times(a: Term, b: Term): Term {
  const f = new Map(a.f);
  for (const [k, { base, e }] of b.f) {
    const e2 = (f.get(k)?.e ?? 0) + e;
    if (near(e2, 0)) f.delete(k);
    else f.set(k, { base, e: e2 });
  }
  return { c: a.c * b.c, f };
}

function product(a: Sum, b: Sum): Sum | null {
  if (a.size * b.size > 36) return null;
  const out: Sum = new Map();
  for (const x of a.values()) for (const y of b.values()) add(out, times(x, y));
  return out;
}

/** One factor (an atom: x, a, sin(x), (x+1)…) to the power e, as a sum. */
function atom(base: Node, e = 1): Sum {
  const key = show(base);
  return single({ c: 1, f: new Map([[key, { base, e }]]) });
}

/** A term's power, when it stays one term: (3x²)² = 9x⁴. */
function termPower(t: Term, n: number): Term | null {
  const c = Math.pow(t.c, n);
  if (!Number.isFinite(c)) return null;
  const f = new Map<string, Factor>();
  for (const [k, { base, e }] of t.f) f.set(k, { base, e: e * n });
  return { c, f };
}

/** Its value if it holds no x and no parameter: ln(e) = 1, sin(0) = 0. */
function value(node: Node): number | null {
  if (hasX(node) || hasParam(node)) return null;
  try {
    const v = compileNode(node)(0);
    return Number.isFinite(v) ? v : null;
  } catch {
    return null;
  }
}

function hasParam(node: Node): boolean {
  switch (node.k) {
    case "param":
      return true;
    case "num":
    case "x":
    case "const":
    case "opaque":
      return false;
    case "fn":
      return hasParam(node.arg);
    case "neg":
    case "d":
      return hasParam(node.a);
    case "ref":
      return true;
    default:
      return hasParam(node.a) || hasParam(node.b);
  }
}

function toSum(node: Node): Sum {
  switch (node.k) {
    case "num":
      return constant(node.v);
    case "x":
    case "param":
    case "const":
    case "opaque":
      return atom(node);
    case "neg": {
      const out: Sum = new Map();
      for (const t of toSum(node.a).values()) add(out, t, -1);
      return out;
    }
    case "add":
    case "sub": {
      const out: Sum = new Map();
      for (const t of toSum(node.a).values()) add(out, t);
      for (const t of toSum(node.b).values()) add(out, t, node.k === "add" ? 1 : -1);
      return out;
    }
    case "mul": {
      const a = toSum(node.a);
      const b = toSum(node.b);
      return product(a, b) ?? atom({ k: "mul", a: fromSum(a), b: fromSum(b) });
    }
    case "div": {
      const a = toSum(node.a);
      const b = toSum(node.b);
      if (b.size === 0) return atom({ k: "div", a: fromSum(a), b: num(0) });
      const inverse = b.size === 1 ? termPower([...b.values()][0], -1) : null;
      return product(a, inverse ? single(inverse) : atom(fromSum(b), -1)) ?? atom({ k: "div", a: fromSum(a), b: fromSum(b) });
    }
    case "pow": {
      const base = toSum(node.a);
      const exp = simplify(node.b);
      const v = value(exp);
      if (v === null) return atom({ k: "pow", a: fromSum(base), b: exp });
      if (v === 0) return constant(1);
      if (base.size === 0) return v > 0 ? constant(0) : atom({ k: "pow", a: num(0), b: exp });
      if (base.size === 1) {
        const t = termPower([...base.values()][0], v);
        // A negative number to a fractional power is no real number: kept as written.
        if (t && (Number.isInteger(v) || [...base.values()][0].c > 0)) return single(t);
      }
      if (Number.isInteger(v) && v >= 2 && v <= 4) {
        let out: Sum | null = base;
        for (let i = 1; i < v && out; i++) out = product(out, base);
        if (out) return out;
      }
      return atom(fromSum(base), v);
    }
    case "fn": {
      const arg = simplify(node.arg);
      const v = value(arg);
      if (v !== null) {
        const r = FUNCTIONS[node.name](v);
        if (Number.isFinite(r) && near(r, Math.round(r))) return constant(Math.round(r));
      }
      if (node.name === "ln" && arg.k === "const" && arg.name === "e") return constant(1);
      return atom({ k: "fn", name: node.name, arg });
    }
    case "guard":
      return toSum(node.b);
    case "d":
    case "ref":
      return atom(node);
  }
}

/** A rational p/q with a small q, for coefficients: 1/4, −2/3. */
function rational(c: number): [number, number] | null {
  for (let q = 1; q <= 12; q++) if (near(c * q, Math.round(c * q))) return [Math.round(c * q), q];
  return null;
}

/** x's power in a term, for ordering: 3x² + 8x − 5. */
function degree(t: Term): number {
  let d = 0;
  let other = false;
  for (const { base, e } of t.f.values()) {
    if (base.k === "x") d += e;
    else if (hasX(base)) other = true;
  }
  return d + (other ? 0.5 : 0);
}

const factorOrder = (f: Factor) => (f.base.k === "param" || f.base.k === "const" ? 0 : f.base.k === "x" ? 1 : f.base.k === "fn" ? 3 : 2);

function fromTerm(t: Term): { node: Node; negative: boolean } {
  const factors = [...t.f.values()].sort((a, b) => factorOrder(a) - factorOrder(b) || (show(a.base) < show(b.base) ? -1 : 1));
  const power = (f: Factor, e: number): Node => (e === 1 ? f.base : { k: "pow", a: f.base, b: num(e) });
  const ups = factors.filter((f) => f.e > 0).map((f) => power(f, f.e));
  const downs = factors.filter((f) => f.e < 0).map((f) => power(f, -f.e));
  const r = rational(Math.abs(t.c));
  const [p, q] = r ?? [Math.abs(t.c), 1];
  let top: Node | null = p === 1 && ups.length ? null : num(Math.round(p * 1e4) / 1e4);
  for (const u of ups) top = top ? { k: "mul", a: top, b: u } : u;
  let bottom: Node | null = q === 1 ? null : num(q);
  for (const d of downs) bottom = bottom ? { k: "mul", a: bottom, b: d } : d;

  return { node: bottom ? { k: "div", a: top!, b: bottom } : top!, negative: t.c < 0 };
}

function fromSum(s: Sum): Node {
  const terms = [...s.values()].sort((a, b) => degree(b) - degree(a));
  if (!terms.length) return num(0);
  let out: Node | null = null;
  for (const t of terms) {
    const { node, negative } = fromTerm(t);
    out = out ? { k: negative ? "sub" : "add", a: out, b: node } : negative ? { k: "neg", a: node } : node;
  }
  return out!;
}

/** The tree tidied: like terms collected, 0s and 1s gone. For showing; guards dropped. */
export function simplify(node: Node): Node {
  return fromSum(toSum(node));
}

/** Does the tree hold a curve known only by numbers? Then there is no formula to show. */
export function hasOpaque(node: Node): boolean {
  switch (node.k) {
    case "opaque":
      return true;
    case "num":
    case "x":
    case "const":
    case "param":
      return false;
    case "fn":
      return hasOpaque(node.arg);
    case "neg":
    case "d":
      return hasOpaque(node.a);
    case "ref":
      return hasOpaque(node.arg);
    default:
      return hasOpaque(node.a) || hasOpaque(node.b);
  }
}

// ——— Printing ———

const SUPERSCRIPT: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻" };

function numberText(v: number): string {
  const r = Math.round(v * 1e4) / 1e4;
  return String(r).replace("-", "−");
}

const PREC: Partial<Record<Node["k"], number>> = { add: 1, sub: 1, neg: 2, mul: 3, div: 3, pow: 4 };
const prec = (n: Node) => (n.k === "num" && n.v < 0 ? 2 : (PREC[n.k] ?? 5));

/** As a textbook prints it: 3x² + 8x − 5, sin(x²)·2x, √x, eˣ. */
export function show(node: Node): string {
  const wrap = (n: Node, min: number) => (prec(n) < min ? `(${show(n)})` : show(n));
  switch (node.k) {
    case "num":
      return numberText(node.v);
    case "x":
      return "x";
    case "param":
      return node.name;
    case "const":
      return node.name === "pi" ? "π" : "e";
    case "fn": {
      const arg = show(node.arg);
      const simple = node.arg.k === "x" || node.arg.k === "param" || node.arg.k === "const" || (node.arg.k === "num" && node.arg.v >= 0);
      if (node.name === "sqrt") return simple ? `√${arg}` : `√(${arg})`;
      if (node.name === "cbrt") return simple ? `∛${arg}` : `∛(${arg})`;
      if (node.name === "abs") return `|${arg}|`;
      if (node.arg.k === "fn" && node.arg.name === "abs") return `${node.name}${arg}`;
      if (node.name === "exp") return node.arg.k === "x" ? "eˣ" : `e^(${arg})`;
      return `${node.name}(${arg})`;
    }
    case "neg":
      return `−${wrap(node.a, 3)}`;
    case "add":
      return `${show(node.a)} + ${wrap(node.b, 2)}`;
    case "sub":
      return `${show(node.a)} − ${wrap(node.b, 2)}`;
    case "mul": {
      const a = wrap(node.a, 3);
      const b = wrap(node.b, 4);
      // 3x, ax, 2sin(x), x·sin(x): a "·" where a number would run into the one before, or a name into a letter.
      const named = node.b.k === "fn" && !["sqrt", "cbrt", "abs"].includes(node.b.name) && !/^[0-9.]+$/.test(a);
      return /^[0-9−]/.test(b) || named ? `${a}·${b}` : `${a}${b}`;
    }
    case "div":
      return `${wrap(node.a, 3)}/${wrap(node.b, 4)}`;
    case "pow": {
      const base = wrap(node.a, 5);
      const e = node.b;
      if (e.k === "x") return `${base}ˣ`;
      if (e.k === "num" && Number.isInteger(e.v) && Math.abs(e.v) < 100) return base + [...String(e.v)].map((ch) => SUPERSCRIPT[ch]).join("");
      const r = e.k === "num" ? rational(e.v) : null;
      return r && r[1] > 1 ? `${base}^(${r[0]}/${r[1]})` : `${base}^${wrap(e, 5)}`;
    }
    case "guard":
      return show(node.b);
    case "d":
      return `(${show(node.a)})′`;
    case "ref":
      return node.name;
    case "opaque":
      return "…";
  }
}

// ——— Antiderivative ———

const fnOf = (name: FnName): Node => ({ k: "fn", name, arg: { k: "x" } });

/** ∫ of one term, or null if it isn't a textbook one. */
function integrateTerm(t: Term): Sum | null {
  const moving = [...t.f.entries()].filter(([, f]) => hasX(f.base));
  const still: Term = { c: t.c, f: new Map([...t.f.entries()].filter(([, f]) => !hasX(f.base))) };
  const x = { k: "x" } as const;
  if (moving.length === 0) return single(times(still, [...atom(x).values()][0]));
  if (moving.length > 1) return null;
  const [, { base, e }] = moving[0];
  const by = (s: Sum, c = 1): Sum => {
    const out: Sum = new Map();
    for (const u of s.values()) add(out, times({ ...still, c: still.c * c }, u));
    return out;
  };
  if (base.k === "x") return e === -1 ? by(atom({ k: "fn", name: "ln", arg: { k: "fn", name: "abs", arg: x } })) : by(atom(x, e + 1), 1 / (e + 1));
  if (e !== 1) return null;
  const isX = (n: Node) => n.k === "x";
  if (base.k === "fn" && isX(base.arg)) {
    if (base.name === "sin") return by(atom(fnOf("cos")), -1);
    if (base.name === "cos") return by(atom(fnOf("sin")));
    if (base.name === "exp") return by(atom(fnOf("exp")));
    if (base.name === "sqrt") return by(atom(x, 1.5), 2 / 3);
    if (base.name === "cbrt") return by(atom(x, 4 / 3), 3 / 4);
  }
  if (base.k === "pow" && base.a.k === "const" && base.a.name === "e" && isX(base.b)) return by(atom(base));
  return null;
}

/** An antiderivative A with A' = node (no + C), or null when it isn't a textbook one. */
export function antiderivative(node: Node): Node | null {
  if (hasOpaque(node)) return null;
  const out: Sum = new Map();
  for (const t of toSum(node).values()) {
    const part = integrateTerm(t);
    if (!part) return null;
    for (const u of part.values()) add(out, u);
  }
  return fromSum(out);
}
