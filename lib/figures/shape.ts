import type { PlaneShape, Rendered, ShapeFigure } from "./types";
import { type Anchor, fillOf, FONT, INK, LabelPlacer, MUTED, near, prettyLabel, r2, rightMarkPath, svgDocument } from "./svg";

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

/**
 * An angle the figure is built to, not just labelled with: "60°", "60",
 * "α = 60°". A name alone ("α", "?") is only a label.
 */
export function angleValue(text: string | undefined): number | null {
  if (!text) return null;
  const m = /^\s*(?:[^\d=]*=\s*)?(\d+(?:[.,]\d+)?)\s*°?\s*$/.exec(text);
  if (!m) return null;
  const v = Number(m[1].replace(",", "."));
  return v > 0 && v < 180 ? v : null;
}

/**
 * Three sides made to close, by the least change: the longest is shortened
 * just enough to be less than the other two together.
 */
function fitSides(a: number, b: number, c: number): [number, number, number] {
  const sides = [a, b, c];
  const i = sides.indexOf(Math.max(...sides));
  const rest = sides.reduce((s, v, j) => (j === i ? s : s + v), 0);
  if (sides[i] >= rest) sides[i] = rest * 0.97;
  return sides as [number, number, number];
}

/**
 * A plane figure's measurements made consistent after one of them changed,
 * keeping the change and moving the others by the least that works: sides
 * that cannot close grow or shrink by half-steps; an angle that leaves no
 * room for the others takes room from the other written angle.
 */
export function repairShape(fig: ShapeFigure, changed: { side: "a" | "b" | "c" } | { angle: number }): ShapeFigure {
  const step = (v: number) => Math.ceil(v * 2) / 2;
  if (fig.shape === "triangle" && "side" in changed) {
    const d = { ...DEFAULT_SHAPE_DIMS.triangle, ...(fig.dims ?? {}) } as Record<"a" | "b" | "c", number>;
    const keys = (["a", "b", "c"] as const).filter((k) => k !== changed.side);
    const x = d[changed.side];
    const [y, z] = [d[keys[0]], d[keys[1]]];
    if (x >= y + z) {
      // Too long for the other two: they share the difference.
      const need = step(x - (y + z) + 0.5);
      d[keys[0]] = y + step(need / 2);
      d[keys[1]] = z + (need - step(need / 2));
    } else if (x <= Math.abs(y - z)) {
      // Too short: the longer of the other two comes down to meet it.
      const [longer, shorter] = y >= z ? [keys[0], keys[1]] : [keys[1], keys[0]];
      d[longer] = Math.max(1, d[shorter] + x - 0.5);
    }
    return { ...fig, dims: { ...fig.dims, ...d } };
  }
  if ("angle" in changed && (fig.shape === "triangle" || fig.shape === "right_triangle")) {
    const angles = [...(fig.angles ?? [])];
    const mine = angleValue(angles[changed.angle]);
    if (mine === null) return fig;
    if (fig.shape === "right_triangle") {
      // An acute angle of a right triangle stays under 90°.
      if (mine >= 90 && !/90/.test(angles[changed.angle] ?? "")) angles[changed.angle] = "89°";
      return { ...fig, angles };
    }
    const others = angles.map((t, i) => (i === changed.angle || i > 2 ? null : angleValue(t)));
    const sum = mine + others.reduce<number>((s, v) => s + (v ?? 0), 0);
    if (sum >= 180) {
      // Only an impossible pair is touched: the other written angle gives
      // way, leaving the third a readable 20° rather than a sliver.
      const j = others.findIndex((v) => v !== null);
      if (j >= 0) {
        const left = Math.max(5, 160 - mine - others.reduce<number>((s, v, k) => s + (k === j ? 0 : (v ?? 0)), 0));
        angles[j] = `${Math.floor(left)}°`;
      }
    }
    return { ...fig, angles };
  }
  return fig;
}

/** The triangle with angles A, B, C at (0,0), (c,0) and above, from any three measures that fix it. */
function triangleFrom(a: number | undefined, b: number | undefined, c: number | undefined, A: number | null, B: number | null, C: number | null): P[] | null {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  // Two angles: the third follows; the side between the two given ones sets the size.
  const given = [A, B, C].filter((v) => v !== null).length;
  if (given >= 2) {
    // Angles that leave no room for a third are scaled back until they do:
    // the drawing stays a triangle (the editor fixes the numbers themselves).
    let [gA, gB, gC] = [A, B, C];
    const sum = (gA ?? 0) + (gB ?? 0) + (gC ?? 0);
    if (given === 2 && sum >= 175) {
      const k = 170 / sum;
      [gA, gB, gC] = [gA === null ? null : gA * k, gB === null ? null : gB * k, gC === null ? null : gC * k];
    }
    const [a1, b1, c1] = [gA ?? 180 - (gB ?? 0) - (gC ?? 0), gB ?? 180 - (gA ?? 0) - (gC ?? 0), gC ?? 180 - (gA ?? 0) - (gB ?? 0)];
    if (a1 <= 0 || b1 <= 0 || c1 <= 0 || Math.abs(a1 + b1 + c1 - 180) > 0.01) return null;
    // Law of sines with the side the teacher sized (c if A and B are given, and so on).
    const k = A !== null && B !== null ? (c ?? 7) / Math.sin(rad(c1)) : B !== null && C !== null ? (a ?? 6) / Math.sin(rad(a1)) : (b ?? 5) / Math.sin(rad(b1));
    const sc = k * Math.sin(rad(c1));
    const sb = k * Math.sin(rad(b1));
    return [[0, 0], [sc, 0], [sb * Math.cos(rad(a1)), sb * Math.sin(rad(a1))]];
  }
  // One angle and the two sides beside it.
  if (A !== null) {
    const [sb, sc] = [b ?? 5, c ?? 7];
    return [[0, 0], [sc, 0], [sb * Math.cos(rad(A)), sb * Math.sin(rad(A))]];
  }
  if (B !== null || C !== null) {
    // Build at A from the side opposite reasoning: compute the third side, then all three.
    const [x, y, ang] = B !== null ? [a ?? 6, c ?? 7, B] : [a ?? 6, b ?? 5, C!];
    const third = Math.sqrt(x * x + y * y - 2 * x * y * Math.cos(rad(ang)));
    return B !== null ? triangleFrom(x, third, y, null, null, null) : triangleFrom(x, y, third, null, null, null);
  }
  // Three sides: BC = a, CA = b, AB = c, as textbooks name them. Sides that
  // cannot close are brought to the nearest ones that can.
  const [sa, sb, sc] = fitSides(a ?? 6, b ?? 5, c ?? 7);
  const cosA = (sb * sb + sc * sc - sa * sa) / (2 * sb * sc);
  const angA = Math.acos(Math.max(-1, Math.min(1, cosA)));
  return [[0, 0], [sc, 0], [sb * Math.cos(angA), sb * Math.sin(angA)]];
}

/** The corners, in the figure's own units with y up. Null when the measurements cannot make the shape. */
export function shapePoints(fig: ShapeFigure): P[] | null {
  if (fig.points && fig.points.length >= 3 && fig.shape !== "circle") return fig.points;
  const d = { ...DEFAULT_SHAPE_DIMS[fig.shape], ...(fig.dims ?? {}) };
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const angles = (fig.angles ?? []).map(angleValue);

  switch (fig.shape) {
    case "triangle": {
      // Written angles shape the triangle; otherwise its three sides (or b, c and the angle at A).
      const [A, B, C] = [angles[0] ?? null, angles[1] ?? null, angles[2] ?? null];
      if (A !== null || B !== null || C !== null) {
        return triangleFrom(fig.dims?.a, fig.dims?.b ?? d.b, fig.dims?.c ?? d.c, A, B, C);
      }
      const c = d.c ?? 7;
      const b = d.b ?? 5;
      if (fig.dims?.angle && !fig.dims?.a) {
        const A0 = rad(fig.dims.angle);
        return [[0, 0], [c, 0], [b * Math.cos(A0), b * Math.sin(A0)]];
      }
      return triangleFrom(d.a, b, c, null, null, null);
    }
    case "right_triangle": {
      // The right angle at the corner labelled 90° (C unless said), drawn
      // bottom left; a is the leg ending there, b the leg leaving it.
      const a = d.a ?? 3;
      let b = d.b ?? 4;
      const k = rightCorner(fig);
      // An acute angle written at either other corner sets the legs' ratio (a stays).
      const atNext = angles[(k + 1) % 3];
      const atPrev = angles[(k + 2) % 3];
      if (atNext !== null && atNext !== undefined && atNext < 90) b = a / Math.tan(rad(atNext));
      else if (atPrev !== null && atPrev !== undefined && atPrev < 90) b = a * Math.tan(rad(atPrev));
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
      // A written angle at A (or its equal at C, or the supplement at B, D) is the slant.
      const written = angles[0] ?? angles[2] ?? (angles[1] != null ? 180 - angles[1] : angles[3] != null ? 180 - angles[3] : null);
      const t = rad(written ?? d.angle ?? 60);
      // Given by its height instead of its side, the side follows.
      const b = fig.dims?.b ?? (fig.dims?.h ? fig.dims.h / Math.sin(t) : (d.b ?? 4));
      const dx = b * Math.cos(t);
      const dy = b * Math.sin(t);
      return [[0, 0], [a, 0], [a + dx, dy], [dx, dy]];
    }
    case "trapezoid": {
      const a = d.a ?? 7;
      const b = Math.min(d.b ?? 4, a * 1.5);
      // A written base angle (at A or B) sets the height of the isosceles trapezoid.
      const base = angles[0] ?? angles[1] ?? null;
      const h = base !== null && base < 90 && a > b ? Math.tan(rad(base)) * ((a - b) / 2) : (d.h ?? 3.5);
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

/**
 * The height `show.height` draws: from C of a triangle (D of a parallelogram
 * or trapezoid) to the line of the first side, AB; in a right triangle from
 * the right angle to the hypotenuse. `base` are the corners of the side it
 * falls on, `t` where its foot falls along it (0 at base[0], 1 at base[1]).
 * When the foot is a corner (`corner`), the height is a side (`side`: a right
 * triangle's leg) and no second line is drawn; when it falls outside the
 * side (an obtuse triangle), the side is extended from the `near` corner to
 * the foot. Works on figure units or pixels.
 */
export type ShapeHeight = { top: number; base: [number, number]; foot: P; t: number; side: number | null; corner: number | null; near: number | null };
export function shapeHeight(fig: ShapeFigure, pts: P[]): ShapeHeight | null {
  if (!fig.show?.height) return null;
  let top: number;
  let base: [number, number];
  if (fig.shape === "right_triangle") {
    const k = rightCorner(fig);
    [top, base] = [k, [(k + 1) % 3, (k + 2) % 3]];
  } else if (fig.shape === "triangle" || fig.shape === "parallelogram" || fig.shape === "trapezoid") {
    [top, base] = [fig.shape === "triangle" ? 2 : 3, [0, 1]];
  } else return null;
  if (pts.length <= Math.max(top, ...base)) return null;
  const [a, b, c] = [pts[base[0]], pts[base[1]], pts[top]];
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const l2 = dx * dx + dy * dy;
  if (!l2) return null;
  const t = ((c[0] - a[0]) * dx + (c[1] - a[1]) * dy) / l2;
  const foot: P = [a[0] + t * dx, a[1] + t * dy];
  // Within 1.5% of a corner the foot is that corner: the height runs along the side from it to the top.
  const TOL = 0.015;
  const corner = Math.abs(t) < TOL ? base[0] : Math.abs(t - 1) < TOL ? base[1] : null;
  const n = pts.length;
  const side = corner === null ? null : (corner + 1) % n === top ? corner : (top + 1) % n === corner ? top : null;
  const near = side !== null || corner !== null ? null : t < 0 ? base[0] : t > 1 ? base[1] : null;
  return { top, base, foot, t, side, corner: side === null ? null : corner, near };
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
  // Every label goes through the placer: none overlaps another or leaves the frame.
  const placer = new LabelPlacer({ x0: 2, y0: 2, x1: width - 2, y1: height - 2 });
  const placeLabel = (x: number, y: number, text: string, o: { anchor?: Anchor; size?: number; fill?: string; italic?: boolean } = {}) =>
    placer.place(x, y, text, { spots: near(o.anchor ?? "start"), size: o.size, fill: o.fill, italic: o.italic });
  const names = fig.vertices ?? DEFAULT_VERTICES[fig.shape];
  const italic = (t: string) => /^[a-z]$/.test(t);

  if (fig.shape === "circle") {
    const O = px([0, 0]);
    const R = r * scale;
    parts.push(`<circle cx="${r2(O[0])}" cy="${r2(O[1])}" r="${r2(R)}" fill="${fillOf(fig.fill, "#eef2ff")}" stroke="${INK}" stroke-width="1.8"/>`);
    parts.push(`<circle cx="${r2(O[0])}" cy="${r2(O[1])}" r="2.6" fill="${INK}"/>`);
    texts.push(placeLabel(O[0] - 8, O[1] + 16, names[0] ?? "O", { anchor: "end", size: 14 }));
    const on = (deg: number): P => [O[0] + R * Math.cos((deg * Math.PI) / 180), O[1] - R * Math.sin((deg * Math.PI) / 180)];
    const lines: string[] = [];
    if (fig.show?.radius ?? fig.sides?.[0] !== undefined) {
      const E = on(25);
      lines.push(`M${r2(O[0])} ${r2(O[1])}L${r2(E[0])} ${r2(E[1])}`);
      if (fig.sides?.[0]) texts.push(placeLabel((O[0] + E[0]) / 2 - 2, (O[1] + E[1]) / 2 - 8, prettyLabel(fig.sides[0]), { anchor: "middle", size: 14, italic: italic(fig.sides[0]) }));
      if (names[1]) texts.push(placeLabel(E[0] + 7, E[1] - 4, names[1], { size: 14 }));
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
      if (fig.sides?.[1]) texts.push(placeLabel((P1[0] + P2[0]) / 2, (P1[1] + P2[1]) / 2 + 18, prettyLabel(fig.sides[1]), { anchor: "middle", size: 14, italic: italic(fig.sides[1]) }));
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

  parts.push(`<path d="M${P.map((p) => `${r2(p[0])} ${r2(p[1])}`).join("L")}Z" fill="${fillOf(fig.fill, "#eef2ff")}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`);

  // The height, worked out first: when it runs along a side, that corner gets the right angle's square.
  const hl = shapeHeight(fig, P);
  const heightCorner = hl?.corner ?? -1;

  // Angles: the small square of a right angle, an arc for a named one.
  const marks: string[] = [];
  P.forEach((at, i) => {
    const prev = P[(i - 1 + n) % n];
    const next = P[(i + 1) % n];
    const deg = angleAt(prev, at, next);
    const text = fig.angles?.[i];
    const right = (Math.abs(deg - 90) < 0.6 && (fig.shape === "right_triangle" || (text !== undefined && /90/.test(text)))) || i === heightCorner;
    const u = (q: P): P => {
      const l = Math.hypot(q[0] - at[0], q[1] - at[1]) || 1;
      return [(q[0] - at[0]) / l, (q[1] - at[1]) / l];
    };
    const [ux, uy] = u(prev);
    const [vx, vy] = u(next);
    if (right) {
      marks.push(rightMarkPath(at, prev, next));
    } else if (text) {
      const rr = 20;
      const sweep = ux * vy - uy * vx > 0 ? 1 : 0;
      marks.push(`M${r2(at[0] + ux * rr)} ${r2(at[1] + uy * rr)}A${rr} ${rr} 0 0 ${sweep} ${r2(at[0] + vx * rr)} ${r2(at[1] + vy * rr)}`);
    }
    if (text && !(right && /^90/.test(text))) {
      const bx = ux + vx;
      const by = uy + vy;
      const bl = Math.hypot(bx, by) || 1;
      texts.push(placeLabel(at[0] + (bx / bl) * 36, at[1] + (by / bl) * 36 + 4, prettyLabel(text), { anchor: "middle", size: 13, italic: italic(text) }));
    }
  });
  if (marks.length) parts.push(`<path d="${marks.join("")}" stroke="${INK}" stroke-width="1.3" fill="none"/>`);

  // The extra line a problem needs.
  const extra = fig.sides?.[n];
  const lines: string[] = [];
  const dashed: string[] = [];
  if (fig.show?.diagonal && n === 4) {
    lines.push(`M${r2(P[0][0])} ${r2(P[0][1])}L${r2(P[2][0])} ${r2(P[2][1])}`);
    if (extra) texts.push(placeLabel((P[0][0] + P[2][0]) / 2 + 8, (P[0][1] + P[2][1]) / 2 - 6, prettyLabel(extra), { size: 14, italic: italic(extra) }));
  }
  if (hl && hl.side === null && hl.corner === null) {
    // From C (D of a four-sided figure) square to the base line. A foot past
    // the base (an obtuse triangle) gets the base extended to it, dashed,
    // and the right angle sits between that extension and the height.
    const top = P[hl.top];
    const foot = hl.foot;
    dashed.push(`M${r2(top[0])} ${r2(top[1])}L${r2(foot[0])} ${r2(foot[1])}`);
    const along = P[hl.near ?? (hl.t < 0.5 ? hl.base[1] : hl.base[0])];
    if (hl.near !== null) dashed.push(`M${r2(along[0])} ${r2(along[1])}L${r2(foot[0])} ${r2(foot[1])}`);
    lines.push(rightMarkPath(foot, top, along));
    if (extra) {
      // Beside the height's middle, where there is room: toward the longer part
      // of the base inside the triangle, outside it past an obtuse corner.
      const right = hl.near !== null ? along[0] <= foot[0] : along[0] >= foot[0];
      texts.push(placeLabel((top[0] + foot[0]) / 2 + (right ? 7 : -7), (top[1] + foot[1]) / 2 + 4, prettyLabel(extra), { anchor: right ? "start" : "end", size: 14, italic: italic(extra) }));
    }
  }
  if (lines.length) parts.push(`<path d="${lines.join("")}" stroke="${INK}" stroke-width="1.3" fill="none"/>`);
  if (dashed.length) parts.push(`<path d="${dashed.join("")}" stroke="${MUTED}" stroke-width="1.4" stroke-dasharray="5 4" fill="none"/>`);

  // Side labels beside their middles, outside the shape.
  P.forEach((p, i) => {
    // A height along a side is written on that side, unless the side has its own label.
    const text = fig.sides?.[i] || (hl?.side === i ? extra : undefined);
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
    texts.push(placeLabel(m[0] + nx * 15, m[1] + ny * 15 + 5, prettyLabel(text), { anchor: Math.abs(nx) < 0.3 ? "middle" : nx > 0 ? "start" : "end", size: 14, italic: italic(text) }));
  });

  // Corner names outside the corners.
  P.forEach((p, i) => {
    const name = names[i];
    if (!name) return;
    const [x, y] = away(p, 16);
    texts.push(placeLabel(x, y + 5, name, { anchor: "middle", size: 15 }));
  });

  return { svg: svgDocument(width, height, `<g font-family="${FONT}">${parts.join("")}${texts.join("")}</g>`, fig.alt), width, height };
}
