import type { PlaneShape, Rendered, ShapeFigure } from "./types";
import { FONT, INK, MUTED, label, prettyLabel, r2, svgDocument } from "./svg";

/**
 * Plane figures as geometry textbooks draw them: the shape built from its
 * real measurements (three sides, two sides and an angle, bases and a
 * height…), corners named outside, sides labelled beside their middle,
 * angles marked with an arc — or the small square of a right angle — and
 * the extra lines a problem needs (a height, a diagonal, a radius, a chord).
 *
 * Labels go by index: vertex i, the side from vertex i to i+1, the angle at
 * vertex i. `sides[n]` (one past the last side) names the extra line.
 */

export const SHAPE_SIZE = { width: 480, height: 360 };

type P = [number, number];

export const DEFAULT_SHAPE_DIMS: Record<PlaneShape, NonNullable<ShapeFigure["dims"]>> = {
  triangle: { a: 6, b: 5, c: 7 },
  right_triangle: { a: 3, b: 4 },
  circle: { r: 3 },
  rectangle: { a: 6, b: 4 },
  square: { a: 4 },
  parallelogram: { a: 6, b: 4, angle: 60 },
  trapezoid: { a: 7, b: 4, h: 3.5 },
  polygon: { n: 6, a: 3 },
};

export const DEFAULT_VERTICES: Record<PlaneShape, string[]> = {
  triangle: ["A", "B", "C"],
  right_triangle: ["A", "B", "C"],
  circle: ["O"],
  rectangle: ["A", "B", "C", "D"],
  square: ["A", "B", "C", "D"],
  parallelogram: ["A", "B", "C", "D"],
  trapezoid: ["A", "B", "C", "D"],
  polygon: ["A", "B", "C", "D", "E", "F", "G", "H", "K", "L", "M", "N"],
};

/** The corners, in the figure's own units with y up. Null when the measurements cannot make the shape. */
export function shapePoints(fig: ShapeFigure): P[] | null {
  if (fig.points && fig.points.length >= 3 && fig.shape !== "circle") return fig.points;
  const d = { ...DEFAULT_SHAPE_DIMS[fig.shape], ...(fig.dims ?? {}) };
  const rad = (deg: number) => (deg * Math.PI) / 180;

  switch (fig.shape) {
    case "triangle": {
      // BC = a, CA = b, AB = c, as textbooks name them; or b, c and the angle at A.
      const c = d.c ?? 7;
      const b = d.b ?? 5;
      if (fig.dims?.angle && !fig.dims?.a) {
        const A = rad(fig.dims.angle);
        return [[0, 0], [c, 0], [b * Math.cos(A), b * Math.sin(A)]];
      }
      const a = d.a ?? 6;
      if (!(a + b > c && a + c > b && b + c > a)) return null;
      const cosA = (b * b + c * c - a * a) / (2 * b * c);
      const A = Math.acos(Math.max(-1, Math.min(1, cosA)));
      return [[0, 0], [c, 0], [b * Math.cos(A), b * Math.sin(A)]];
    }
    case "right_triangle": {
      // The right angle at the corner labelled 90° (C unless said), drawn
      // bottom left; a is the leg ending there, b the leg leaving it.
      const a = d.a ?? 3;
      const b = d.b ?? 4;
      const k = rightCorner(fig);
      const pts: P[] = [[0, 0], [0, 0], [0, 0]];
      pts[k] = [0, 0];
      pts[(k + 2) % 3] = [0, a];
      pts[(k + 1) % 3] = [b, 0];
      return pts;
    }
    case "rectangle": {
      const a = d.a ?? 6;
      const b = d.b ?? 4;
      return [[0, 0], [a, 0], [a, b], [0, b]];
    }
    case "square": {
      const a = d.a ?? 4;
      return [[0, 0], [a, 0], [a, a], [0, a]];
    }
    case "parallelogram": {
      const a = d.a ?? 6;
      const t = rad(d.angle ?? 60);
      // Given by its height instead of its side, the side follows.
      const b = fig.dims?.b ?? (fig.dims?.h ? fig.dims.h / Math.sin(t) : (d.b ?? 4));
      const dx = b * Math.cos(t);
      const dy = b * Math.sin(t);
      return [[0, 0], [a, 0], [a + dx, dy], [dx, dy]];
    }
    case "trapezoid": {
      const a = d.a ?? 7;
      const b = Math.min(d.b ?? 4, a * 1.5);
      const h = d.h ?? 3.5;
      return [[0, 0], [a, 0], [(a + b) / 2, h], [(a - b) / 2, h]];
    }
    case "polygon": {
      const n = Math.max(3, Math.min(12, Math.round(d.n ?? 6)));
      const side = d.a ?? 3;
      const R = side / (2 * Math.sin(Math.PI / n));
      // A side along the bottom, as polygons are usually drawn.
      const start = -Math.PI / 2 - Math.PI / n;
      return Array.from({ length: n }, (_, i) => {
        const t = start + (i * 2 * Math.PI) / n;
        return [R * Math.cos(t), R * Math.sin(t)] as P;
      });
    }
    case "circle":
      return null;
  }
}

/** Which corner of a right triangle is the right angle: the one labelled 90°, else C. */
function rightCorner(fig: ShapeFigure): number {
  const k = (fig.angles ?? []).findIndex((t) => /90/.test(t));
  return k >= 0 && k < 3 ? k : 2;
}

const angleAt = (prev: P, at: P, next: P) => {
  const a1 = Math.atan2(prev[1] - at[1], prev[0] - at[0]);
  const a2 = Math.atan2(next[1] - at[1], next[0] - at[0]);
  let d = Math.abs(a1 - a2);
  if (d > Math.PI) d = 2 * Math.PI - d;
  return (d * 180) / Math.PI;
};

/** The layout a drawing and an editor share: figure units to pixels and back. */
export function shapeLayout(fig: ShapeFigure, width = SHAPE_SIZE.width, height = SHAPE_SIZE.height) {
  const pts = fig.shape === "circle" ? null : shapePoints(fig);
  const r = fig.dims?.r ?? DEFAULT_SHAPE_DIMS.circle.r ?? 3;
  const bounds: P[] = pts ?? [[-r, -r], [r, r]];
  const xs = bounds.map((p) => p[0]);
  const ys = bounds.map((p) => p[1]);
  const margin = 54;
  const scale = Math.min((width - margin * 2) / (Math.max(...xs) - Math.min(...xs) || 1), (height - margin * 2) / (Math.max(...ys) - Math.min(...ys) || 1));
  const cx = (Math.max(...xs) + Math.min(...xs)) / 2;
  const cy = (Math.max(...ys) + Math.min(...ys)) / 2;
  const px = (p: P): P => [width / 2 + (p[0] - cx) * scale, height / 2 - (p[1] - cy) * scale];
  const unpx = (q: P): P => [cx + (q[0] - width / 2) / scale, cy - (q[1] - height / 2) / scale];

  return { pts, r, scale, px, unpx };
}

export function renderShape(fig: ShapeFigure, width = SHAPE_SIZE.width, height = SHAPE_SIZE.height): Rendered | null {
  const { pts, r, scale, px } = shapeLayout(fig, width, height);
  const parts: string[] = [];
  const texts: string[] = [];
  const names = fig.vertices ?? DEFAULT_VERTICES[fig.shape];
  const italic = (t: string) => /^[a-z]$/.test(t);

  if (fig.shape === "circle") {
    const O = px([0, 0]);
    const R = r * scale;
    parts.push(`<circle cx="${r2(O[0])}" cy="${r2(O[1])}" r="${r2(R)}" fill="#eef2ff" stroke="${INK}" stroke-width="1.8"/>`);
    parts.push(`<circle cx="${r2(O[0])}" cy="${r2(O[1])}" r="2.6" fill="${INK}"/>`);
    texts.push(label(O[0] - 8, O[1] + 16, names[0] ?? "O", { anchor: "end", size: 14 }));
    const on = (deg: number): P => [O[0] + R * Math.cos((deg * Math.PI) / 180), O[1] - R * Math.sin((deg * Math.PI) / 180)];
    const lines: string[] = [];
    if (fig.show?.radius ?? fig.sides?.[0] !== undefined) {
      const E = on(25);
      lines.push(`M${r2(O[0])} ${r2(O[1])}L${r2(E[0])} ${r2(E[1])}`);
      if (fig.sides?.[0]) texts.push(label((O[0] + E[0]) / 2 - 2, (O[1] + E[1]) / 2 - 8, prettyLabel(fig.sides[0]), { anchor: "middle", size: 14, italic: italic(fig.sides[0]) }));
      if (names[1]) texts.push(label(E[0] + 7, E[1] - 4, names[1], { size: 14 }));
    }
    if (fig.show?.diameter) {
      const L = on(180);
      const Rt = on(0);
      lines.push(`M${r2(L[0])} ${r2(L[1])}L${r2(Rt[0])} ${r2(Rt[1])}`);
    }
    if (fig.show?.chord) {
      const P1 = on(205);
      const P2 = on(320);
      lines.push(`M${r2(P1[0])} ${r2(P1[1])}L${r2(P2[0])} ${r2(P2[1])}`);
      if (fig.sides?.[1]) texts.push(label((P1[0] + P2[0]) / 2, (P1[1] + P2[1]) / 2 + 18, prettyLabel(fig.sides[1]), { anchor: "middle", size: 14, italic: italic(fig.sides[1]) }));
    }
    if (lines.length) parts.push(`<path d="${lines.join("")}" stroke="${INK}" stroke-width="1.5" fill="none"/>`);

    return { svg: svgDocument(width, height, `<g font-family="${FONT}">${parts.join("")}${texts.join("")}</g>`, fig.alt), width, height };
  }

  if (!pts) return null;
  const P = pts.map(px);
  const n = P.length;
  const centroid: P = [P.reduce((s, p) => s + p[0], 0) / n, P.reduce((s, p) => s + p[1], 0) / n];
  const away = (p: P, dist: number): P => {
    const dx = p[0] - centroid[0];
    const dy = p[1] - centroid[1];
    const l = Math.hypot(dx, dy) || 1;
    return [p[0] + (dx / l) * dist, p[1] + (dy / l) * dist];
  };

  parts.push(`<path d="M${P.map((p) => `${r2(p[0])} ${r2(p[1])}`).join("L")}Z" fill="#eef2ff" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`);

  // Angles: the small square of a right angle, an arc for a named one.
  const marks: string[] = [];
  P.forEach((at, i) => {
    const prev = P[(i - 1 + n) % n];
    const next = P[(i + 1) % n];
    const deg = angleAt(prev, at, next);
    const text = fig.angles?.[i];
    const right = Math.abs(deg - 90) < 0.6 && (fig.shape === "right_triangle" || (text !== undefined && /90/.test(text)));
    const u = (q: P): P => {
      const l = Math.hypot(q[0] - at[0], q[1] - at[1]) || 1;
      return [(q[0] - at[0]) / l, (q[1] - at[1]) / l];
    };
    const [ux, uy] = u(prev);
    const [vx, vy] = u(next);
    if (right) {
      const s = 13;
      marks.push(`M${r2(at[0] + ux * s)} ${r2(at[1] + uy * s)}L${r2(at[0] + (ux + vx) * s)} ${r2(at[1] + (uy + vy) * s)}L${r2(at[0] + vx * s)} ${r2(at[1] + vy * s)}`);
    } else if (text) {
      const rr = 20;
      const sweep = ux * vy - uy * vx > 0 ? 1 : 0;
      marks.push(`M${r2(at[0] + ux * rr)} ${r2(at[1] + uy * rr)}A${rr} ${rr} 0 0 ${sweep} ${r2(at[0] + vx * rr)} ${r2(at[1] + vy * rr)}`);
    }
    if (text && !(right && /^90/.test(text))) {
      const bx = ux + vx;
      const by = uy + vy;
      const bl = Math.hypot(bx, by) || 1;
      texts.push(label(at[0] + (bx / bl) * 36, at[1] + (by / bl) * 36 + 4, prettyLabel(text), { anchor: "middle", size: 13, italic: italic(text) }));
    }
  });
  if (marks.length) parts.push(`<path d="${marks.join("")}" stroke="${INK}" stroke-width="1.3" fill="none"/>`);

  // The extra line a problem needs.
  const extra = fig.sides?.[n];
  const lines: string[] = [];
  const dashed: string[] = [];
  if (fig.show?.diagonal && n === 4) {
    lines.push(`M${r2(P[0][0])} ${r2(P[0][1])}L${r2(P[2][0])} ${r2(P[2][1])}`);
    if (extra) texts.push(label((P[0][0] + P[2][0]) / 2 + 8, (P[0][1] + P[2][1]) / 2 - 6, prettyLabel(extra), { size: 14, italic: italic(extra) }));
  }
  if (fig.show?.height && (fig.shape === "parallelogram" || fig.shape === "trapezoid" || fig.shape === "triangle")) {
    // From the top-left corner (or C of a triangle) straight down to the base.
    const top = fig.shape === "triangle" ? P[2] : P[3];
    const foot: P = [top[0], P[0][1]];
    dashed.push(`M${r2(top[0])} ${r2(top[1])}L${r2(foot[0])} ${r2(foot[1])}`);
    lines.push(`M${r2(foot[0] + 10)} ${r2(foot[1])}l0 -10l-10 0`);
    if (extra) texts.push(label(top[0] + 7, (top[1] + foot[1]) / 2 + 4, prettyLabel(extra), { size: 14, italic: italic(extra) }));
  }
  if (lines.length) parts.push(`<path d="${lines.join("")}" stroke="${INK}" stroke-width="1.3" fill="none"/>`);
  if (dashed.length) parts.push(`<path d="${dashed.join("")}" stroke="${MUTED}" stroke-width="1.4" stroke-dasharray="5 4" fill="none"/>`);

  // Side labels beside their middles, outside the shape.
  P.forEach((p, i) => {
    const text = fig.sides?.[i];
    if (!text) return;
    const q = P[(i + 1) % n];
    const m: P = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    let nx = -(q[1] - p[1]);
    let ny = q[0] - p[0];
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    if ((m[0] - centroid[0]) * nx + (m[1] - centroid[1]) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    texts.push(label(m[0] + nx * 15, m[1] + ny * 15 + 5, prettyLabel(text), { anchor: Math.abs(nx) < 0.3 ? "middle" : nx > 0 ? "start" : "end", size: 14, italic: italic(text) }));
  });

  // Corner names outside the corners.
  P.forEach((p, i) => {
    const name = names[i];
    if (!name) return;
    const [x, y] = away(p, 16);
    texts.push(label(x, y + 5, name, { anchor: "middle", size: 15 }));
  });

  return { svg: svgDocument(width, height, `<g font-family="${FONT}">${parts.join("")}${texts.join("")}</g>`, fig.alt), width, height };
}
