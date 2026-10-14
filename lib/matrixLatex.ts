/**
 * The LaTeX the matrix picker writes: empty cells as MathLive placeholders
 * (Tab goes cell to cell), cleaned out again when the formula is kept, so a
 * cell left empty prints empty instead of breaking KaTeX.
 */

export type Brackets = "p" | "b" | "v";

const CELL = "\\placeholder{}";

const rowsOf = (cells: string[][]) => cells.map((r) => r.join("&")).join("\\\\");

export function matrixLatex(rows: number, cols: number, brackets: Brackets, cell: (r: number, c: number) => string = () => CELL): string {
  const cells = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => cell(r, c)));
  return `\\begin{${brackets}matrix}${rowsOf(cells)}\\end{${brackets}matrix}`;
}

/** I: ones on the diagonal. */
export const identityLatex = (n: number, brackets: Brackets) => matrixLatex(n, n, brackets, (r, c) => (r === c ? "1" : "0"));

/** A system's matrix with its right-hand side after a bar: [A | b]. */
export function augmentedLatex(rows: number, cols: number): string {
  const cells = Array.from({ length: rows }, () => Array.from({ length: cols + 1 }, () => CELL));
  return `\\left[\\begin{array}{${"c".repeat(cols)}|c}${rowsOf(cells)}\\end{array}\\right]`;
}

/** A formula holding a matrix (the row/column buttons show for it). */
export const hasMatrix = (latex: string) => /\\begin\{(?:[pbvBV]?matrix|array)\}/.test(latex);

/** Placeholders left empty drop out when the formula is kept. */
export const withoutPlaceholders = (latex: string) => latex.replace(/\\placeholder(?:\[[^\]]*\])?\{[^{}]*\}/g, "");

// ---- resizing and tidying, on the LaTeX itself ------------------------------
// MathLive's own row/column commands act on the whole formula when the caret
// is not inside the matrix (wrapping it in \begin{split} or \displaylines,
// which KaTeX cannot draw inline), so the buttons edit the text instead.

const ENV = /\\begin\{([pbvBV]?matrix|array)\}(\{[^{}]*\})?([\s\S]*?)\\end\{\1\}/;

/** Splits at a separator outside braces. */
function splitTop(s: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "{") depth++;
    else if (ch === "}") depth--;
    else if (depth === 0 && s.startsWith(sep, i) && (sep !== "&" || s[i - 1] !== "\\")) {
      out.push(s.slice(start, i));
      start = i + sep.length;
      i += sep.length - 1;
    }
  }
  out.push(s.slice(start));
  return out;
}

const cellsOf = (body: string) => splitTop(body.trim(), "\\\\").map((row) => splitTop(row, "&").map((c) => c.trim()));

function rebuild(latex: string, m: RegExpExecArray, cells: string[][]): string {
  let spec = m[2] ?? "";
  if (m[1] === "array") {
    // Columns as c, the bar kept before the last one (an augmented matrix).
    const bar = spec.includes("|");
    const n = cells[0]?.length ?? 1;
    spec = `{${bar && n > 1 ? `${"c".repeat(n - 1)}|c` : "c".repeat(n)}}`;
  }
  const body = cells.map((r) => r.join("&")).join("\\\\");
  return latex.slice(0, m.index) + `\\begin{${m[1]}}${spec}${body}\\end{${m[1]}}` + latex.slice(m.index + m[0].length);
}

export type MatrixEdit = "addRow" | "addCol" | "removeRow" | "removeCol";

/** A row added at the bottom or a column on the right (empty cells), or the last one taken away. */
export function resizeMatrix(latex: string, edit: MatrixEdit): string {
  const m = ENV.exec(latex);
  if (!m) return latex;
  const cells = cellsOf(m[3]);
  const cols = Math.max(...cells.map((r) => r.length));
  const rows = cells.map((r) => [...r, ...Array(cols - r.length).fill(CELL)]);
  if (edit === "addRow") rows.push(Array(cols).fill(CELL));
  if (edit === "addCol") rows.forEach((r) => r.push(CELL));
  if (edit === "removeRow" && rows.length > 1) rows.pop();
  if (edit === "removeCol" && cols > 1) rows.forEach((r) => r.pop());
  return rebuild(latex, m, rows);
}

/**
 * The formula as it is kept: empty placeholders gone, rows and columns left
 * wholly empty dropped, and a wrapper MathLive put around the whole formula
 * (\begin{split}…&\end{split}, \displaylines{…\\ }) taken off again.
 */
export function tidyFormula(latex: string): string {
  let s = withoutPlaceholders(latex).trim();
  for (let i = 0; i < 3; i++) {
    const split = /^\\begin\{(split|aligned|gathered)\}([\s\S]*)\\end\{\1\}$/.exec(s);
    const lines = /^\\displaylines\{([\s\S]*)\}$/.exec(s);
    const inner = split ? split[2] : lines ? lines[1] : null;
    if (inner === null) break;
    s = inner.trim().replace(/(?:\s*(?:&|\\\\))+$/, "").trim();
  }
  const m = ENV.exec(s);
  if (!m) return s;
  let cells = cellsOf(m[3]).filter((r) => r.some((c) => c !== ""));
  if (cells.length === 0) return s;
  const cols = Math.max(...cells.map((r) => r.length));
  cells = cells.map((r) => [...r, ...Array(cols - r.length).fill("")]);
  const keep = Array.from({ length: cols }, (_, c) => cells.some((r) => r[c] !== ""));
  cells = cells.map((r) => r.filter((_, c) => keep[c]));
  return rebuild(s, m, cells);
}
