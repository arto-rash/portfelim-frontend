import { bodyShape, paramOn, visiblePart, type Value } from "./construction";
import type { ConstructionObject } from "./types";

/**
 * Grabbing a construction the way one grabs a drawing: press on anything and
 * drag it. What moves is worked out here (the editor only does the pointer):
 *
 * - a free point or a sliding point, as before;
 * - a force's tip: turns and stretches the force;
 * - a body: slides along what it stands on, else moves with its point;
 * - a segment or a polygon: the whole figure it belongs to (the free points
 *   joined to it by sides), so a placed triangle moves without warping;
 * - anything else (a line, a circle, a slope, a lens): the free points it is
 *   built from.
 *
 * Something built only from fixed things (a midpoint's own position) cannot
 * be dragged by itself; it reports "fixed" so the editor can say so.
 */

export type Grab =
  | { kind: "point"; id: string }
  | { kind: "slide"; id: string; glider: string }
  | { kind: "tip"; id: string }
  | { kind: "move"; id: string; points: string[] }
  | { kind: "fixed"; id: string };

type Layout = {
  values: Map<string, Value>;
  px: (p: { x: number; y: number }) => [number, number];
  scale: number;
};

const TIP = 12;
const POINT = 14;
const STROKE = 9;

export function segDist(x: number, y: number, [x0, y0, x1, y1]: [number, number, number, number]): number {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(x - (x0 + t * dx), y - (y0 + t * dy));
}

function inside(x: number, y: number, poly: [number, number][]): boolean {
  let yes = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) yes = !yes;
  }
  return yes;
}

/** The free points an object is built from, through everything between. */
export function freeAncestors(objects: ConstructionObject[], id: string): string[] {
  const byId = new Map(objects.map((o) => [o.id, o]));
  const out = new Set<string>();
  const seen = new Set<string>();
  const walk = (i: string) => {
    if (seen.has(i)) return;
    seen.add(i);
    const o = byId.get(i);
    if (!o) return;
    if (o.type === "point") out.add(i);
    for (const r of o.refs ?? []) walk(r);
  };
  walk(id);
  return [...out];
}

/** Free points joined to these by sides (segments, polygons of free points): the whole figure. */
function figureOf(objects: ConstructionObject[], start: string[]): string[] {
  const free = new Set(objects.filter((o) => o.type === "point").map((o) => o.id));
  const group = new Set(start);
  const sides = objects.filter((o) => (o.type === "segment" || o.type === "polygon") && (o.refs?.length ?? 0) >= 2 && o.refs!.every((r) => free.has(r)));
  for (let grew = true; grew; ) {
    grew = false;
    for (const s of sides) {
      if (s.refs!.some((r) => group.has(r)) && s.refs!.some((r) => !group.has(r))) {
        s.refs!.forEach((r) => group.add(r));
        grew = true;
      }
    }
  }
  return [...group];
}

/** The tip of a force: where its head is, and whether it is drawn by components (so the tip itself can move). */
export function vectorTip(o: ConstructionObject, values: Map<string, Value>): { x: number; y: number } | null {
  const v = values.get(o.id);
  return o.type === "vector" && v?.kind === "ln" ? v.b : null;
}

/** What pressing at (x, y) on the paper takes hold of, or null for empty paper. */
export function grabAt(objects: ConstructionObject[], layout: Layout, x: number, y: number, width: number, height: number): Grab | null {
  const { values, px, scale } = layout;
  const byId = new Map(objects.map((o) => [o.id, o]));
  const shown = objects.filter((o) => !o.style?.hidden && values.has(o.id));
  let best: { o: ConstructionObject; d: number; rank: number } | null = null;
  // Lower rank wins; within a rank, the nearer.
  const consider = (o: ConstructionObject, d: number, limit: number, rank: number) => {
    if (d < limit && (!best || rank < best.rank || (rank === best.rank && d < best.d))) best = { o, d, rank };
  };

  for (const o of shown) {
    const v = values.get(o.id)!;
    if (o.type === "vector") {
      const [tx, ty] = px((v as { b: { x: number; y: number } }).b);
      consider(o, Math.hypot(tx - x, ty - y), TIP, 0);
      const part = v.kind === "ln" ? visiblePart(v, px, width, height) : null;
      if (part) consider(o, segDist(x, y, part), STROKE, 3);
    } else if (o.type === "body" || o.type === "ball") {
      const shape = bodyShape(o, values, px, scale);
      if (shape?.kind === "ball" && Math.hypot(x - shape.cx, y - shape.cy) <= shape.r + 3) consider(o, 0, 1, 2);
      if (shape?.kind === "box" && inside(x, y, shape.corners)) consider(o, 0, 1, 2);
    } else if (v.kind === "pt") {
      const [qx, qy] = px(v);
      consider(o, Math.hypot(qx - x, qy - y), POINT, 1);
    } else if (v.kind === "ln") {
      const part = visiblePart(v, px, width, height);
      if (part) consider(o, segDist(x, y, part), STROKE, 4);
      if (o.type === "incline") {
        const base = values.get(o.refs?.[1] ?? "");
        if (base?.kind === "pt" && inside(x, y, [px(v.a), px(base), px(v.b)])) consider(o, 0, 1, 6);
      }
    } else if (v.kind === "ci") {
      const [cx, cy] = px(v.c);
      const r = v.r * scale;
      const d = Math.hypot(x - cx, y - cy);
      consider(o, Math.abs(d - r), STROKE, 5);
      // Inside counts when it is coloured, or small enough to mean the circle itself.
      if (d < r && ((o.style?.fill && o.style.fill !== "none") || r < 60)) consider(o, d, r, 7);
    } else if (v.kind === "poly") {
      if (inside(x, y, v.pts.map(px))) consider(o, 0, 1, 6);
    }
  }

  const hit = (best as { o: ConstructionObject } | null)?.o;
  if (!hit) return null;

  if (hit.type === "vector") {
    const tipped = (best as unknown as { rank: number }).rank === 0;
    const tail = byId.get(hit.refs?.[0] ?? "");
    if (tipped) {
      // A force by components turns at its tip; one between two points moves its end point.
      if (hit.refs?.[1] === undefined) return { kind: "tip", id: hit.id };
      const end = byId.get(hit.refs[1]);
      return end?.type === "point" || end?.type === "glider" ? { kind: "point", id: end.id } : { kind: "fixed", id: hit.id };
    }
    // The shaft: what the force is attached to.
    if (tail && (tail.type === "body" || tail.type === "ball")) return bodyGrab(objects, tail);
  }
  if (hit.type === "body" || hit.type === "ball") return bodyGrab(objects, hit);
  if (hit.type === "point" || hit.type === "glider") return { kind: "point", id: hit.id };
  // A midpoint, a foot, an intersection: where it is follows from the rest.
  if (values.get(hit.id)?.kind === "pt") return { kind: "fixed", id: hit.id };

  const points = freeAncestors(objects, hit.id);
  if (!points.length) return { kind: "fixed", id: hit.id };
  const whole = hit.type === "segment" || hit.type === "polygon" ? figureOf(objects, points) : points;
  return { kind: "move", id: hit.id, points: whole };
}

function bodyGrab(objects: ConstructionObject[], body: ConstructionObject): Grab {
  const anchor = objects.find((o) => o.id === body.refs?.[0]);
  if (anchor?.type === "glider") return { kind: "slide", id: body.id, glider: anchor.id };
  const points = freeAncestors(objects, body.id);
  return points.length ? { kind: "move", id: body.id, points } : { kind: "fixed", id: body.id };
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * A force's components for a tip dragged to `to`: tenths of length, and the
 * direction caught at whole 15° when it comes within 4° of one.
 */
export function snapTip(from: { x: number; y: number }, to: { x: number; y: number }): { x: number; y: number; length: number; degrees: number } {
  const length = Math.max(0.1, Math.round(Math.hypot(to.x - from.x, to.y - from.y) * 10) / 10);
  let deg = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
  const near = Math.round(deg / 15) * 15;
  deg = Math.abs(deg - near) <= 4 ? near : Math.round(deg);
  const a = (deg * Math.PI) / 180;
  return { x: r2(length * Math.cos(a)), y: r2(length * Math.sin(a)), length, degrees: ((deg % 360) + 360) % 360 };
}

/**
 * The objects after a drag from `from` to `to` (world units), applied to the
 * objects as they were when the drag began, so nothing drifts.
 */
export function dragTo(start: ConstructionObject[], grab: Grab, from: { x: number; y: number }, to: { x: number; y: number }, values: Map<string, Value>): ConstructionObject[] {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  switch (grab.kind) {
    case "move": {
      const moving = new Set(grab.points);
      return start.map((o) => (moving.has(o.id) ? { ...o, x: r2((o.x ?? 0) + dx), y: r2((o.y ?? 0) + dy) } : o));
    }
    case "slide": {
      const glider = start.find((o) => o.id === grab.glider);
      const path = values.get(glider?.refs?.[0] ?? "");
      const at = values.get(grab.glider);
      if (!glider || !path || at?.kind !== "pt") return start;
      // The point under the body follows the cursor's movement, not the cursor itself.
      const value = r2(paramOn(path, { x: at.x + dx, y: at.y + dy }));
      return start.map((o) => (o.id === grab.glider ? { ...o, value } : o));
    }
    case "tip": {
      const v = values.get(grab.id);
      if (v?.kind !== "ln") return start;
      const tip = snapTip(v.a, { x: v.b.x + dx, y: v.b.y + dy });
      return start.map((o) => (o.id === grab.id ? { ...o, x: tip.x, y: tip.y } : o));
    }
    case "point": {
      const o = start.find((x) => x.id === grab.id);
      const at = values.get(grab.id);
      if (!o || at?.kind !== "pt") return start;
      if (o.type === "glider") {
        const path = values.get(o.refs?.[0] ?? "");
        if (!path) return start;
        const value = r2(paramOn(path, { x: at.x + dx, y: at.y + dy }));
        return start.map((x) => (x.id === o.id ? { ...x, value } : x));
      }
      return start.map((x) => (x.id === o.id ? { ...x, x: r2(at.x + dx), y: r2(at.y + dy) } : x));
    }
    default:
      return start;
  }
}

/** A box on the paper in pixels, corners in any order. */
export type Box = [number, number, number, number];

/** Whether the segment (x0, y0)–(x1, y1) touches the box: an end inside it, or crossing it (Liang–Barsky). */
export function segmentTouchesBox([x0, y0, x1, y1]: [number, number, number, number], [l, t, r, b]: Box): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  let lo = 0;
  let hi = 1;
  for (const [p, q] of [[-dx, x0 - l], [dx, r - x0], [-dy, y0 - t], [dy, b - y0]] as [number, number][]) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const k = q / p;
      if (p < 0) lo = Math.max(lo, k);
      else hi = Math.min(hi, k);
      if (lo > hi) return false;
    }
  }
  return true;
}

/**
 * What a selection box takes, as files are chosen on a desktop: everything
 * shown that is inside the box or touches it. A circle counts by its outline
 * (or anywhere inside when it is coloured), a polygon by a side or by
 * holding the box inside it.
 */
export function objectsInBox(objects: ConstructionObject[], layout: Layout, corners: Box, width: number, height: number): string[] {
  const { values, px, scale } = layout;
  const box: Box = [Math.min(corners[0], corners[2]), Math.min(corners[1], corners[3]), Math.max(corners[0], corners[2]), Math.max(corners[1], corners[3])];
  const [l, t, r, b] = box;
  const pointIn = ([x, y]: [number, number]) => x >= l && x <= r && y >= t && y <= b;
  const polyTouches = (pts: [number, number][]) =>
    pts.some((p, i) => segmentTouchesBox([...p, ...pts[(i + 1) % pts.length]] as [number, number, number, number], box)) || inside((l + r) / 2, (t + b) / 2, pts);
  const circleTouches = (cx: number, cy: number, rad: number, filled: boolean) => {
    const near = Math.hypot(cx - Math.max(l, Math.min(cx, r)), cy - Math.max(t, Math.min(cy, b)));
    const far = Math.max(Math.hypot(cx - l, cy - t), Math.hypot(cx - r, cy - t), Math.hypot(cx - l, cy - b), Math.hypot(cx - r, cy - b));
    return near <= rad && (filled || far >= rad);
  };

  const out: string[] = [];
  for (const o of objects) {
    const v = values.get(o.id);
    if (!v || o.style?.hidden) continue;
    let yes = false;
    if (o.type === "body" || o.type === "ball") {
      const shape = bodyShape(o, values, px, scale);
      yes = shape?.kind === "ball" ? circleTouches(shape.cx, shape.cy, shape.r, true) : shape?.kind === "box" ? polyTouches(shape.corners) : false;
    } else if (v.kind === "pt") {
      yes = pointIn(px(v));
    } else if (v.kind === "ln") {
      const part = visiblePart(v, px, width, height);
      yes = !!part && segmentTouchesBox(part, box);
    } else if (v.kind === "ci") {
      const [cx, cy] = px(v.c);
      yes = circleTouches(cx, cy, v.r * scale, !!o.style?.fill && o.style.fill !== "none");
    } else if (v.kind === "poly") {
      yes = polyTouches(v.pts.map(px));
    }
    if (yes) out.push(o.id);
  }
  // Marks (ticks, angle arcs) go with what they mark: in when all they stand on is in.
  const taken = new Set(out);
  for (const o of objects) {
    if (!taken.has(o.id) && !o.style?.hidden && ["ticks", "angle_mark", "right_mark"].includes(o.type) && o.refs?.length && o.refs.every((x) => taken.has(x))) out.push(o.id);
  }
  return out;
}

/** The free points that move when all these objects are dragged together. */
export function pointsOf(objects: ConstructionObject[], ids: string[]): string[] {
  return [...new Set(ids.flatMap((id) => freeAncestors(objects, id)))];
}
