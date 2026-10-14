/**
 * Small SVG-string helpers shared by the renderers. Strings, not React
 * elements, so the same drawing runs in the browser and in the PNG route.
 */

/** The font every figure uses: DejaVu Sans is what the PDFs set text in, and what the PNG route bundles. */
import { LOOK_COLORS, type LookColor } from "./look";

export const FONT = "'DejaVu Sans', 'Inter', Arial, sans-serif";

export const INK = "#1f2937";
export const MUTED = "#6b7280";
export const GRID = "#e5e7eb";

/**
 * Fill colours a teacher can give a figure: light tints that print as soft
 * greys, so lines and labels stay readable in black and white; "none" for a
 * see-through figure.
 */
export const FILLS = { blue: "#dbe4ff", green: "#d3f9d8", yellow: "#fff3bf", red: "#ffe3e3", purple: "#e5dbff", gray: "#e9ecef" } as const;
export type FillName = keyof typeof FILLS | "none";
export const FILL_NAMES: FillName[] = ["none", "blue", "green", "yellow", "red", "purple", "gray"];
/** A figure's fill, or its default tint when it has none set. */
export const fillOf = (name: FillName | undefined, fallback: string) => (name === "none" ? "none" : name ? FILLS[name] : fallback);
/** Curve colours: distinct on screen, and each also gets its own dash for black-and-white print. */
export const CURVES = ["#2563eb", "#dc2626", "#059669", "#7c3aed", "#d97706"];
export const DASHES = ["", "7 5", "2 4", "10 4 2 4", "4 3"];

/** The colours and line patterns a teacher picks from by name (the shared looks, lib/figures/look.ts). */
export const CURVE_COLORS = Object.fromEntries(Object.entries(LOOK_COLORS).map(([k, v]) => [k, v.ink])) as Record<LookColor, string>;
export const LINE_DASHES = { solid: "", dashed: "7 5", dotted: "2 4", dashdot: "10 4 2 4" } as const;

/** A curve's colour and dash: as chosen, else by its place among the curves (what every figure drew before). */
export function curveLook(index: number, chosen: { line?: keyof typeof LINE_DASHES; color?: LookColor; dashed?: boolean }): { color: string; dash: string } {
  return {
    color: chosen.color ? LOOK_COLORS[chosen.color].ink : CURVES[index % CURVES.length],
    dash: chosen.line ? LINE_DASHES[chosen.line] : chosen.dashed ? DASHES[1] : DASHES[index % DASHES.length],
  };
}

export function esc(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Rounded to 2 decimals: shorter SVG, no visible difference. */
export const r2 = (n: number) => Math.round(n * 100) / 100;

/** A right angle's square for arms this long (pixels): about 12% of the shorter, 6–12 px — never past a small corner. */
export const rightMarkSize = (arm: number) => Math.max(6, Math.min(12, arm * 0.12));

/**
 * The small square of a right angle at `at`, between the segments to `p` and
 * `q` (pixels): sized to the shorter of them and always inside the angle
 * they make. "" when either is too short to have a direction.
 */
export function rightMarkPath(at: [number, number], p: [number, number], q: [number, number]): string {
  const lp = Math.hypot(p[0] - at[0], p[1] - at[1]);
  const lq = Math.hypot(q[0] - at[0], q[1] - at[1]);
  if (lp < 1 || lq < 1) return "";
  const s = rightMarkSize(Math.min(lp, lq));
  const [ux, uy] = [((p[0] - at[0]) / lp) * s, ((p[1] - at[1]) / lp) * s];
  const [vx, vy] = [((q[0] - at[0]) / lq) * s, ((q[1] - at[1]) / lq) * s];
  return `M${r2(at[0] + ux)} ${r2(at[1] + uy)}L${r2(at[0] + ux + vx)} ${r2(at[1] + uy + vy)}L${r2(at[0] + vx)} ${r2(at[1] + vy)}`;
}

const SUP: Record<string, string> = {
  "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻", "+": "⁺", n: "ⁿ", x: "ˣ",
};

const SUB: Record<string, string> = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉" };

/** Letters Unicode can lower; a capital index (H_A) is written small, as textbooks do (Hₐ). */
const SUB_LETTER: Record<string, string> = {
  a: "ₐ", e: "ₑ", h: "ₕ", i: "ᵢ", j: "ⱼ", k: "ₖ", l: "ₗ", m: "ₘ", n: "ₙ", o: "ₒ", p: "ₚ", r: "ᵣ", s: "ₛ", t: "ₜ", u: "ᵤ", v: "ᵥ", x: "ₓ",
};

/**
 * A label as a textbook prints it: "x^2" -> "x²", "x_1" -> "x₁", "*" -> "·",
 * and a real minus sign.
 */
const TEX: Record<string, string> = {
  alpha: "α", beta: "β", gamma: "γ", delta: "δ", varepsilon: "ε", epsilon: "ε", theta: "θ", lambda: "λ", mu: "μ", pi: "π",
  rho: "ρ", sigma: "σ", tau: "τ", varphi: "φ", phi: "φ", omega: "ω", Omega: "Ω", Delta: "Δ", angle: "∠", triangle: "△",
  perp: "⊥", parallel: "∥", cdot: "·", times: "×", circ: "°", deg: "°", approx: "≈", ne: "≠", le: "≤", ge: "≥", sqrt: "√",
};

export function prettyLabel(text: string): string {
  return text
    .replace(/\$/g, "")
    // The model's TeX habits: 40^\circ, 40^{\circ}, 40^o, \angle ABC, \alpha.
    .replace(/\^\{?\\circ\}?|\^\{?o\}?(?![a-z])/g, "°")
    .replace(/\\([A-Za-z]+)\s?/g, (m, name: string) => TEX[name] ?? m)
    .replace(/\\[{}]|[{}]/g, "")
    .replace(/_\{?([0-9]+)\}?/g, (_m, p: string) => [...p].map((c) => SUB[c] ?? c).join(""))
    // Letter indices too (H_A → Hₐ, F_tr → Fₜᵣ), when Unicode can lower every letter.
    .replace(/_\{?([A-Za-z]{1,4})\}?(?!\p{L})/gu, (m, w: string) => ([...w].every((c) => SUB_LETTER[c.toLowerCase()]) ? [...w].map((c) => SUB_LETTER[c.toLowerCase()]).join("") : m))
    .replace(/\^\(?([-+]?[0-9nx]+)\)?/g, (_m, p: string) => [...p].map((c) => SUP[c] ?? c).join(""))
    .replace(/\*/g, "·")
    .replace(/(^|[^a-z])-/gi, "$1−");
}

/** Text with a white halo, so a label stays readable over grid and curves. */
export function label(x: number, y: number, text: string, opts: { anchor?: "start" | "middle" | "end"; size?: number; fill?: string; italic?: boolean } = {}): string {
  const { anchor = "start", size = 13, fill = INK, italic = false } = opts;
  const attrs = `x="${r2(x)}" y="${r2(y)}" font-family="${FONT}" font-size="${size}" text-anchor="${anchor}"${italic ? ' font-style="italic"' : ""}`;
  // An index Unicode cannot lower (F_sürt, v_max) is set smaller and lower, as print does.
  const shift = r2(size * 0.28);
  const pieces = esc(text).split(/_\{?([\p{L}\d]+)\}?/u);
  let t = pieces[0];
  for (let i = 1; i < pieces.length; i += 2) {
    t += `<tspan font-size="${r2(size * 0.72)}" dy="${shift}">${pieces[i]}</tspan>`;
    if (pieces[i + 1]) t += `<tspan dy="-${shift}">${pieces[i + 1]}</tspan>`;
  }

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

/**
 * Where labels go so that none overlaps another or leaves the figure.
 *
 * Each label tries positions around its anchor in order of preference and
 * takes the first whose box stays inside the frame and clear of everything
 * placed so far (and of fixed obstacles such as tick numbers). When none is
 * clear, it takes the one that overlaps least, pulled inside the frame.
 * Text width is estimated (DejaVu Sans averages about 0.6 em a character),
 * which is close enough for keeping boxes apart.
 */
type Box = { x0: number; y0: number; x1: number; y1: number };
export type Anchor = "start" | "middle" | "end";
export type Spot = { dx: number; dy: number; anchor: Anchor };

const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

export const textWidth = (text: string, size: number) => [...text].length * size * 0.6;

/** Around a point: upper right first, as textbooks do, then the other sides. */
export const AROUND: Spot[] = [
  { dx: 7, dy: -8, anchor: "start" },
  { dx: -7, dy: -8, anchor: "end" },
  { dx: 7, dy: 16, anchor: "start" },
  { dx: -7, dy: 16, anchor: "end" },
  { dx: 0, dy: -12, anchor: "middle" },
  { dx: 0, dy: 20, anchor: "middle" },
  { dx: 10, dy: 4, anchor: "start" },
  { dx: -10, dy: 4, anchor: "end" },
];

export class LabelPlacer {
  private placed: Box[] = [];

  constructor(
    private frame: Box,
    obstacles: Box[] = [],
  ) {
    this.placed.push(...obstacles);
  }

  /** A box to keep clear of (a tick number, a point's dot). */
  block(box: Box) {
    this.placed.push(box);
  }

  /** A label that must stay where it is (a tick number): drawn, and kept clear of. */
  fixed(x: number, y: number, text: string, opts: { anchor?: Anchor; size?: number; fill?: string } = {}): string {
    const size = opts.size ?? 13;
    const anchor = opts.anchor ?? "start";
    this.placed.push(this.box(x, y, text, size, anchor));
    return label(x, y, text, { anchor, size, fill: opts.fill });
  }

  private box(x: number, y: number, text: string, size: number, anchor: Anchor): Box {
    const w = textWidth(text, size);
    const x0 = anchor === "start" ? x : anchor === "end" ? x - w : x - w / 2;
    return { x0, y0: y - size * 0.85, x1: x0 + w, y1: y + size * 0.25 };
  }

  /** The SVG for one label near (x, y), placed by the first spot that fits. */
  /** With `optional`, a label that cannot be placed clear of the rest is left out (""). */
  place(x: number, y: number, text: string, opts: { spots?: Spot[]; size?: number; fill?: string; italic?: boolean; optional?: boolean } = {}): string {
    if (!text) return "";
    const size = opts.size ?? 13;
    const spots = opts.spots ?? AROUND;
    let best: { x: number; y: number; anchor: Anchor; box: Box; cost: number } | null = null;

    for (const s of spots) {
      let lx = x + s.dx;
      const ly = y + s.dy;
      let b = this.box(lx, ly, text, size, s.anchor);
      // Pulled inside the frame sideways when it hangs over an edge.
      if (b.x1 > this.frame.x1) {
        lx -= b.x1 - this.frame.x1;
        b = this.box(lx, ly, text, size, s.anchor);
      }
      if (b.x0 < this.frame.x0) {
        lx += this.frame.x0 - b.x0;
        b = this.box(lx, ly, text, size, s.anchor);
      }
      const outside = b.y0 < this.frame.y0 || b.y1 > this.frame.y1 ? 1e6 : 0;
      const cost = outside + this.placed.reduce((sum, p) => sum + overlap(b, p), 0);
      if (!best || cost < best.cost) best = { x: lx, y: ly, anchor: s.anchor, box: b, cost };
      if (cost === 0) break;
    }

    if (opts.optional && best!.cost > 0) return "";
    this.placed.push(best!.box);
    return label(best!.x, best!.y, text, { anchor: best!.anchor, size, fill: opts.fill, italic: opts.italic });
  }
}

/** A label's own spot first, then small nudges away from it. */
export const near = (anchor: Anchor = "start"): Spot[] => [
  { dx: 0, dy: 0, anchor },
  { dx: 0, dy: -12, anchor },
  { dx: 0, dy: 14, anchor },
  { dx: anchor === "end" ? -10 : 10, dy: 0, anchor },
  { dx: anchor === "end" ? 10 : -10, dy: 0, anchor },
];
