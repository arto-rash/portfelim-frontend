/** Rounded to 2 decimals (as lib/figures/svg r2; kept here so the two files never import each other). */
const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * How one element of a figure looks — a chart series, a scatter group, a pie
 * slice, a box, a curve: its colour, its marker shape, its line and its fill
 * pattern. Anything left unset is chosen by the element's place, so a figure
 * nobody styled looks as it always did, and every element still differs by
 * marker, dash and pattern as well as colour: a black-and-white print reads.
 */

export type LookColor = "blue" | "red" | "green" | "purple" | "orange" | "teal" | "gray" | "yellow" | "black";
export type Marker = "none" | "circle" | "triangle" | "square" | "diamond" | "cross" | "star";
export type LineKind = "none" | "solid" | "dashed" | "dotted" | "dashdot";
export type Pattern = "solid" | "plain" | "diagonal" | "back" | "horizontal" | "vertical" | "cross" | "dots" | "dashed";
export type Look = { color?: LookColor; marker?: Marker; line?: LineKind; pattern?: Pattern };

/** A colour's stroke (ink) and its light fill; the first five are the figures' long-standing curve colours. */
export const LOOK_COLORS: Record<LookColor, { ink: string; fill: string }> = {
  blue: { ink: "#2563eb", fill: "#dbeafe" },
  red: { ink: "#dc2626", fill: "#fee2e2" },
  green: { ink: "#059669", fill: "#dcfce7" },
  purple: { ink: "#7c3aed", fill: "#ede9fe" },
  orange: { ink: "#d97706", fill: "#ffedd5" },
  teal: { ink: "#0d9488", fill: "#ccfbf1" },
  gray: { ink: "#475569", fill: "#e5e7eb" },
  yellow: { ink: "#ca8a04", fill: "#fef9c3" },
  black: { ink: "#1f2937", fill: "#f3f4f6" },
};
export const LOOK_COLOR_NAMES = Object.keys(LOOK_COLORS) as LookColor[];
export const MARKERS: Marker[] = ["none", "circle", "triangle", "square", "diamond", "cross", "star"];
export const LINES: LineKind[] = ["none", "solid", "dashed", "dotted", "dashdot"];
export const PATTERNS: Pattern[] = ["solid", "plain", "diagonal", "back", "horizontal", "vertical", "cross", "dots", "dashed"];

const DASH: Record<LineKind, string> = { none: "", solid: "", dashed: "7 5", dotted: "2 4", dashdot: "10 4 2 4" };
export const dashOf = (line: LineKind) => DASH[line];

/** The defaults by place: what figures drew before looks could be chosen. */
const BY_PLACE = {
  color: ["blue", "red", "green", "purple", "orange", "gray", "yellow", "teal"] as LookColor[],
  marker: ["circle", "square", "triangle", "diamond", "cross", "star"] as Marker[],
  line: ["solid", "dashed", "dotted", "dashdot"] as LineKind[],
  pattern: ["plain", "diagonal", "back", "horizontal", "vertical", "diagonal"] as Pattern[],
};

export type ResolvedLook = { color: LookColor; ink: string; fill: string; marker: Marker; line: LineKind; dash: string; pattern: Pattern };

/**
 * An element's look: what was chosen, else the default for its place. `base`
 * overrides the place defaults for a kind of element (a scatter's dots have
 * no line unless asked).
 */
export function lookOf(look: Look | undefined, index: number, base: Partial<Look> = {}): ResolvedLook {
  const pick = <T,>(list: T[]) => list[index % list.length];
  const color = look?.color ?? base.color ?? pick(BY_PLACE.color);
  const line = look?.line ?? base.line ?? pick(BY_PLACE.line);
  return {
    color,
    ...LOOK_COLORS[color],
    marker: look?.marker ?? base.marker ?? pick(BY_PLACE.marker),
    line,
    dash: dashOf(line),
    pattern: look?.pattern ?? base.pattern ?? pick(BY_PLACE.pattern),
  };
}

/** One marker at (cx, cy), r about its half-size; filled in the ink, a cross drawn as strokes. */
export function markerSvg(shape: Marker, cx: number, cy: number, r: number, ink: string, attrs = ""): string {
  const [x, y] = [r2(cx), r2(cy)];
  const a = attrs ? ` ${attrs}` : "";
  switch (shape) {
    case "none":
      return "";
    case "circle":
      return `<circle cx="${x}" cy="${y}" r="${r2(r)}" fill="${ink}"${a}/>`;
    case "square":
      return `<rect x="${r2(cx - r * 0.9)}" y="${r2(cy - r * 0.9)}" width="${r2(r * 1.8)}" height="${r2(r * 1.8)}" fill="${ink}"${a}/>`;
    case "triangle":
      return `<path d="M${x} ${r2(cy - r * 1.2)}L${r2(cx + r * 1.15)} ${r2(cy + r * 0.85)}H${r2(cx - r * 1.15)}Z" fill="${ink}"${a}/>`;
    case "diamond":
      return `<path d="M${x} ${r2(cy - r * 1.3)}L${r2(cx + r * 1.3)} ${y}L${x} ${r2(cy + r * 1.3)}L${r2(cx - r * 1.3)} ${y}Z" fill="${ink}"${a}/>`;
    case "cross":
      return `<path d="M${r2(cx - r)} ${r2(cy - r)}L${r2(cx + r)} ${r2(cy + r)}M${r2(cx + r)} ${r2(cy - r)}L${r2(cx - r)} ${r2(cy + r)}" stroke="${ink}" stroke-width="2.2" stroke-linecap="round"${a}/>`;
    case "star": {
      const pts = Array.from({ length: 10 }, (_, i) => {
        const ang = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? r * 0.6 : r * 1.45;
        return `${r2(cx + rr * Math.cos(ang))} ${r2(cy + rr * Math.sin(ang))}`;
      });
      return `<path d="M${pts.join("L")}Z" fill="${ink}"${a}/>`;
    }
  }
}

/** An SVG pattern: a colour's light fill with one kind of marks in its ink. */
export function patternSvg(id: string, color: LookColor, pattern: Pattern): string {
  const { fill, ink } = LOOK_COLORS[color];
  if (pattern === "solid") return `<pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="${ink}"/></pattern>`;
  const rotate = { solid: 0, plain: 0, diagonal: 45, back: -45, horizontal: 90, vertical: 0, cross: 45, dots: 0, dashed: 90 }[pattern];
  const mark =
    pattern === "plain" ? ""
    : pattern === "dots" ? `<circle cx="3.5" cy="3.5" r="1.3" fill="${ink}"/>`
    : pattern === "cross" ? `<path d="M0 0V7M0 0H7" stroke="${ink}" stroke-width="1.2"/>`
    : pattern === "dashed" ? `<path d="M0 0V7" stroke="${ink}" stroke-width="1.4" stroke-dasharray="3 2"/>`
    : `<path d="M0 0V7" stroke="${ink}" stroke-width="1.4"/>`;
  return `<pattern id="${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(${rotate})"><rect width="7" height="7" fill="${fill}"/>${mark}</pattern>`;
}

/** A small legend key for a look: a line with its marker, or a filled box. */
export function legendKey(x: number, y: number, look: ResolvedLook, kind: "line" | "box", patternId?: string): string {
  if (kind === "box") return `<rect x="${r2(x)}" y="${r2(y - 6)}" width="16" height="12" fill="${patternId ? `url(#${patternId})` : look.fill}" stroke="${look.ink}" stroke-width="1"/>`;
  const line = look.line === "none" ? "" : `<path d="M${r2(x)} ${r2(y)}h20" stroke="${look.ink}" stroke-width="2.2"${look.dash ? ` stroke-dasharray="${look.dash}"` : ""}/>`;
  return line + markerSvg(look.marker, x + 10, y, 3.6, look.ink);
}

/**
 * A short id for one figure, from its content: pattern ids inside it are
 * prefixed with it, so two figures on one page never borrow each other's
 * colours (SVG ids are shared by the whole page).
 */
export function figureUid(fig: unknown): string {
  const text = JSON.stringify(fig) ?? "";
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return `f${(h >>> 0).toString(36)}`;
}

/**
 * Default colours for a set of elements that never repeat one already chosen
 * by hand: colouring group 1 red moves group 2's automatic red along.
 */
export function freeColors(looks: (Look | undefined)[]): LookColor[] {
  const taken = new Set(looks.map((l) => l?.color).filter(Boolean));
  const free = BY_PLACE.color.filter((c) => !taken.has(c));
  let next = 0;
  return looks.map((l, i) => l?.color ?? (free.length ? free[next++ % free.length] : BY_PLACE.color[i % BY_PLACE.color.length]));
}
