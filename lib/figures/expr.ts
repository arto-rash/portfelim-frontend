/**
 * Expressions in x, as teachers and the model write them: "x^2-4x+3",
 * "2sin(x)", "3(x+1)^2", "1/x", "sqrt(x)", "|x-2|", "e^-x".
 *
 * A small recursive-descent parser compiled to closures — no eval, nothing
 * reachable but arithmetic. The backend allows the same alphabet
 * (App\Support\FigureSpec::EXPR); this decides what it means.
 *
 *   sum     := product (("+" | "-") product)*
 *   product := unary (("*" | "/") unary | implicit unary)*
 *   unary   := ("-" | "+") unary | power
 *   power   := primary ("^" unary)?          right-associative; -x^2 = -(x^2)
 *   primary := number | "x" | "pi" | "e" | fn primary | "(" sum ")" | "|" sum "|"
 *
 * Implicit multiplication covers "2x", "3(x+1)", "x(x-1)", "2sin(x)", "(x+1)(x-1)".
 */

export type Fn = (x: number) => number;

export class ExprError extends Error {
  constructor(
    message: string,
    public readonly at: number,
  ) {
    super(message);
  }
}

const FUNCTIONS: Record<string, Fn> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  cot: (v) => 1 / Math.tan(v),
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  ln: Math.log,
  log: Math.log10,
  exp: Math.exp,
};

const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E };

/** Letters a teacher may use as parameters ("a(x-b)^2+c"), which students can then slide in the quiz. */
export const PARAM_NAMES = ["a", "b", "c", "d", "k", "m", "n", "p", "q"];

type Token = { kind: "num" | "id" | "op"; text: string; value?: number; at: number };

function tokenize(source: string, params: string[] = []): Token[] {
  const tokens: Token[] = [];
  const s = source.toLowerCase().replace(/[−–]/g, "-").replace(/[·×⋅]/g, "*").replace(/π/g, "pi");
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
    } else if (/[0-9.]/.test(ch)) {
      const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
      if (!m) throw new ExprError(`Unexpected "${ch}"`, i);
      tokens.push({ kind: "num", text: m[0], value: Number(m[0]), at: i });
      i += m[0].length;
    } else if (/[a-z]/.test(ch)) {
      // Longest known name first, so "sinx" reads as sin x and "xx" as x·x.
      const rest = s.slice(i);
      const name = [...Object.keys(FUNCTIONS), ...Object.keys(CONSTANTS), "x", ...params]
        .sort((a, b) => b.length - a.length)
        .find((n) => rest.startsWith(n));
      if (!name) throw new ExprError(`Unknown name at "${rest.slice(0, 6)}"`, i);
      tokens.push({ kind: "id", text: name, at: i });
      i += name.length;
    } else if ("+-*/^()|".includes(ch)) {
      tokens.push({ kind: "op", text: ch, at: i });
      i++;
    } else {
      throw new ExprError(`Unexpected "${ch}"`, i);
    }
  }

  return tokens;
}

export function compile(source: string, params: Record<string, number> = {}): Fn {
  if (source.length > 120) throw new ExprError("Expression too long", 120);
  const tokens = tokenize(source, Object.keys(params));
  if (tokens.length === 0) throw new ExprError("Empty expression", 0);
  let pos = 0;
  /** Inside |…|, a "|" closes rather than opens. */
  let absDepth = 0;

  const peek = () => tokens[pos];
  const isOp = (t: Token | undefined, text: string) => t?.kind === "op" && t.text === text;

  /** Can this token begin a factor that is multiplied implicitly? */
  const startsPrimary = (t: Token | undefined) =>
    !!t && (t.kind === "num" || t.kind === "id" || isOp(t, "(") || (isOp(t, "|") && absDepth === 0));

  function sum(): Fn {
    let left = product();
    while (isOp(peek(), "+") || isOp(peek(), "-")) {
      const op = tokens[pos++].text;
      const l = left;
      const r = product();
      left = op === "+" ? (x) => l(x) + r(x) : (x) => l(x) - r(x);
    }
    return left;
  }

  function product(): Fn {
    let left = unary();
    for (;;) {
      const t = peek();
      if (isOp(t, "*") || isOp(t, "/")) {
        pos++;
        const l = left;
        const r = unary();
        left = t!.text === "*" ? (x) => l(x) * r(x) : (x) => l(x) / r(x);
      } else if (startsPrimary(t)) {
        const l = left;
        const r = power();
        left = (x) => l(x) * r(x);
      } else {
        return left;
      }
    }
  }

  function unary(): Fn {
    if (isOp(peek(), "-")) {
      pos++;
      const inner = unary();
      return (x) => -inner(x);
    }
    if (isOp(peek(), "+")) {
      pos++;
      return unary();
    }
    return power();
  }

  function power(): Fn {
    const base = primary();
    if (isOp(peek(), "^")) {
      pos++;
      const exp = unary();
      return (x) => Math.pow(base(x), exp(x));
    }
    return base;
  }

  function primary(): Fn {
    const t = tokens[pos];
    if (!t) throw new ExprError("Unexpected end", source.length);

    if (t.kind === "num") {
      pos++;
      const v = t.value!;
      return () => v;
    }
    if (t.kind === "id") {
      pos++;
      if (t.text === "x") return (x) => x;
      if (t.text in params) {
        const v = params[t.text];
        return () => v;
      }
      if (t.text in CONSTANTS) {
        const v = CONSTANTS[t.text];
        return () => v;
      }
      const fn = FUNCTIONS[t.text];
      // "sin(x)", and "sin x" / "sin2x" as textbooks write them.
      const arg = isOp(peek(), "(") ? primary() : power();
      return (x) => fn(arg(x));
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
      return (x) => Math.abs(inner(x));
    }
    throw new ExprError(`Unexpected "${t.text}"`, t.at);
  }

  const fn = sum();
  if (pos < tokens.length) throw new ExprError(`Unexpected "${tokens[pos].text}"`, tokens[pos].at);

  return fn;
}

/** The parameter letters an expression uses, in order of appearance: "a(x-b)^2+c" → a, b, c. */
export function paramsIn(source: string): string[] {
  try {
    return [...new Set(tokenize(source, PARAM_NAMES).filter((t) => t.kind === "id" && PARAM_NAMES.includes(t.text)).map((t) => t.text))];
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
