/**
 * Expressions in x, as teachers and the model write them: "x^2-4x+3",
 * "2sin(x)", "3(x+1)^2", "1/x", "sqrt(x)", "|x-2|", "e^-x" — and, on a
 * graph with several curves, "d/dx(y1)", "y1'", "2y2+1".
 *
 * A small recursive-descent parser to a tree, compiled to closures — no
 * eval, nothing reachable but arithmetic. The backend allows the same
 * alphabet (App\Support\FigureSpec::EXPR); this decides what it means.
 *
 *   sum     := product (("+" | "-") product)*
 *   product := unary (("*" | "/") unary | implicit unary)*
 *   unary   := ("-" | "+") unary | power
 *   power   := postfix ("^" unary)?          right-associative; -x^2 = -(x^2)
 *   postfix := primary "'"*                  a derivative: (x^2)' = 2x
 *   primary := number | "x" | "pi" | "e" | param | fn primary | "d/dx" primary
 *            | curve "'"* ("(" sum ")")? | "(" sum ")" | "|" sum "|"
 *
 * Implicit multiplication covers "2x", "3(x+1)", "x(x-1)", "2sin(x)", "(x+1)(x-1)".
 * "d/dx" is the operator even though d is a parameter letter; d alone stays one.
 * Curves (y1, y2… and a name from a label, "f") are read only where the
 * graph passes them in (lib/figures/curves.ts), which also resolves them.
 */

export type Fn = (x: number) => number;

/** Why an expression can't be read. code: a curve that doesn't exist, or curves that lean on each other in a circle. */
export class ExprError extends Error {
  constructor(
    message: string,
    public readonly at: number,
    public readonly code?: "ref" | "cycle",
  ) {
    super(message);
  }
}

export const FUNCTIONS = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  cot: (v: number) => 1 / Math.tan(v),
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  ln: Math.log,
  log: Math.log10,
  exp: Math.exp,
} satisfies Record<string, Fn>;

export type FnName = keyof typeof FUNCTIONS;

const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E };

/** Letters a teacher may use as parameters ("a(x-b)^2+c"), which students can then slide in the quiz. */
export const PARAM_NAMES = ["a", "b", "c", "d", "k", "m", "n", "p", "q"];

/** An expression as a tree. "guard" is b where a is defined: a derivative exists only where its function does. */
export type Node =
  | { k: "num"; v: number }
  | { k: "x" }
  | { k: "const"; name: "pi" | "e" }
  | { k: "param"; name: string }
  | { k: "fn"; name: FnName; arg: Node }
  | { k: "neg"; a: Node }
  | { k: "add" | "sub" | "mul" | "div" | "pow"; a: Node; b: Node }
  | { k: "d"; a: Node }
  | { k: "ref"; name: string; arg: Node; order: number }
  | { k: "guard"; a: Node; b: Node }
  /** A curve known only by its values (an ∫ without a formula), with its derivative when known. */
  | { k: "opaque"; fn: Fn; d?: Node };

/**
 * MathLive's ways of writing these, in one spelling: y_1 / y_(12) → y1,
 * f^′ → f', (d)/(d x) → d/dx, (d y_1)/(d x) → d/dx(y1).
 */
export function canonical(source: string): string {
  return source
    .replace(/\^\s*\(?\s*([′']+)\s*\)?/g, (_m, p: string) => "'".repeat(p.length))
    .replace(/′/g, "'")
    .replace(/y\s*_\s*(?:\(\s*(\d+)\s*\)|(\d))/g, (_m, many: string | undefined, one: string | undefined) => `y${many ?? one}`)
    .replace(/\(\s*d\s+([^()]+?)\s*\)\s*\/\s*\(\s*d\s*([xt])\s*\)/g, "d/d$2($1)")
    .replace(/\(\s*d\s*\)\s*\/\s*\(\s*d\s*([xt])\s*\)\s*/g, "d/d$1 ")
    .replace(/(?<![a-z])d\s*\/\s*d\s*([xt])\s*/g, "d/d$1 ")
    .trim();
}

type Token = { kind: "num" | "id" | "ref" | "op"; text: string; value?: number; at: number };

/** What a name may be: the parameters in use, and the curves that can be referred to. */
type Names = { params?: string[]; curves?: string[]; lenient?: boolean };

function tokenize(source: string, { params = [], curves = [], lenient = false }: Names): Token[] {
  const tokens: Token[] = [];
  const s = canonical(source.toLowerCase().replace(/[−–]/g, "-").replace(/[·×⋅]/g, "*").replace(/π/g, "pi"));
  const names = [...Object.keys(FUNCTIONS), ...Object.keys(CONSTANTS), "x", ...params, ...curves].sort((a, b) => b.length - a.length);
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    const rest = s.slice(i);
    const derivative = /^d\s*\/\s*d\s*x/.exec(rest);
    if (/\s/.test(ch)) {
      i++;
    } else if (derivative) {
      tokens.push({ kind: "op", text: "d/dx", at: i });
      i += derivative[0].length;
    } else if (/[0-9.]/.test(ch)) {
      const m = /^(\d+\.?\d*|\.\d+)/.exec(rest);
      if (!m) throw new ExprError(`Unexpected "${ch}"`, i);
      tokens.push({ kind: "num", text: m[0], value: Number(m[0]), at: i });
      i += m[0].length;
    } else if (/[a-z]/.test(ch)) {
      // Longest known name first, so "sinx" reads as sin x and "xx" as x·x.
      const name = names.find((n) => rest.startsWith(n));
      const curve = /^y\d+/.exec(rest)?.[0];
      if (curve && !curves.includes(curve)) {
        if (!lenient) throw new ExprError(`No curve ${curve}`, i, "ref");
        i += curve.length;
        continue;
      }
      if (!name) {
        if (!lenient) throw new ExprError(`Unknown name at "${rest.slice(0, 6)}"`, i);
        i++;
        continue;
      }
      tokens.push({ kind: curves.includes(name) ? "ref" : "id", text: name, at: i });
      i += name.length;
    } else if ("+-*/^()|'".includes(ch)) {
      tokens.push({ kind: "op", text: ch, at: i });
      i++;
    } else {
      throw new ExprError(`Unexpected "${ch}"`, i);
    }
  }

  return tokens;
}

export function parse(source: string, names: Names = {}): Node {
  if (source.length > 120) throw new ExprError("Expression too long", 120);
  const tokens = tokenize(source, names);
  if (tokens.length === 0) throw new ExprError("Empty expression", 0);
  let pos = 0;
  /** Inside |…|, a "|" closes rather than opens. */
  let absDepth = 0;
  const params = names.params ?? [];

  const peek = () => tokens[pos];
  const isOp = (t: Token | undefined, text: string) => t?.kind === "op" && t.text === text;

  /** Can this token begin a factor that is multiplied implicitly? */
  const startsPrimary = (t: Token | undefined) =>
    !!t && (t.kind === "num" || t.kind === "id" || t.kind === "ref" || isOp(t, "(") || isOp(t, "d/dx") || (isOp(t, "|") && absDepth === 0));

  function sum(): Node {
    let left = product();
    while (isOp(peek(), "+") || isOp(peek(), "-")) {
      const op = tokens[pos++].text;
      left = { k: op === "+" ? "add" : "sub", a: left, b: product() };
    }
    return left;
  }

  function product(): Node {
    let left = unary();
    for (;;) {
      const t = peek();
      if (isOp(t, "*") || isOp(t, "/")) {
        pos++;
        left = { k: t!.text === "*" ? "mul" : "div", a: left, b: unary() };
      } else if (startsPrimary(t)) {
        left = { k: "mul", a: left, b: power() };
      } else {
        return left;
      }
    }
  }

  function unary(): Node {
    if (isOp(peek(), "-")) {
      pos++;
      return { k: "neg", a: unary() };
    }
    if (isOp(peek(), "+")) {
      pos++;
      return unary();
    }
    return power();
  }

  function power(): Node {
    let base = primary();
    while (isOp(peek(), "'")) {
      pos++;
      base = { k: "d", a: base };
    }
    if (isOp(peek(), "^")) {
      pos++;
      return { k: "pow", a: base, b: unary() };
    }
    return base;
  }

  function primary(): Node {
    const t = tokens[pos];
    if (!t) throw new ExprError("Unexpected end", source.length);

    if (t.kind === "num") {
      pos++;
      return { k: "num", v: t.value! };
    }
    if (t.kind === "ref") {
      pos++;
      let order = 0;
      while (isOp(peek(), "'")) {
        pos++;
        order++;
      }
      // y1(2x): the curve at 2x; y1 alone is the curve at x.
      return { k: "ref", name: t.text, order, arg: isOp(peek(), "(") ? primary() : { k: "x" } };
    }
    if (isOp(t, "d/dx")) {
      pos++;
      return { k: "d", a: isOp(peek(), "(") ? primary() : power() };
    }
    if (t.kind === "id") {
      pos++;
      if (t.text === "x") return { k: "x" };
      if (params.includes(t.text)) return { k: "param", name: t.text };
      if (t.text in CONSTANTS) return { k: "const", name: t.text as "pi" | "e" };
      // "sin(x)", and "sin x" / "sin2x" as textbooks write them.
      return { k: "fn", name: t.text as FnName, arg: isOp(peek(), "(") ? primary() : power() };
    }
    if (isOp(t, "(")) {
      pos++;
      const inner = sum();
      if (!isOp(peek(), ")")) throw new ExprError('Missing ")"', peek()?.at ?? source.length);
      pos++;
      return inner;
    }
    if (isOp(t, "|") && absDepth === 0) {
      pos++;
      absDepth++;
      const inner = sum();
      absDepth--;
      if (!isOp(peek(), "|")) throw new ExprError('Missing "|"', peek()?.at ?? source.length);
      pos++;
      return { k: "fn", name: "abs", arg: inner };
    }
    throw new ExprError(`Unexpected "${t.text}"`, t.at);
  }

  const tree = sum();
  if (pos < tokens.length) throw new ExprError(`Unexpected "${tokens[pos].text}"`, tokens[pos].at);

  return tree;
}

/** The tree as a function of x. Curves must be resolved first; a d/dx is worked out here. */
export function compileNode(node: Node, params: Record<string, number> = {}): Fn {
  switch (node.k) {
    case "num": {
      const v = node.v;
      return () => v;
    }
    case "x":
      return (x) => x;
    case "const": {
      const v = CONSTANTS[node.name];
      return () => v;
    }
    case "param": {
      const v = params[node.name];
      if (v === undefined) throw new ExprError(`Unknown name at "${node.name}"`, 0);
      return () => v;
    }
    case "fn": {
      const f = FUNCTIONS[node.name];
      const arg = compileNode(node.arg, params);
      return (x) => f(arg(x));
    }
    case "neg": {
      const a = compileNode(node.a, params);
      return (x) => -a(x);
    }
    case "add":
    case "sub":
    case "mul":
    case "div":
    case "pow": {
      const a = compileNode(node.a, params);
      const b = compileNode(node.b, params);
      if (node.k === "add") return (x) => a(x) + b(x);
      if (node.k === "sub") return (x) => a(x) - b(x);
      if (node.k === "mul") return (x) => a(x) * b(x);
      if (node.k === "div") return (x) => a(x) / b(x);
      return (x) => Math.pow(a(x), b(x));
    }
    case "guard": {
      const a = compileNode(node.a, params);
      const b = compileNode(node.b, params);
      return (x) => (Number.isFinite(a(x)) ? b(x) : NaN);
    }
    case "opaque":
      return node.fn;
    case "d":
      return compileNode(derivative(node.a), params);
    case "ref":
      throw new ExprError(`No curve ${node.name}`, 0, "ref");
  }
}

export function compile(source: string, params: Record<string, number> = {}): Fn {
  return compileNode(parse(source, { params: Object.keys(params) }), params);
}

/** The parameter letters an expression uses, in order of appearance: "a(x-b)^2+c" → a, b, c. */
export function paramsIn(source: string): string[] {
  try {
    const tokens = tokenize(source, { params: PARAM_NAMES, lenient: true });
    return [...new Set(tokens.filter((t) => t.kind === "id" && PARAM_NAMES.includes(t.text)).map((t) => t.text))];
  } catch {
    return [];
  }
}

/** The compiled function, or the reason it cannot be. */
export function tryCompile(source: string, params: Record<string, number> = {}): { fn: Fn; error: null } | { fn: null; error: string } {
  try {
    return { fn: compile(source, params), error: null };
  } catch (e) {
    return { fn: null, error: e instanceof Error ? e.message : "Invalid expression" };
  }
}

// ——— Calculus on the tree ———

const num = (v: number): Node => ({ k: "num", v });
const ZERO = num(0);
const ONE = num(1);
const mul = (a: Node, b: Node): Node => ({ k: "mul", a, b });
const div = (a: Node, b: Node): Node => ({ k: "div", a, b });
const fn = (name: FnName, arg: Node): Node => ({ k: "fn", name, arg });

/** Does it change with x? */
export function hasX(node: Node): boolean {
  switch (node.k) {
    case "x":
    case "opaque":
      return true;
    case "num":
    case "const":
    case "param":
      return false;
    case "fn":
      return hasX(node.arg);
    case "neg":
    case "d":
      return hasX(node.a);
    case "ref":
      return true;
    default:
      return hasX(node.a) || hasX(node.b);
  }
}

/**
 * d/dx of a tree with its curves resolved: sum, product, quotient and chain
 * rules; the parameters are constants. An inner d/dx is worked out first.
 */
export function derivative(node: Node): Node {
  if (!hasX(node)) return ZERO;
  switch (node.k) {
    case "x":
      return ONE;
    case "neg":
      return { k: "neg", a: derivative(node.a) };
    case "add":
    case "sub":
      return { k: node.k, a: derivative(node.a), b: derivative(node.b) };
    case "mul":
      return { k: "add", a: mul(derivative(node.a), node.b), b: mul(node.a, derivative(node.b)) };
    case "div":
      return div({ k: "sub", a: mul(derivative(node.a), node.b), b: mul(node.a, derivative(node.b)) }, { k: "pow", a: node.b, b: num(2) });
    case "pow": {
      const { a, b } = node;
      if (!hasX(b)) return mul(mul(b, { k: "pow", a, b: { k: "sub", a: b, b: ONE } }), derivative(a));
      if (!hasX(a)) return mul(mul(node, fn("ln", a)), derivative(b));
      return mul(node, { k: "add", a: mul(derivative(b), fn("ln", a)), b: div(mul(b, derivative(a)), a) });
    }
    case "fn": {
      const u = node.arg;
      const du = derivative(u);
      const outer: Record<FnName, () => Node> = {
        sin: () => fn("cos", u),
        cos: () => ({ k: "neg", a: fn("sin", u) }),
        tan: () => div(ONE, { k: "pow", a: fn("cos", u), b: num(2) }),
        cot: () => ({ k: "neg", a: div(ONE, { k: "pow", a: fn("sin", u), b: num(2) }) }),
        sqrt: () => div(ONE, mul(num(2), fn("sqrt", u))),
        cbrt: () => div(ONE, mul(num(3), { k: "pow", a: fn("cbrt", u), b: num(2) })),
        abs: () => div(u, fn("abs", u)),
        ln: () => div(ONE, u),
        log: () => div(ONE, mul(u, fn("ln", num(10)))),
        exp: () => fn("exp", u),
      };
      return mul(outer[node.name](), du);
    }
    case "d":
      return derivative(derivative(node.a));
    case "guard":
      return { k: "guard", a: node.a, b: derivative(node.b) };
    case "opaque":
      return node.d ?? { k: "opaque", fn: numericDerivative(node.fn) };
    default:
      // A curve not yet resolved: the caller resolves first.
      throw new ExprError("Unresolved curve", 0, "ref");
  }
}

/** A central difference, for a curve known only by its values. */
function numericDerivative(f: Fn): Fn {
  return (x) => {
    const h = 1e-5 * Math.max(1, Math.abs(x));
    return (f(x + h) - f(x - h)) / (2 * h);
  };
}

/** The tree with x replaced by `arg` (a curve evaluated at 2x, a limit put in). */
export function substitute(node: Node, arg: Node, params: Record<string, number>): Node {
  if (arg.k === "x") return node;
  switch (node.k) {
    case "x":
      return arg;
    case "num":
    case "const":
    case "param":
      return node;
    case "fn":
      return { ...node, arg: substitute(node.arg, arg, params) };
    case "neg":
      return { ...node, a: substitute(node.a, arg, params) };
    case "d":
      return substitute(derivative(node.a), arg, params);
    case "ref":
      return { ...node, arg: substitute(node.arg, arg, params) };
    case "opaque": {
      const inner = compileNode(arg, params);
      const f = node.fn;
      return { k: "opaque", fn: (x) => f(inner(x)), d: node.d ? mul(substitute(node.d, arg, params), derivative(arg)) : undefined };
    }
    default:
      return { ...node, a: substitute(node.a, arg, params), b: substitute(node.b, arg, params) };
  }
}
