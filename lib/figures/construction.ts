import type { ConstructionFigure, ConstructionObject, GraphView, Rendered } from "./types";
import { FONT, INK, LabelPlacer, MUTED, prettyLabel, r2, svgDocument, type Spot } from "./svg";

/**
 * Olympiad-style constructions: free points, and everything built from them
 * — midpoints, intersections, feet of perpendiculars, circumcircles and
 * incircles, tangents, bisectors — with the marks geometry problems use
 * (equal ticks, angle arcs, right-angle squares).
 *
 * Objects are evaluated in order; each may only use earlier ones, so moving
 * a free point and evaluating again moves everything built from it. An
 * object that cannot be built (the intersection of parallel lines, a tangent
 * from inside a circle) is undefined, and so is everything built on it —
 * never an error, never a guess.
 */

export const CONSTRUCTION_SIZE = { width: 480, height: 400 };

export type Pt = { kind: "pt"; x: number; y: number };
export type Ln = { kind: "ln"; a: Pt; b: Pt; extent: "segment" | "line" | "ray" };
export type Ci = { kind: "ci"; c: Pt; r: number };
type Poly = { kind: "poly"; pts: Pt[] };
export type Value = Pt | Ln | Ci | Poly;

const pt = (x: number, y: number): Pt => ({ kind: "pt", x, y });
const sub = (a: Pt, b: Pt) => [a.x - b.x, a.y - b.y] as const;
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);
const EPS = 1e-9;

function lineIntersect(p: Ln, q: Ln): Pt | null {
  const [dx1, dy1] = sub(p.b, p.a);
  const [dx2, dy2] = sub(q.b, q.a);
  const den = dx1 * dy2 - dy1 * dx2;
  if (Math.abs(den) < EPS) return null;
  const t = ((q.a.x - p.a.x) * dy2 - (q.a.y - p.a.y) * dx2) / den;
  return pt(p.a.x + t * dx1, p.a.y + t * dy1);
}

/** Line–circle meeting points, ordered along the line's direction. */
function lineCircle(l: Ln, c: Ci): Pt[] {
  const [dx, dy] = sub(l.b, l.a);
  const fx = l.a.x - c.c.x;
  const fy = l.a.y - c.c.y;
  const A = dx * dx + dy * dy;
  const B = 2 * (fx * dx + fy * dy);
  const C = fx * fx + fy * fy - c.r * c.r;
  const disc = B * B - 4 * A * C;
  if (A < EPS || disc < -EPS) return [];
  const s = Math.sqrt(Math.max(0, disc));
  return [(-B - s) / (2 * A), (-B + s) / (2 * A)].map((t) => pt(l.a.x + t * dx, l.a.y + t * dy));
}

/** Circle–circle meeting points: first the one to the left of the line from the first centre to the second. */
function circleCircle(p: Ci, q: Ci): Pt[] {
  const d = dist(p.c, q.c);
  if (d < EPS || d > p.r + q.r + EPS || d < Math.abs(p.r - q.r) - EPS) return [];
  const a = (p.r * p.r - q.r * q.r + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, p.r * p.r - a * a));
  const mx = p.c.x + (a * (q.c.x - p.c.x)) / d;
  const my = p.c.y + (a * (q.c.y - p.c.y)) / d;
  const ox = (-(q.c.y - p.c.y) * h) / d;
  const oy = ((q.c.x - p.c.x) * h) / d;
  return [pt(mx + ox, my + oy), pt(mx - ox, my - oy)];
}

function foot(p: Pt, l: Ln): Pt {
  const [dx, dy] = sub(l.b, l.a);
  const t = ((p.x - l.a.x) * dx + (p.y - l.a.y) * dy) / (dx * dx + dy * dy || 1);
  return pt(l.a.x + t * dx, l.a.y + t * dy);
}

function circumcenter(a: Pt, b: Pt, c: Pt): Pt | null {
  const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y));
  if (Math.abs(d) < EPS) return null;
  const a2 = a.x * a.x + a.y * a.y;
  const b2 = b.x * b.x + b.y * b.y;
  const c2 = c.x * c.x + c.y * c.y;
  return pt((a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d, (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d);
}

function incenter(a: Pt, b: Pt, c: Pt): Pt | null {
  const [la, lb, lc] = [dist(b, c), dist(c, a), dist(a, b)];
  const s = la + lb + lc;
  return s < EPS ? null : pt((la * a.x + lb * b.x + lc * c.x) / s, (la * a.y + lb * b.y + lc * c.y) / s);
}

/** The points where tangents from p touch circle c: none from inside. */
function tangentPoints(p: Pt, c: Ci): Pt[] {
  const d = dist(p, c.c);
  if (d < c.r - EPS) return [];
  if (Math.abs(d - c.r) < 1e-7) return [p, p];
  return circleCircle(c, { kind: "ci", c: pt((p.x + c.c.x) / 2, (p.y + c.c.y) / 2), r: d / 2 });
}

/**
 * Every object's value, in order. Undefined (absent from the map) when it
 * cannot be built, or when something it is built on cannot.
 */
export function evaluate(objects: ConstructionObject[]): Map<string, Value> {
  const values = new Map<string, Value>();
  const get = (id: string | undefined) => (id === undefined ? undefined : values.get(id));
  const P = (id: string | undefined) => {
    const v = get(id);
    return v?.kind === "pt" ? v : null;
  };
  const L = (id: string | undefined) => {
    const v = get(id);
    return v?.kind === "ln" ? v : null;
  };
  const C = (id: string | undefined) => {
    const v = get(id);
    return v?.kind === "ci" ? v : null;
  };

  for (const o of objects) {
    const r = o.refs ?? [];
    const which = Math.round(o.value ?? 0) === 1 ? 1 : 0;
    let v: Value | null = null;
    switch (o.type) {
      case "point":
        v = Number.isFinite(o.x) && Number.isFinite(o.y) ? pt(o.x!, o.y!) : null;
        break;
      case "glider": {
        const on = get(r[0]);
        const t = o.value ?? 0.5;
        if (on?.kind === "ln") {
          const tt = on.extent === "segment" ? Math.min(1, Math.max(0, t)) : on.extent === "ray" ? Math.max(0, t) : t;
          v = pt(on.a.x + tt * (on.b.x - on.a.x), on.a.y + tt * (on.b.y - on.a.y));
        } else if (on?.kind === "ci") {
          v = pt(on.c.x + on.r * Math.cos(t * 2 * Math.PI), on.c.y + on.r * Math.sin(t * 2 * Math.PI));
        }
        break;
      }
      case "midpoint": {
        const seg = L(r[0]);
        const [a, b] = seg && r.length === 1 ? [seg.a, seg.b] : [P(r[0]), P(r[1])];
        v = a && b ? pt((a.x + b.x) / 2, (a.y + b.y) / 2) : null;
        break;
      }
      case "intersection": {
        const [p, q] = [get(r[0]), get(r[1])];
        if (p?.kind === "ln" && q?.kind === "ln") v = lineIntersect(p, q);
        else if (p?.kind === "ln" && q?.kind === "ci") v = lineCircle(p, q)[which] ?? null;
        else if (p?.kind === "ci" && q?.kind === "ln") v = lineCircle(q, p)[which] ?? null;
        else if (p?.kind === "ci" && q?.kind === "ci") v = circleCircle(p, q)[which] ?? null;
        break;
      }
      case "foot": {
        const [p, l] = [P(r[0]), L(r[1])];
        v = p && l ? foot(p, l) : null;
        break;
      }
      case "centroid": {
        const [a, b, c] = [P(r[0]), P(r[1]), P(r[2])];
        v = a && b && c ? pt((a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3) : null;
        break;
      }
      case "circumcenter": {
        const [a, b, c] = [P(r[0]), P(r[1]), P(r[2])];
        v = a && b && c ? circumcenter(a, b, c) : null;
        break;
      }
      case "incenter": {
        const [a, b, c] = [P(r[0]), P(r[1]), P(r[2])];
        v = a && b && c ? incenter(a, b, c) : null;
        break;
      }
      case "orthocenter": {
        const [a, b, c] = [P(r[0]), P(r[1]), P(r[2])];
        const o2 = a && b && c ? circumcenter(a, b, c) : null;
        v = a && b && c && o2 ? pt(a.x + b.x + c.x - 2 * o2.x, a.y + b.y + c.y - 2 * o2.y) : null;
        break;
      }
      case "reflection": {
        const p = P(r[0]);
        const over = get(r[1]);
        if (p && over?.kind === "pt") v = pt(2 * over.x - p.x, 2 * over.y - p.y);
        else if (p && over?.kind === "ln") {
          const f = foot(p, over);
          v = pt(2 * f.x - p.x, 2 * f.y - p.y);
        }
        break;
      }
      case "tangent_point": {
        const [p, c] = [P(r[0]), C(r[1])];
        v = p && c ? (tangentPoints(p, c)[which] ?? null) : null;
        break;
      }
      case "segment":
      case "line":
      case "ray": {
        const [a, b] = [P(r[0]), P(r[1])];
        v = a && b && dist(a, b) > EPS ? { kind: "ln", a, b, extent: o.type } : null;
        break;
      }
      case "perpendicular":
      case "parallel": {
        const [p, l] = [P(r[0]), L(r[1])];
        if (p && l) {
          const [dx, dy] = sub(l.b, l.a);
          const [ex, ey] = o.type === "parallel" ? [dx, dy] : [-dy, dx];
          v = { kind: "ln", a: p, b: pt(p.x + ex, p.y + ey), extent: "line" };
        }
        break;
      }
      case "bisector": {
        const [a, vtx, b] = [P(r[0]), P(r[1]), P(r[2])];
        if (a && vtx && b) {
          const [ux, uy] = sub(a, vtx);
          const [wx, wy] = sub(b, vtx);
          const lu = Math.hypot(ux, uy);
          const lw = Math.hypot(wx, wy);
          if (lu > EPS && lw > EPS) {
            const dx = ux / lu + wx / lw;
            const dy = uy / lu + wy / lw;
            v = Math.hypot(dx, dy) > EPS ? { kind: "ln", a: vtx, b: pt(vtx.x + dx, vtx.y + dy), extent: "ray" } : null;
          }
        }
        break;
      }
      case "perp_bisector": {
        const [a, b] = [P(r[0]), P(r[1])];
        if (a && b && dist(a, b) > EPS) {
          const m = pt((a.x + b.x) / 2, (a.y + b.y) / 2);
          v = { kind: "ln", a: m, b: pt(m.x - (b.y - a.y), m.y + (b.x - a.x)), extent: "line" };
        }
        break;
      }
      case "tangent": {
        const [p, c] = [P(r[0]), C(r[1])];
        const t = p && c ? tangentPoints(p, c)[which] : undefined;
        if (p && c && t) {
          // From a point on the circle, the tangent is perpendicular to the radius there.
          v = dist(p, t) < 1e-7 ? { kind: "ln", a: p, b: pt(p.x - (p.y - c.c.y), p.y + (p.x - c.c.x)), extent: "line" } : { kind: "ln", a: p, b: t, extent: "line" };
        }
        break;
      }
      case "circle": {
        const [c, p] = [P(r[0]), P(r[1])];
        v = c && p && dist(c, p) > EPS ? { kind: "ci", c, r: dist(c, p) } : null;
        break;
      }
      case "circle_r": {
        const c = P(r[0]);
        v = c && (o.value ?? 0) > 0 ? { kind: "ci", c, r: o.value! } : null;
        break;
      }
      case "circumcircle": {
        const [a, b, c] = [P(r[0]), P(r[1]), P(r[2])];
        const o2 = a && b && c ? circumcenter(a, b, c) : null;
        v = o2 && a ? { kind: "ci", c: o2, r: dist(o2, a) } : null;
        break;
      }
      case "incircle": {
        const [a, b, c] = [P(r[0]), P(r[1]), P(r[2])];
        const i = a && b && c ? incenter(a, b, c) : null;
        v = i && a && b ? { kind: "ci", c: i, r: dist(i, foot(i, { kind: "ln", a, b, extent: "line" })) } : null;
        break;
      }
      case "polygon": {
        const pts = r.map(P);
        v = pts.length >= 3 && pts.every(Boolean) ? { kind: "poly", pts: pts as Pt[] } : null;
        break;
      }
      default:
        v = null; // marks have no value of their own
    }
    if (v && (v.kind !== "pt" || (Number.isFinite(v.x) && Number.isFinite(v.y)))) values.set(o.id, v);
  }

  return values;
}

const POINT_TYPES = new Set(["point", "glider", "midpoint", "intersection", "foot", "centroid", "circumcenter", "incenter", "orthocenter", "reflection", "tangent_point"]);
export const isPointType = (t: string) => POINT_TYPES.has(t);

/** The window: everything shown, with room for labels; square units. */
export function constructionView(fig: ConstructionFigure, values: Map<string, Value>, width = CONSTRUCTION_SIZE.width, height = CONSTRUCTION_SIZE.height): GraphView {
  if (fig.view) return squared(fig.view, width, height);
  const xs: number[] = [];
  const ys: number[] = [];
  for (const o of fig.objects) {
    if (o.style?.hidden) continue;
    const v = values.get(o.id);
    if (v?.kind === "pt") {
      xs.push(v.x);
      ys.push(v.y);
    } else if (v?.kind === "ci") {
      xs.push(v.c.x - v.r, v.c.x + v.r);
      ys.push(v.c.y - v.r, v.c.y + v.r);
    } else if (v?.kind === "ln" && v.extent === "segment") {
      xs.push(v.a.x, v.b.x);
      ys.push(v.a.y, v.b.y);
    }
  }
  if (!xs.length) return { xmin: -5, xmax: 5, ymin: -4, ymax: 4 };
  let [xmin, xmax, ymin, ymax] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const span = Math.max(xmax - xmin, ymax - ymin, 1);
  const pad = span * 0.12;
  xmin -= pad;
  xmax += pad;
  ymin -= pad;
  ymax += pad;
  return squared({ xmin, xmax, ymin, ymax }, width, height);
}

/** Grown to square units, about its centre: a circle is round on paper and passes through its points. */
function squared(v: GraphView, width: number, height: number): GraphView {
  let { xmin, xmax, ymin, ymax } = v;
  const sx = width / (xmax - xmin);
  const sy = height / (ymax - ymin);
  if (sx < sy) {
    const grow = height / sx - (ymax - ymin);
    ymin -= grow / 2;
    ymax += grow / 2;
  } else {
    const grow = width / sy - (xmax - xmin);
    xmin -= grow / 2;
    xmax += grow / 2;
  }

  return { xmin, xmax, ymin, ymax };
}

export function constructionLayout(fig: ConstructionFigure, width = CONSTRUCTION_SIZE.width, height = CONSTRUCTION_SIZE.height) {
  const values = evaluate(fig.objects);
  const view = constructionView(fig, values, width, height);
  const sx = width / (view.xmax - view.xmin);
  const sy = height / (view.ymax - view.ymin);
  const px = (p: { x: number; y: number }): [number, number] => [(p.x - view.xmin) * sx, height - (p.y - view.ymin) * sy];
  const unpx = (x: number, y: number) => ({ x: view.xmin + x / sx, y: view.ymin + (height - y) / sy });

  return { values, view, px, unpx, scale: sx };
}

/** A line's visible piece: a segment as is; a ray or line clipped to the frame. */
export function visiblePart(l: Ln, px: (p: Pt) => [number, number], width: number, height: number): [number, number, number, number] | null {
  const [ax, ay] = px(l.a);
  const [bx, by] = px(l.b);
  if (l.extent === "segment") return [ax, ay, bx, by];
  const dx = bx - ax;
  const dy = by - ay;
  // Parameters where the infinite line crosses the frame (Liang–Barsky).
  let t0 = l.extent === "ray" ? 0 : -Infinity;
  let t1 = Infinity;
  const edges: [number, number][] = [
    [-dx, ax],
    [dx, width - ax],
    [-dy, ay],
    [dy, height - ay],
  ];
  for (const [p, q] of edges) {
    if (Math.abs(p) < EPS) {
      if (q < 0) return null;
    } else {
      const t = q / p;
      if (p < 0) t0 = Math.max(t0, t);
      else t1 = Math.min(t1, t);
    }
  }
  if (t0 > t1 || !Number.isFinite(t0) || !Number.isFinite(t1)) return null;
  return [ax + t0 * dx, ay + t0 * dy, ax + t1 * dx, ay + t1 * dy];
}

/** A point's name by default: an id like "A", "B1", "O'" names itself; "p3" does not. */
export const defaultLabel = (o: ConstructionObject) => (o.label !== undefined ? o.label : /^[A-Z][0-9']*$/.test(o.id) ? o.id : "");

export function renderConstruction(fig: ConstructionFigure, width = CONSTRUCTION_SIZE.width, height = CONSTRUCTION_SIZE.height): Rendered {
  const { values, px } = constructionLayout(fig, width, height);
  const fills: string[] = [];
  const strokes: string[] = [];
  const marks: string[] = [];
  const dots: string[] = [];
  const placer = new LabelPlacer({ x0: 2, y0: 2, x1: width - 2, y1: height - 2 });
  const texts: string[] = [];
  /** Names of lines, circles and angles: placed after the points' names, which matter more. */
  const later: (() => string)[] = [];

  const visible = fig.objects.filter((o) => !o.style?.hidden);
  const shownPoints = visible.filter((o) => isPointType(o.type) && values.get(o.id)?.kind === "pt");
  const centre = shownPoints.length
    ? shownPoints.reduce((s, o) => {
        const [x, y] = px(values.get(o.id) as Pt);
        return [s[0] + x / shownPoints.length, s[1] + y / shownPoints.length];
      }, [0, 0])
    : [width / 2, height / 2];

  /** Names keep off the drawing: every line and circle is a row of small boxes to avoid. */
  const keepOff = (x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.min(200, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 7));
    for (let k = 0; k <= n; k++) {
      const x = x0 + ((x1 - x0) * k) / n;
      const y = y0 + ((y1 - y0) * k) / n;
      placer.block({ x0: x - 1.5, y0: y - 1.5, x1: x + 1.5, y1: y + 1.5 });
    }
  };

  const stroke = (o: ConstructionObject, d: string, extra = "") =>
    `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${o.style?.bold ? 2.6 : 1.6}" stroke-linecap="round"${o.style?.dashed ? ' stroke-dasharray="6 4"' : ""}${extra}/>`;

  for (const o of visible) {
    const v = values.get(o.id);
    if (!v) continue;
    if (v.kind === "poly") {
      const d = "M" + v.pts.map((p) => px(p).map(r2).join(" ")).join("L") + "Z";
      fills.push(`<path d="${d}" fill="#eef2ff" stroke="none"/>`);
      v.pts.forEach((p, i) => {
        const [a, b] = [px(p), px(v.pts[(i + 1) % v.pts.length])];
        keepOff(a[0], a[1], b[0], b[1]);
      });
      strokes.push(stroke(o, d));
    } else if (v.kind === "ci") {
      const [cx, cy] = px(v.c);
      const [ex] = px({ x: v.c.x + v.r, y: v.c.y });
      const rr = Math.abs(ex - cx);
      const steps = Math.min(120, Math.max(12, Math.ceil((2 * Math.PI * rr) / 7)));
      for (let k = 0; k < steps; k++) {
        const a = (2 * Math.PI * k) / steps;
        const b = (2 * Math.PI * (k + 1)) / steps;
        keepOff(cx + rr * Math.cos(a), cy + rr * Math.sin(a), cx + rr * Math.cos(b), cy + rr * Math.sin(b));
      }
      strokes.push(`<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(Math.abs(ex - cx))}" fill="none" stroke="${INK}" stroke-width="${o.style?.bold ? 2.6 : 1.6}"${o.style?.dashed ? ' stroke-dasharray="6 4"' : ""}/>`);
      // A circle's name (ω) sits just outside it, upper right.
      if (o.label) later.push(() => placer.place(cx + Math.abs(ex - cx) * 0.72, cy - Math.abs(ex - cx) * 0.72, prettyLabel(o.label!), { italic: true, spots: [{ dx: 4, dy: -4, anchor: "start" }, { dx: -4, dy: -4, anchor: "end" }, { dx: 4, dy: 14, anchor: "start" }] }));
    } else if (v.kind === "ln") {
      const part = visiblePart(v, px, width, height);
      if (!part) continue;
      strokes.push(stroke(o, `M${r2(part[0])} ${r2(part[1])}L${r2(part[2])} ${r2(part[3])}`));
      keepOff(...part);
      if (o.label) later.push(() => placer.place((part[0] + part[2]) / 2, (part[1] + part[3]) / 2, prettyLabel(o.label!), { italic: /^[a-z]$/.test(o.label!) }));
    }
  }

  // Marks: equal ticks across a segment's middle, arcs at an angle, the square of a right angle.
  for (const o of visible) {
    const r = o.refs ?? [];
    if (o.type === "ticks") {
      const seg = values.get(r[0]);
      const [a, b] = seg?.kind === "ln" ? [seg.a, seg.b] : [values.get(r[0]), values.get(r[1])];
      if (a?.kind !== "pt" || b?.kind !== "pt") continue;
      const [ax, ay] = px(a);
      const [bx, by] = px(b);
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const [ux, uy] = [(bx - ax) / len, (by - ay) / len];
      const n = Math.max(1, Math.min(3, Math.round(o.value ?? 1)));
      for (let k = 0; k < n; k++) {
        const off = (k - (n - 1) / 2) * 5;
        const mx = (ax + bx) / 2 + ux * off;
        const my = (ay + by) / 2 + uy * off;
        marks.push(`M${r2(mx - uy * 6)} ${r2(my + ux * 6)}L${r2(mx + uy * 6)} ${r2(my - ux * 6)}`);
      }
    } else if (o.type === "angle_mark" || o.type === "right_mark") {
      const [a, vt, b] = [values.get(r[0]), values.get(r[1]), values.get(r[2])];
      if (a?.kind !== "pt" || vt?.kind !== "pt" || b?.kind !== "pt") continue;
      const [vx, vy] = px(vt);
      const unit = (p: Pt) => {
        const [x, y] = px(p);
        const l = Math.hypot(x - vx, y - vy) || 1;
        return [(x - vx) / l, (y - vy) / l];
      };
      const [ux, uy] = unit(a);
      const [wx, wy] = unit(b);
      if (o.type === "right_mark") {
        const s = 11;
        marks.push(`M${r2(vx + ux * s)} ${r2(vy + uy * s)}L${r2(vx + (ux + wx) * s)} ${r2(vy + (uy + wy) * s)}L${r2(vx + wx * s)} ${r2(vy + wy * s)}`);
      } else {
        const n = Math.max(1, Math.min(3, Math.round(o.value ?? 1)));
        const sweep = ux * wy - uy * wx > 0 ? 1 : 0;
        for (let k = 0; k < n; k++) {
          const rr = 16 + k * 4;
          marks.push(`M${r2(vx + ux * rr)} ${r2(vy + uy * rr)}A${rr} ${rr} 0 0 ${sweep} ${r2(vx + wx * rr)} ${r2(vy + wy * rr)}`);
        }
        if (o.label) {
          const bx = ux + wx;
          const by = uy + wy;
          const bl = Math.hypot(bx, by) || 1;
          later.push(() => placer.place(vx + (bx / bl) * 32, vy + (by / bl) * 32 + 4, prettyLabel(o.label!), { size: 12, spots: [{ dx: 0, dy: 0, anchor: "middle" }, { dx: 0, dy: 10, anchor: "middle" }, { dx: 0, dy: -10, anchor: "middle" }] }));
        }
      }
    }
  }

  // Points last, with their names outside the figure where there is room.
  for (const o of shownPoints) {
    const [x, y] = px(values.get(o.id) as Pt);
    if (x < -2 || x > width + 2 || y < -2 || y > height + 2) continue;
    dots.push(`<circle cx="${r2(x)}" cy="${r2(y)}" r="${o.type === "point" || o.type === "glider" ? 3 : 2.6}" fill="${INK}"/>`);
    placer.block({ x0: x - 4, y0: y - 4, x1: x + 4, y1: y + 4 });
  }
  for (const o of shownPoints) {
    const name = defaultLabel(o);
    if (!name) continue;
    const [x, y] = px(values.get(o.id) as Pt);
    const dx = x - centre[0];
    const dy = y - centre[1];
    const l = Math.hypot(dx, dy) || 1;
    const [ox, oy] = [(dx / l) * 12, (dy / l) * 12];
    const away: Spot = { dx: ox, dy: oy + 5, anchor: Math.abs(ox) < 4 ? "middle" : ox > 0 ? "start" : "end" };
    texts.push(placer.place(x, y, name, { size: 14, spots: [away, ...[[9, -7, "start"], [-9, -7, "end"], [9, 16, "start"], [-9, 16, "end"]].map(([sx, sy, an]) => ({ dx: sx as number, dy: sy as number, anchor: an as Spot["anchor"] }))] }));
  }

  for (const f of later) texts.push(f());

  const body =
    fills.join("") +
    strokes.join("") +
    (marks.length ? `<path d="${marks.join("")}" fill="none" stroke="${INK}" stroke-width="1.3"/>` : "") +
    dots.join("") +
    texts.join("");

  return { svg: svgDocument(width, height, `<g font-family="${FONT}" color="${MUTED}">${body}</g>`, fig.alt), width, height };
}

const MARK_TYPES = new Set(["ticks", "angle_mark", "right_mark"]);

/** The first object meant to be seen that cannot be built, or null. */
export function unbuilt(fig: ConstructionFigure): ConstructionObject | null {
  const values = evaluate(fig.objects ?? []);
  return (fig.objects ?? []).find((o) => !o.style?.hidden && !MARK_TYPES.has(o.type) && !values.has(o.id)) ?? null;
}

/**
 * A model's construction that fails only because its free points sit in a
 * special position — A straight above the middle of BC, so the foot of the
 * altitude and the midpoint coincide — nudged into a general one. The
 * nudges are small and deterministic; null when none of them helps.
 */
export function generalPosition(fig: ConstructionFigure): ConstructionFigure | null {
  if (!unbuilt(fig)) return fig;
  const free = fig.objects.filter((o) => o.type === "point");
  if (!free.length) return null;
  const xs = free.map((o) => o.x ?? 0);
  const ys = free.map((o) => o.y ?? 0);
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1);
  for (let attempt = 1; attempt <= 16; attempt++) {
    const size = span * (0.06 + 0.01 * attempt);
    let i = 0;
    const objects = fig.objects.map((o) => {
      if (o.type !== "point") return o;
      const a = (i++ * 2.39996 + attempt * 1.1) % (2 * Math.PI); // golden-angle spread: no two points move alike
      return { ...o, x: Math.round(((o.x ?? 0) + size * Math.cos(a)) * 10) / 10, y: Math.round(((o.y ?? 0) + size * Math.sin(a)) * 10) / 10 };
    });
    const next = { ...fig, objects };
    if (!unbuilt(next)) return next;
  }
  return null;
}
