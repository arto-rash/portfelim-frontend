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
