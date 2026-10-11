import { DEFAULT_SHAPE_DIMS, DEFAULT_VERTICES, repairShape, shapeHeight, shapePoints } from "./shape";
import type { ConstructionFigure, ConstructionObject, PlaneShape, ShapeFigure } from "./types";

/**
 * A plane figure (triangle, square, regular polygon, circle…) as construction
 * objects: named corners as free points and its sides as segments, so the
 * teacher can go on building on it — a bisector to the opposite side, the
 * circumcircle, a foot. Sizes are the figure's own, so a 3-4-5 triangle
 * measures 3, 4, 5.
 */

const NAME = /^[A-Z][0-9']*$/;

/** Names not yet taken: the figure's own (A, B, C…) when free, else the next free capitals. */
function freeNames(want: string[], used: Set<string>): string[] {
  const out: string[] = [];
  const taken = new Set(used);
  const next = () => {
    for (let n = 0; ; n++)
      for (let c = 65; c <= 90; c++) {
        const id = String.fromCharCode(c) + (n ? String(n) : "");
        if (!taken.has(id)) return id;
      }
  };
  for (const w of want) {
    const id = NAME.test(w) && !taken.has(w) ? w : next();
    taken.add(id);
    out.push(id);
  }
  return out;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

/**
 * The objects for a plane figure centred at (cx, cy), avoiding the ids
 * already in use. Side labels written on the figure come along.
 */
export function shapeObjects(fig: ShapeFigure, cx: number, cy: number, existing: ConstructionObject[] = []): ConstructionObject[] {
  const used = new Set(existing.map((o) => o.id));

  if (fig.shape === "circle") {
    const [o] = freeNames([fig.vertices?.[0] || "O"], used);
    const r = fig.dims?.r ?? DEFAULT_SHAPE_DIMS.circle.r ?? 3;
    return [
      { id: o, type: "point", x: r2(cx), y: r2(cy) },
      { id: `c_${o}`, type: "circle_r", refs: [o], value: r, ...(fig.sides?.[0] ? { label: fig.sides[0] } : {}) },
    ];
  }

  // Sides that cannot close a triangle are fixed the least way, keeping a.
  const pts = shapePoints(fig.shape === "triangle" ? repairShape(fig, { side: "a" }) : fig) ?? [];
  if (pts.length < 3) return [];
  const mx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
  const my = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  const names = freeNames(fig.vertices?.length ? fig.vertices : DEFAULT_VERTICES[fig.shape].slice(0, pts.length).concat(Array(Math.max(0, pts.length - DEFAULT_VERTICES[fig.shape].length)).fill("")), used);

  const objects: ConstructionObject[] = pts.map(([x, y], i) => ({ id: names[i], type: "point", x: r2(x - mx + cx), y: r2(y - my + cy) }));
  pts.forEach((_, i) => {
    const a = names[i];
    const b = names[(i + 1) % pts.length];
    const label = fig.sides?.[i];
    objects.push({ id: `${a}${b}`.slice(0, 12), type: "segment", refs: [a, b], ...(label ? { label } : {}) });
  });

  // A right triangle shows its right angle.
  if (fig.shape === "right_triangle") {
    const k = pts.findIndex((p, i) => {
      const a = pts[(i + pts.length - 1) % pts.length];
      const c = pts[(i + 1) % pts.length];
      const dot = (a[0] - p[0]) * (c[0] - p[0]) + (a[1] - p[1]) * (c[1] - p[1]);
      return Math.abs(dot) < 1e-6;
    });
    if (k >= 0) objects.push({ id: `rm_${names[k]}`, type: "right_mark", refs: [names[(k + pts.length - 1) % pts.length], names[k], names[(k + 1) % pts.length]] });
  }

  // A drawn height: a dashed segment from the top corner to its foot H on AB
  // (the base extended to H when it falls outside), with its right angle;
  // when the height is a side (a right angle at A or B), that side is it.
  const h = shapeHeight(fig, pts);
  if (h) {
    const extra = fig.sides?.[pts.length];
    const [b0, b1] = h.base;
    if (h.side !== null && h.corner !== null) {
      const side = objects.find((o) => o.type === "segment" && o.refs?.[0] === names[h.side!]);
      if (side && !side.label && extra) side.label = extra;
      objects.push({ id: `rm_${names[h.corner]}`, type: "right_mark", refs: [names[h.corner === b0 ? b1 : b0], names[h.corner], names[h.top]] });
    } else if (h.corner === null) {
      const [foot] = freeNames(["H"], new Set([...used, ...objects.map((o) => o.id)]));
      const base = objects.find((o) => o.type === "segment" && o.refs?.[0] === names[b0] && o.refs?.[1] === names[b1])!;
      objects.push(
        { id: foot, type: "foot", refs: [names[h.top], base.id] },
        { id: `h_${foot}`, type: "segment", refs: [names[h.top], foot], style: { dashed: true }, ...(extra ? { label: extra } : {}) },
        { id: `rm_${foot}`, type: "right_mark", refs: [names[h.top], foot, names[h.near ?? (h.t < 0.5 ? b1 : b0)]] },
      );
    }
  }

  return objects;
}

/** A whole plane figure moved over to the construction canvas, where more can be built on it. */
export function shapeToConstruction(fig: ShapeFigure): ConstructionFigure {
  return { v: 1, kind: "construction", objects: shapeObjects(fig, 0, 0), ...(fig.alt ? { alt: fig.alt } : {}) };
}

/** The shapes the construction canvas can place, with the sizes a teacher sets for each. */
export const PLACEABLE: { shape: PlaneShape; dims: ("a" | "b" | "c" | "n")[] }[] = [
  { shape: "triangle", dims: ["a", "b", "c"] },
  { shape: "right_triangle", dims: ["a", "b"] },
  { shape: "square", dims: ["a"] },
  { shape: "rectangle", dims: ["a", "b"] },
  { shape: "polygon", dims: ["n", "a"] },
];
