import { LOOK_COLORS } from "./look";
import type { ConstructionFigure, ConstructionObject, GraphView, Rendered } from "./types";
import { FONT, INK, LabelPlacer, MUTED, fillOf, prettyLabel, r2, rightMarkPath, svgDocument, type Spot } from "./svg";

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

  const byId = new Map(objects.map((o) => [o.id, o]));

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
      case "vector": {
        // From a point: to another point, or by its components (x, y).
        const a = P(r[0]);
        const b = r[1] !== undefined ? P(r[1]) : a && Number.isFinite(o.x) && Number.isFinite(o.y) ? pt(a.x + o.x!, a.y + o.y!) : null;
        v = a && b && dist(a, b) > EPS ? { kind: "ln", a, b, extent: "segment" } : null;
        break;
      }
      case "body":
      case "ball": {
        // Its centre: at its point, or above it when it rests on a surface (refs[1]) —
        // so forces drawn from the body start in its middle.
        const a = P(r[0]);
        const on = L(r[1]);
        if (a && on) {
          let [dx, dy] = sub(on.b, on.a);
          if (dx < 0 || (dx === 0 && dy < 0)) [dx, dy] = [-dx, -dy];
          const l = Math.hypot(dx, dy) || 1;
          const up = o.type === "ball" ? (o.value ?? 0.35) : (o.value ?? 0.8) * 0.35;
          v = pt(a.x - (dy / l) * up, a.y + (dx / l) * up);
        } else {
          v = a;
        }
        break;
      }
      case "incline": {
        // A slope rising from refs[0] at "value" degrees over the base to refs[1]; its value is the slope.
        const [a, b] = [P(r[0]), P(r[1])];
        const deg = o.value ?? 30;
        if (a && b && dist(a, b) > EPS && deg > 0 && deg < 85) {
          const [dx, dy] = sub(b, a);
          const t = Math.tan((deg * Math.PI) / 180);
          v = { kind: "ln", a, b: pt(b.x - dy * t, b.y + dx * t), extent: "segment" };
        }
        break;
      }
      case "ground":
        v = L(r[0]);
        break;
      case "mirror": {
        const [a, b] = [P(r[0]), P(r[1])];
        v = a && b && dist(a, b) > EPS ? { kind: "ln", a, b, extent: "segment" } : null;
        break;
      }
      case "lens": {
        // Across the principal axis (refs[1], horizontal without one) at its centre; focal length "value", negative for a diverging lens.
        const c = P(r[0]);
        const axis = L(r[1]);
        const f = o.value ?? 2;
        if (c && Math.abs(f) > EPS) {
          const [dx, dy] = axis ? sub(axis.b, axis.a) : [1, 0];
          const l = Math.hypot(dx, dy) || 1;
          const h = Math.max(1, Math.abs(f) * 0.9);
          v = { kind: "ln", a: pt(c.x - (dy / l) * h, c.y + (dx / l) * h), b: pt(c.x + (dy / l) * h, c.y - (dx / l) * h), extent: "segment" };
        }
        break;
      }
      case "focus": {
        // A lens's focal point: "value" 0 on the far side along the axis, 1 on the near side.
        const lens = byId.get(r[0] ?? "");
        const lv = L(r[0]);
        if (lens?.type === "lens" && lv) {
          const c = pt((lv.a.x + lv.b.x) / 2, (lv.a.y + lv.b.y) / 2);
          const [dx, dy] = sub(lv.a, lv.b);
          const l = Math.hypot(dx, dy) || 1;
          const f = Math.abs(lens.value ?? 2) * (which ? -1 : 1);
          v = pt(c.x + (dy / l) * f, c.y - (dx / l) * f);
        }
        break;
      }
      default:
        v = null; // marks have no value of their own
    }
    if (v && (v.kind !== "pt" || (Number.isFinite(v.x) && Number.isFinite(v.y)))) values.set(o.id, v);
  }

  return values;
}

/**
 * Where a body or ball is drawn, in pixels: the same shape for drawing it and
 * for grabbing it. A box stands on its surface (refs[1]) by its bottom edge;
 * without one it is centred on its point.
 */
export function bodyShape(
  o: ConstructionObject,
  values: Map<string, Value>,
  px: (p: { x: number; y: number }) => [number, number],
  scale: number,
):
  | { kind: "ball"; cx: number; cy: number; r: number }
  | { kind: "box"; corners: [number, number][]; bx: number; by: number; nx: number; ny: number; h: number; s: number }
  | null {
  const v = values.get(o.id);
  if (v?.kind !== "pt") return null;
  const anchor = values.get(o.refs?.[0] ?? "");
  const [x, y] = px(anchor?.kind === "pt" ? anchor : v);
  const on = values.get(o.refs?.[1] ?? "");
  let [ux, uy] = [1, 0];
  if (on?.kind === "ln") {
    const [ax, ay] = px(on.a);
    const [bx, by] = px(on.b);
    const l = Math.hypot(bx - ax, by - ay) || 1;
    [ux, uy] = bx >= ax ? [(bx - ax) / l, (by - ay) / l] : [(ax - bx) / l, (ay - by) / l];
  }
  const [nx, ny] = [uy, -ux]; // up, off the surface
  if (o.type === "ball") {
    const rr = Math.max(6, (o.value ?? 0.35) * scale);
    const [cx, cy] = on?.kind === "ln" ? [x + nx * rr, y + ny * rr] : [x, y];
    return { kind: "ball", cx, cy, r: rr };
  }
  const s = Math.max(14, (o.value ?? 0.8) * scale);
  // Bottom centre on the surface; otherwise centred on the point.
  const [bx, by] = on?.kind === "ln" ? [x, y] : [x - nx * (s * 0.35), y - ny * (s * 0.35)];
  const w = s / 2;
  const h = s * 0.7;
  const corners: [number, number][] = [
    [bx - ux * w, by - uy * w],
    [bx + ux * w, by + uy * w],
    [bx + ux * w + nx * h, by + uy * w + ny * h],
    [bx - ux * w + nx * h, by - uy * w + ny * h],
  ];
  return { kind: "box", corners, bx, by, nx, ny, h, s };
}

/** Where a point lies along a line (0 at its first point, 1 at its second) or round a circle (turns). */
export function paramOn(v: Value, p: { x: number; y: number }): number {
  if (v.kind === "ln") {
    const dx = v.b.x - v.a.x;
    const dy = v.b.y - v.a.y;
    const t = ((p.x - v.a.x) * dx + (p.y - v.a.y) * dy) / (dx * dx + dy * dy || 1);
    return v.extent === "segment" ? Math.max(0, Math.min(1, t)) : v.extent === "ray" ? Math.max(0, t) : t;
  }
  if (v.kind === "ci") {
    const a = Math.atan2(p.y - v.c.y, p.x - v.c.x) / (2 * Math.PI);
    return a < 0 ? a + 1 : a;
  }
  return 0;
}

const POINT_TYPES = new Set(["point", "glider", "midpoint", "intersection", "foot", "centroid", "circumcenter", "incenter", "orthocenter", "reflection", "tangent_point", "focus"]);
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
  // Where a lens forms the image of a point the picture shows, the frame takes it in too: the rays met
  // beyond the page's edge once, the image (the point of the drawing) never seen.
  const shown = [...xs.keys()].map((i) => pt(xs[i], ys[i]));
  for (const o of fig.objects) {
    const v = values.get(o.id);
    if (o.type !== "lens" || v?.kind !== "ln" || !o.value) continue;
    const c = pt((v.a.x + v.b.x) / 2, (v.a.y + v.b.y) / 2);
    const [nx, ny] = sub(v.b, v.a), l = Math.hypot(nx, ny) || 1;
    const n = [nx / l, ny / l], u = [n[1], -n[0]], f = o.value;
    for (const p of shown) {
      const d = (p.x - c.x) * u[0] + (p.y - c.y) * u[1], h = (p.x - c.x) * n[0] + (p.y - c.y) * n[1], s = Math.abs(d);
      if (s < EPS || Math.abs(s - f) < EPS) continue;
      const s2 = (f * s) / (s - f);
      if (!Number.isFinite(s2) || Math.abs(s2) > 6 * Math.abs(f)) continue;
      const d2 = -Math.sign(d) * s2, h2 = (-h * s2) / s;
      xs.push(c.x + u[0] * d2 + n[0] * h2);
      ys.push(c.y + u[1] * d2 + n[1] * h2);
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
export const defaultLabel = (o: ConstructionObject) =>
  o.label !== undefined ? o.label : /^[A-Z][0-9']*$/.test(o.id) ? o.id : o.type === "focus" ? "F" : "";

/**
 * What an object measures: a segment its length, a circle its radius, an
 * angle mark its angle in degrees — in the figure's own units, so a triangle
 * drawn with sides 3, 4, 5 reads 3, 4, 5.
 */
export function measure(o: ConstructionObject, values: Map<string, Value>): { kind: "length" | "radius" | "angle"; value: number } | null {
  const v = values.get(o.id);
  if (o.type === "angle_mark" || o.type === "right_mark") {
    const [a, c, b] = (o.refs ?? []).map((r) => values.get(r));
    if (a?.kind !== "pt" || c?.kind !== "pt" || b?.kind !== "pt") return null;
    const u = Math.atan2(a.y - c.y, a.x - c.x);
    const w = Math.atan2(b.y - c.y, b.x - c.x);
    let deg = Math.abs(((w - u) * 180) / Math.PI) % 360;
    if (deg > 180) deg = 360 - deg;
    return { kind: "angle", value: deg };
  }
  if (v?.kind === "ln" && v.extent === "segment") return { kind: "length", value: dist(v.a, v.b) };
  if (v?.kind === "ci") return { kind: "radius", value: v.r };
  return null;
}

/** A measure as written on the figure: "5", "2,5", "r = 3", "60°". */
export function measureText(m: { kind: "length" | "radius" | "angle"; value: number }): string {
  const n = (x: number, d: number) => String(Math.round(x * 10 ** d) / 10 ** d).replace(".", ",");
  return m.kind === "angle" ? `${n(m.value, 1)}°` : m.kind === "radius" ? `r = ${n(m.value, 2)}` : n(m.value, 2);
}

/** How far apart, in pixels, parallel forces from one body are drawn. */
const PARALLEL_GAP = 16;

/**
 * Vectors that start at the same place and point the same way (two forces
 * to the right on one body) would be drawn one over the other, their names
 * piled up at the tip. Each such group is spread across its direction,
 * PARALLEL_GAP apart and centred on where they start: id => pixel shift.
 */
export function parallelShifts(objects: ConstructionObject[], values: Map<string, Value>, px: (p: Pt) => [number, number]): Map<string, [number, number]> {
  const arrows = objects.flatMap((o) => {
    const v = values.get(o.id);
    if (o.type !== "vector" || v?.kind !== "ln") return [];
    const [ax, ay] = px(v.a);
    const [bx, by] = px(v.b);
    const l = Math.hypot(bx - ax, by - ay);
    return l > EPS ? [{ id: o.id, ax, ay, ux: (bx - ax) / l, uy: (by - ay) / l }] : [];
  });
  const out = new Map<string, [number, number]>();
  const done = new Set<string>();
  for (const a of arrows) {
    if (done.has(a.id)) continue;
    // Same start (within 2 px) and within about 8° of the same direction.
    const group = arrows.filter((b) => !done.has(b.id) && Math.hypot(b.ax - a.ax, b.ay - a.ay) < 2 && a.ux * b.ux + a.uy * b.uy > 0.99);
    group.forEach((b) => done.add(b.id));
    if (group.length < 2) continue;
    const [nx, ny] = [-a.uy, a.ux];
    group.forEach((b, k) => {
      const off = (k - (group.length - 1) / 2) * PARALLEL_GAP;
      out.set(b.id, [nx * off, ny * off]);
    });
  }
  return out;
}

export function renderConstruction(fig: ConstructionFigure, width = CONSTRUCTION_SIZE.width, height = CONSTRUCTION_SIZE.height): Rendered {
  const { values, px, scale } = constructionLayout(fig, width, height);
  const fills: string[] = [];
  const strokes: string[] = [];
  const marks: string[] = [];
  const dots: string[] = [];
  const placer = new LabelPlacer({ x0: 2, y0: 2, x1: width - 2, y1: height - 2 });
  const texts: string[] = [];
  /** Names of lines, circles and angles: placed after the points' names, which matter more. */
  const later: (() => string)[] = [];

  const visible = fig.objects.filter((o) => !o.style?.hidden);
  /** What is written beside an object: the teacher's label, else — when asked — its measure. */
  const textOf = (o: ConstructionObject): string | undefined => {
    if (o.label) return o.label;
    if (!o.style?.measure) return undefined;
    const m = measure(o, values);
    return m ? measureText(m) : undefined;
  };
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

  /** An object's own colour (a coloured force, a highlighted segment), else ink. */
  const inkOf = (o: ConstructionObject) => (o.style?.color ? LOOK_COLORS[o.style.color].ink : INK);
  const stroke = (o: ConstructionObject, d: string, extra = "") =>
    `<path d="${d}" fill="none" stroke="${inkOf(o)}" stroke-width="${o.style?.bold ? 2.6 : 1.6}" stroke-linecap="round"${o.style?.dashed ? ' stroke-dasharray="6 4"' : ""}${extra}/>`;

  /** A filled arrowhead with its tip at (x, y), pointing along (ux, uy). */
  const head = (x: number, y: number, ux: number, uy: number, size = 10, color = INK) =>
    `<path d="M${r2(x)} ${r2(y)}L${r2(x - ux * size - uy * size * 0.42)} ${r2(y - uy * size + ux * size * 0.42)}L${r2(x - ux * size + uy * size * 0.42)} ${r2(y - uy * size - ux * size * 0.42)}Z" fill="${color}"/>`;
  /** Short slanted strokes along a surface, on the right of a→b: under the ground, behind a mirror. */
  const hatch = (x0: number, y0: number, x1: number, y1: number) => {
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const [ux, uy] = [(x1 - x0) / len, (y1 - y0) / len];
    const [nx, ny] = [-uy, ux];
    let d = "";
    for (let k = 6; k < len; k += 9) {
      const [x, y] = [x0 + ux * k, y0 + uy * k];
      d += `M${r2(x)} ${r2(y)}l${r2(nx * 7 - ux * 6)} ${r2(ny * 7 - uy * 6)}`;
    }
    return `<path d="${d}" stroke="${INK}" stroke-width="1"/>`;
  };

  const shift = parallelShifts(visible, values, px);

  for (const o of visible) {
    const v = values.get(o.id);
    if (!v) continue;
    if (v.kind === "poly") {
      const d = "M" + v.pts.map((p) => px(p).map(r2).join(" ")).join("L") + "Z";
      fills.push(`<path d="${d}" fill="${fillOf(o.style?.fill, "#eef2ff")}" stroke="none"/>`);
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
      if (o.style?.fill && o.style.fill !== "none") fills.push(`<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(rr)}" fill="${fillOf(o.style.fill, "none")}"/>`);
      strokes.push(`<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(Math.abs(ex - cx))}" fill="none" stroke="${inkOf(o)}" stroke-width="${o.style?.bold ? 2.6 : 1.6}"${o.style?.dashed ? ' stroke-dasharray="6 4"' : ""}/>`);
      // A circle's name (ω) sits just outside it, upper right.
      const circleText = textOf(o);
      if (circleText) later.push(() => placer.place(cx + Math.abs(ex - cx) * 0.72, cy - Math.abs(ex - cx) * 0.72, prettyLabel(circleText), { italic: true, spots: [{ dx: 4, dy: -4, anchor: "start" }, { dx: -4, dy: -4, anchor: "end" }, { dx: 4, dy: 14, anchor: "start" }] }));
    } else if (v.kind === "pt" && (o.type === "body" || o.type === "ball")) {
      // A box or a ball at its point; resting on a surface (refs[1]) when given one.
      const shape = bodyShape(o, values, px, scale)!;
      if (shape.kind === "ball") {
        const { cx, cy, r: rr } = shape;
        fills.push(`<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(rr)}" fill="${fillOf(o.style?.fill, "#e0e7ff")}" stroke="${inkOf(o)}" stroke-width="1.6"/>`);
        placer.block({ x0: cx - rr, y0: cy - rr, x1: cx + rr, y1: cy + rr });
        if (o.label) later.push(() => placer.place(cx, cy, prettyLabel(o.label!), { italic: true, size: 14, spots: [{ dx: -rr - 4, dy: -rr * 0.5, anchor: "end" }, { dx: rr + 4, dy: -rr * 0.5, anchor: "start" }, { dx: 0, dy: -rr - 6, anchor: "middle" }] }));
      } else {
        const { corners, bx, by, nx, ny, h, s } = shape;
        fills.push(`<path d="M${corners.map(([cx, cy]) => `${r2(cx)} ${r2(cy)}`).join("L")}Z" fill="${fillOf(o.style?.fill, "#e0e7ff")}" stroke="${inkOf(o)}" stroke-width="1.6" stroke-linejoin="round"/>`);
        const xs = corners.map((c) => c[0]);
        const ys = corners.map((c) => c[1]);
        placer.block({ x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) });
        // Its name beside the box, clear of the forces drawn from its middle.
        if (o.label) {
          const [mx, my] = [bx + nx * h * 0.5, by + ny * h * 0.5];
          const out = s * 0.55 + 4;
          later.push(() => placer.place(mx, my, prettyLabel(o.label!), { italic: true, size: 14, spots: [{ dx: -out, dy: -out * 0.4, anchor: "end" }, { dx: out, dy: -out * 0.4, anchor: "start" }, { dx: -out, dy: out * 0.6, anchor: "end" }, { dx: out, dy: out * 0.6, anchor: "start" }, { dx: 0, dy: -out - 4, anchor: "middle" }] }));
        }
      }
    } else if (v.kind === "ln" && o.type !== "segment" && o.type !== "line" && o.type !== "ray" && ["vector", "incline", "ground", "lens", "mirror"].includes(o.type)) {
      // Forces pointing the same way from the same body are drawn side by side, never one over the other.
      const [sx, sy] = shift.get(o.id) ?? [0, 0];
      const [ax, ay] = px(v.a).map((c, i) => c + (i ? sy : sx));
      const [bx, by] = px(v.b).map((c, i) => c + (i ? sy : sx));
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const [ux, uy] = [(bx - ax) / len, (by - ay) / len];
      if (o.type === "vector") {
        // A force: thick, with its head at the tip and its name beside the tip.
        strokes.push(`<path d="M${r2(ax)} ${r2(ay)}L${r2(bx - ux * 6)} ${r2(by - uy * 6)}" stroke="${inkOf(o)}" stroke-width="2.4" stroke-linecap="round"${o.style?.dashed ? ' stroke-dasharray="6 4"' : ""} data-el="${o.id}"/>`, head(bx, by, ux, uy, 11, inkOf(o)));
        keepOff(ax, ay, bx, by);
        if (o.label) later.push(() => placer.place(bx, by, prettyLabel(o.label!), { italic: true, size: 14, spots: [{ dx: ux * 10 + 4, dy: uy * 10 + 5, anchor: ux >= 0 ? "start" : "end" }, { dx: 8, dy: -6, anchor: "start" }, { dx: -8, dy: -6, anchor: "end" }, { dx: 8, dy: 16, anchor: "start" }, { dx: -8, dy: 16, anchor: "end" }] }));
      } else if (o.type === "incline") {
        // The wedge: base (refs) to the foot of the slope's top, the slope, the angle at its foot.
        const base = values.get(o.refs?.[1] ?? "");
        const [cx, cy] = [bx, by];
        const [fx, fy] = base?.kind === "pt" ? px(base) : [bx, ay];
        fills.push(`<path d="M${r2(ax)} ${r2(ay)}L${r2(fx)} ${r2(fy)}L${r2(cx)} ${r2(cy)}Z" fill="${fillOf(o.style?.fill, "#f1f5f9")}" stroke="${inkOf(o)}" stroke-width="1.6" stroke-linejoin="round"/>`);
        strokes.push(hatch(ax, ay, fx, fy));
        keepOff(ax, ay, cx, cy);
        keepOff(ax, ay, fx, fy);
        keepOff(fx, fy, cx, cy);
        const bl = Math.hypot(fx - ax, fy - ay) || 1;
        const [wx, wy] = [(fx - ax) / bl, (fy - ay) / bl];
        const rr = 24;
        marks.push(`M${r2(ax + wx * rr)} ${r2(ay + wy * rr)}A${rr} ${rr} 0 0 0 ${r2(ax + ux * rr)} ${r2(ay + uy * rr)}`);
        if (o.label) later.push(() => placer.place(ax + (wx + ux) * 22, ay + (wy + uy) * 22 + 4, prettyLabel(o.label!), { size: 12, spots: [{ dx: 8, dy: 0, anchor: "start" }, { dx: 12, dy: 6, anchor: "start" }] }));
      } else if (o.type === "ground" || o.type === "mirror") {
        strokes.push(`<path d="M${r2(ax)} ${r2(ay)}L${r2(bx)} ${r2(by)}" stroke="${INK}" stroke-width="${o.type === "mirror" ? 2.6 : 1.8}"/>`, hatch(ax, ay, bx, by));
        keepOff(ax, ay, bx, by);
      } else if (o.type === "lens") {
        // ↕ converging, with heads outward; diverging, with heads turned in.
        const out = (o.value ?? 2) > 0;
        strokes.push(`<path d="M${r2(ax)} ${r2(ay)}L${r2(bx)} ${r2(by)}" stroke="${INK}" stroke-width="2"/>`);
        strokes.push(out ? head(ax, ay, -ux, -uy) + head(bx, by, ux, uy) : head(ax + ux * 10, ay + uy * 10, ux, uy) + head(bx - ux * 10, by - uy * 10, -ux, -uy));
        keepOff(ax, ay, bx, by);
        if (o.label) later.push(() => placer.place(ax, ay, prettyLabel(o.label!), { spots: [{ dx: 8, dy: 4, anchor: "start" }, { dx: -8, dy: 4, anchor: "end" }] }));
      }
    } else if (v.kind === "ln") {
      const part = visiblePart(v, px, width, height);
      if (!part) continue;
      strokes.push(stroke(o, `M${r2(part[0])} ${r2(part[1])}L${r2(part[2])} ${r2(part[3])}`));
      if (o.style?.arrow) {
        // A ray of light: which way it goes, halfway along what is seen.
        const l = Math.hypot(part[2] - part[0], part[3] - part[1]) || 1;
        const [ux, uy] = [(part[2] - part[0]) / l, (part[3] - part[1]) / l];
        strokes.push(head((part[0] + part[2]) / 2 + ux * 5, (part[1] + part[3]) / 2 + uy * 5, ux, uy, 9));
      }
      keepOff(...part);
      const lineText = textOf(o);
      if (lineText) later.push(() => placer.place((part[0] + part[2]) / 2, (part[1] + part[3]) / 2, prettyLabel(lineText), { italic: /^[a-z]$/.test(lineText) }));
    }
  }

  // A foot that falls past the end of its segment (the altitude of an obtuse
  // triangle) gets the segment extended to it, dashed, as textbooks draw it.
  // A height drawn to a foot without its right angle marked gets the mark:
  // the perpendicular is how the foot is built, never something to find.
  for (const o of fig.objects) {
    const drawnTo = visible.find((x) => x.type === "segment" && x.refs?.includes(o.id) && x.refs?.includes(o.refs?.[0] ?? ""));
    // A hidden foot counts when the height to it is drawn.
    if (o.type !== "foot" || (o.style?.hidden && !drawnTo)) continue;
    const f = values.get(o.id);
    const line = values.get(o.refs?.[1] ?? "");
    const from = values.get(o.refs?.[0] ?? "");
    if (f?.kind !== "pt" || line?.kind !== "ln") continue;
    const [dx, dy] = [line.b.x - line.a.x, line.b.y - line.a.y];
    const l2 = dx * dx + dy * dy;
    if (!l2) continue;
    const t = ((f.x - line.a.x) * dx + (f.y - line.a.y) * dy) / l2;
    const [fx, fy] = px(f);
    const outside = line.extent === "segment" && (t < -0.005 || t > 1.005);
    if (outside) {
      const [ex, ey] = px(t < 0 ? line.a : line.b);
      strokes.push(`<path d="M${r2(ex)} ${r2(ey)}L${r2(fx)} ${r2(fy)}" fill="none" stroke="${INK}" stroke-width="1.3" stroke-linecap="round" stroke-dasharray="6 4"/>`);
      keepOff(ex, ey, fx, fy);
    }
    const marked = visible.some((x) => x.type === "right_mark" && x.refs?.[1] === o.id);
    if (drawnTo && !marked && from?.kind === "pt") {
      // Toward the nearer end when the foot is past the side, else along the longer part.
      const end = outside ? (t < 0 ? line.a : line.b) : t < 0.5 ? line.b : line.a;
      const square = rightMarkPath([fx, fy], px(from), px(end));
      if (square) marks.push(square);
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
        // Sized to the shorter arm, inside the angle. At a foot that landed on a
        // ref point (a right angle at B: the foot is B), the arm goes along the
        // foot's line instead.
        let [pa, pb] = [px(a), px(b)];
        const along = (p: [number, number]) => {
          const base = fig.objects.find((x) => x.id === r[1]);
          const line = base?.type === "foot" ? values.get(base.refs?.[1] ?? "") : undefined;
          if (line?.kind !== "ln") return p;
          const [e0, e1] = [px(line.a), px(line.b)];
          return Math.hypot(e0[0] - vx, e0[1] - vy) > Math.hypot(e1[0] - vx, e1[1] - vy) ? e0 : e1;
        };
        if (Math.hypot(pa[0] - vx, pa[1] - vy) < 1) pa = along(pa);
        if (Math.hypot(pb[0] - vx, pb[1] - vy) < 1) pb = along(pb);
        const square = rightMarkPath([vx, vy], pa, pb);
        marks.push(square);
        // Names keep off the square.
        const xy = square.replace(/^M/, "").split("L").map((q) => q.split(" ").map(Number));
        if (xy.length === 3) {
          const xs = [vx, ...xy.map((q) => q[0])];
          const ys = [vy, ...xy.map((q) => q[1])];
          placer.block({ x0: Math.min(...xs) - 1, y0: Math.min(...ys) - 1, x1: Math.max(...xs) + 1, y1: Math.max(...ys) + 1 });
        }
      } else {
        const n = Math.max(1, Math.min(3, Math.round(o.value ?? 1)));
        const sweep = ux * wy - uy * wx > 0 ? 1 : 0;
        for (let k = 0; k < n; k++) {
          const rr = 16 + k * 4;
          marks.push(`M${r2(vx + ux * rr)} ${r2(vy + uy * rr)}A${rr} ${rr} 0 0 ${sweep} ${r2(vx + wx * rr)} ${r2(vy + wy * rr)}`);
        }
        const angleText = textOf(o);
        if (angleText) {
          const bx = ux + wx;
          const by = uy + wy;
          const bl = Math.hypot(bx, by) || 1;
          later.push(() => placer.place(vx + (bx / bl) * 32, vy + (by / bl) * 32 + 4, prettyLabel(angleText), { size: 12, spots: [{ dx: 0, dy: 0, anchor: "middle" }, { dx: 0, dy: 10, anchor: "middle" }, { dx: 0, dy: -10, anchor: "middle" }] }));
        }
      }
    }
  }

  // Points last, with their names outside the figure where there is room.
  for (const o of shownPoints) {
    const [x, y] = px(values.get(o.id) as Pt);
    if (x < -2 || x > width + 2 || y < -2 || y > height + 2) continue;
    dots.push(`<circle cx="${r2(x)}" cy="${r2(y)}" r="${o.type === "point" || o.type === "glider" ? 3 : 2.6}" fill="${inkOf(o)}"/>`);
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

const ID = /^[A-Za-z][A-Za-z0-9_']{0,11}$/;

/** The next free capital for a new point: A…Z, then A1, B1… */
export function nextPointId(objects: ConstructionObject[]): string {
  const used = new Set(objects.map((o) => o.id));
  for (let n = 0; ; n++) {
    for (let c = 65; c <= 90; c++) {
      const id = String.fromCharCode(c) + (n ? String(n) : "");
      if (!used.has(id)) return id;
    }
  }
}

/** A free id for a line, circle or mark: the wished one ("AB") when free, else prefix1, prefix2… */
export function nextId(objects: ConstructionObject[], prefix: string, wish?: string): string {
  const used = new Set(objects.map((o) => o.id));
  if (wish && ID.test(wish) && !used.has(wish)) return wish;
  for (let n = 1; ; n++) if (!used.has(`${prefix}${n}`)) return `${prefix}${n}`;
}

export type Cevian = "bisector" | "median" | "altitude";

/**
 * A triangle's bisector, median or altitude from a vertex to the opposite
 * side, as a segment ending on it: the point where it meets the side (named)
 * and the segment — and for an altitude, the right angle there. The side is
 * a segment between the other two vertices.
 */
export function cevianObjects(kind: Cevian, vertex: string, side: string, list: ConstructionObject[]): ConstructionObject[] {
  const s = list.find((o) => o.id === side);
  const [p, q] = s?.refs ?? [];
  if (!s || !p || !q || p === vertex || q === vertex) return [];
  const foot = nextPointId(list);
  const out: ConstructionObject[] = [];
  if (kind === "median") out.push({ id: foot, type: "midpoint", refs: [side] });
  else if (kind === "altitude") out.push({ id: foot, type: "foot", refs: [vertex, side] });
  else {
    const ray = nextId(list, "bis");
    out.push({ id: ray, type: "bisector", refs: [p, vertex, q], style: { hidden: true } }, { id: foot, type: "intersection", refs: [ray, side], value: 0 });
  }
  const withFoot = [...list, ...out];
  out.push({ id: nextId(withFoot, "s", `${vertex}${foot}`), type: "segment", refs: [vertex, foot] });
  if (kind === "altitude") out.push({ id: nextId([...withFoot, ...out], "m"), type: "right_mark", refs: [vertex, foot, q] });
  return out;
}
