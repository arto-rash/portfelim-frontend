/**
 * Small SVG-string helpers shared by the renderers. Strings, not React
 * elements, so the same drawing runs in the browser and in the PNG route.
 */

/** The font every figure uses: DejaVu Sans is what the PDFs set text in, and what the PNG route bundles. */
export const FONT = "'DejaVu Sans', 'Inter', Arial, sans-serif";

export const INK = "#1f2937";
export const MUTED = "#6b7280";
export const GRID = "#e5e7eb";
/** Curve colours: distinct on screen, and each also gets its own dash for black-and-white print. */
export const CURVES = ["#2563eb", "#dc2626", "#059669", "#7c3aed", "#d97706"];
export const DASHES = ["", "7 5", "2 4", "10 4 2 4", "4 3"];

export function esc(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Rounded to 2 decimals: shorter SVG, no visible difference. */
export const r2 = (n: number) => Math.round(n * 100) / 100;

const SUP: Record<string, string> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻", "+": "⁺", n: "ⁿ", x: "ˣ",
};

const SUB: Record<string, string> = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉" };

/**
 * A label as a textbook prints it: "x^2" -> "x²", "x_1" -> "x₁", "*" -> "·",
 * and a real minus sign.
 */
export function prettyLabel(text: string): string {
  return text
    .replace(/\$/g, "")
    .replace(/_\{?([0-9]+)\}?/g, (_m, p: string) => [...p].map((c) => SUB[c] ?? c).join(""))
    .replace(/\^\(?([-+]?[0-9nx]+)\)?/g, (_m, p: string) => [...p].map((c) => SUP[c] ?? c).join(""))
    .replace(/\*/g, "·")
    .replace(/(^|[^a-z])-/gi, "$1−");
}

/** Text with a white halo, so a label stays readable over grid and curves. */
export function label(x: number, y: number, text: string, opts: { anchor?: "start" | "middle" | "end"; size?: number; fill?: string; italic?: boolean } = {}): string {
  const { anchor = "start", size = 13, fill = INK, italic = false } = opts;
  const attrs = `x="${r2(x)}" y="${r2(y)}" font-family="${FONT}" font-size="${size}" text-anchor="${anchor}"${italic ? ' font-style="italic"' : ""}`;
  const t = esc(text);

  return `<text ${attrs} fill="none" stroke="#ffffff" stroke-width="3.5" stroke-linejoin="round">${t}</text><text ${attrs} fill="${fill}">${t}</text>`;
}

export function svgDocument(width: number, height: number, body: string, alt?: string): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img"` +
    (alt ? ` aria-label="${esc(alt)}"` : "") +
    `><rect width="${width}" height="${height}" fill="#ffffff"/>${body}</svg>`
  );
}

/** A "nice" step (1, 2, 5 × 10^k) giving about `target` ticks across `span`. */
export function niceStep(span: number, target: number): number {
  const raw = span / Math.max(1, target);
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const nice = norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10;

  return nice * mag;
}

/** A tick value as a label: no float noise, a real minus sign. */
export function formatNumber(n: number): string {
  const rounded = Math.round(n * 1000) / 1000;
  const text = Object.is(rounded, -0) ? "0" : String(rounded);

  return text.replace("-", "−");
}
