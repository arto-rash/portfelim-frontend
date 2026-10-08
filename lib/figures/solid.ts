import type { Rendered, SolidFigure, SolidShape } from "./types";
import { FONT, INK, MUTED, esc, fillOf, prettyLabel, r2, svgDocument, LabelPlacer, near, type Anchor } from "./svg";

/**
 * 3D solids as a textbook draws them: a line drawing seen from above and to
 * the side, visible edges solid and hidden ones dashed, the outline of
 * curved surfaces where they turn away, radius and height lines, and the
 * dimensions written on the edges.
 *
 * Every solid is a convex mesh. A face is visible when it faces the viewer;
 * a sharp edge (box corners, a cylinder's rim) is solid when either of its
 * faces is visible and dashed when neither is; a smooth edge (between the
 * narrow facets of a curved surface) is drawn only where it is the outline —
 * one facet facing the viewer, the other away. One rule draws a cube and a
 * cone alike, at any angle the teacher turns it to.
 */

export const SOLID_SIZE = { width: 480, height: 360 };

type V3 = [number, number, number];

export const DEFAULT_VIEW = { azimuth: 32, elevation: 22 };

/** What each shape is drawn with when the figure doesn't say. */
export const DEFAULT_DIMS: Record<SolidShape, Partial<Record<"a" | "b" | "c" | "r" | "h" | "r2", number>>> = {
  cube: { a: 4 },
  cuboid: { a: 6, b: 3, c: 4 },
  cylinder: { r: 3, h: 6 },
  cone: { r: 3, h: 6 },
  sphere: { r: 3 },
  hemisphere: { r: 3 },
  pyramid4: { a: 5, h: 5 },
  pyramid3: { a: 5, h: 5 },
  prism3: { a: 4, h: 6 },
  frustum: { r: 3, r2: 1.8, h: 4 },
};

const SEGMENTS = 72;

type Mesh = {
  vertices: V3[];
  faces: number[][];
  /** Named points for the extra lines and labels: centres, apex. */
  marks: Record<string, V3>;
};

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mid = (a: V3, b: V3): V3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];

/** A ring of points at height y; `start` keeps rings of different solids aligned. */
function ring(r: number, y: number, n = SEGMENTS): V3[] {
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2;
    return [r * Math.cos(t), y, r * Math.sin(t)];
  });
}

/** A prism or frustum between two rings (or polygons): bottom, top and the sides. */
function between(bottom: V3[], top: V3[]): Mesh {
  const n = bottom.length;
  const vertices = [...bottom, ...top];
  const faces: number[][] = [
    Array.from({ length: n }, (_, i) => i),
    Array.from({ length: n }, (_, i) => n + i),
    ...Array.from({ length: n }, (_, i) => [i, (i + 1) % n, n + ((i + 1) % n), n + i]),
  ];
  const yb = bottom[0][1];
  const yt = top[0][1];

  return { vertices, faces, marks: { bottom: [0, yb, 0], top: [0, yt, 0] } };
}

/** A pyramid or cone: a base ring (or polygon) and an apex. */
function pointed(base: V3[], h: number): Mesh {
  const n = base.length;
  const vertices: V3[] = [...base, [0, h, 0]];
  const faces = [Array.from({ length: n }, (_, i) => i), ...Array.from({ length: n }, (_, i) => [i, (i + 1) % n, n])];

  return { vertices, faces, marks: { bottom: [0, 0, 0], apex: [0, h, 0] } };
}

function sphereMesh(r: number, half: boolean): Mesh {
  // A single vertex at each pole (a ring of copies would draw a blot of
  // zero-length edges there), rings between, quads between rings and
  // triangle fans to the poles.
  const lats = 36;
  const vertices: V3[] = [[0, r, 0]];
  const rows: number[][] = [];
  const last = half ? lats / 2 : lats - 1;
  for (let i = 1; i <= last; i++) {
    const phi = (i / lats) * Math.PI;
    const row: number[] = [];
    for (let j = 0; j < SEGMENTS; j++) {
      const t = (j / SEGMENTS) * Math.PI * 2;
      vertices.push([r * Math.sin(phi) * Math.cos(t), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(t)]);
      row.push(vertices.length - 1);
    }
    rows.push(row);
  }
  const faces: number[][] = [];
  for (let j = 0; j < SEGMENTS; j++) faces.push([0, rows[0][(j + 1) % SEGMENTS], rows[0][j]]);
  for (let i = 0; i < rows.length - 1; i++) {
    for (let j = 0; j < SEGMENTS; j++) {
      const k = (j + 1) % SEGMENTS;
      faces.push([rows[i][j], rows[i][k], rows[i + 1][k], rows[i + 1][j]]);
    }
  }
  if (half) {
    // The dome's rim is the flat base.
    faces.push(rows[rows.length - 1].slice());
  } else {
    vertices.push([0, -r, 0]);
    const s = vertices.length - 1;
    const end = rows[rows.length - 1];
    for (let j = 0; j < SEGMENTS; j++) faces.push([s, end[j], end[(j + 1) % SEGMENTS]]);
  }

  return { vertices, faces, marks: { bottom: [0, half ? 0 : -r, 0], top: [0, r, 0] } };
}

function polygon(n: number, side: number, y: number): V3[] {
  // Circumradius of a regular n-gon with this side, one side facing the viewer.
  const R = side / (2 * Math.sin(Math.PI / n));
  return Array.from({ length: n }, (_, i) => {
    const t = (i / n) * Math.PI * 2 + Math.PI / n + Math.PI / 2;
    return [R * Math.cos(t), y, R * Math.sin(t)];
  });
}

function boxMesh(a: number, b: number, c: number): Mesh {
  const x = a / 2;
  const z = b / 2;
  const bottom: V3[] = [[-x, 0, -z], [x, 0, -z], [x, 0, z], [-x, 0, z]];
  const top: V3[] = bottom.map(([px, , pz]) => [px, c, pz]);
  return between(bottom, top);
}

function buildMesh(shape: SolidShape, d: Required<SolidFigure>["dims"]): Mesh {
  const a = d.a ?? 4;
  switch (shape) {
    case "cube":
      return boxMesh(a, a, a);
    case "cuboid":
      return boxMesh(a, d.b ?? a, d.c ?? a);
    case "cylinder":
      return between(ring(d.r ?? 3, 0), ring(d.r ?? 3, d.h ?? 6));
    case "frustum":
      return between(ring(d.r ?? 3, 0), ring(d.r2 ?? (d.r ?? 3) * 0.6, d.h ?? 4));
    case "cone":
      return pointed(ring(d.r ?? 3, 0), d.h ?? 6);
    case "pyramid4":
      return pointed(polygon(4, a, 0), d.h ?? 5);
    case "pyramid3":
      return pointed(polygon(3, a, 0), d.h ?? 5);
    case "prism3":
      return between(polygon(3, a, 0), polygon(3, a, d.h ?? 6));
    case "sphere":
      return sphereMesh(d.r ?? 3, false);
    case "hemisphere":
      return sphereMesh(d.r ?? 3, true);
  }
}

/** The dimensions to draw: the figure's, else the shape's defaults; extreme ratios tempered so it stays legible. */
export function solidDims(fig: SolidFigure): Required<SolidFigure>["dims"] {
  const dims = { ...DEFAULT_DIMS[fig.shape], ...(fig.dims ?? {}) };
  const values = Object.values(dims).filter((v): v is number => typeof v === "number" && v > 0);
  const max = Math.max(...values);
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(dims)) if (typeof v === "number" && v > 0) out[k] = Math.max(v, max / 6);

  return out;
}

export type SolidCamera = {
  dir: V3;
  right: V3;
  up: V3;
};

export function camera(view = DEFAULT_VIEW): SolidCamera {
  const az = (view.azimuth * Math.PI) / 180;
  const el = (view.elevation * Math.PI) / 180;
  const dir: V3 = [Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)];
  const right: V3 = [Math.cos(az), 0, -Math.sin(az)];

  return { dir, right, up: cross(dir, right) };
}

/** Points of the convex hull of 2D points (monotone chain). */
function hull(points: [number, number][]): [number, number][] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const turn = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const pt of p) {
    while (lower.length >= 2 && turn(lower[lower.length - 2], lower[lower.length - 1], pt) <= 0) lower.pop();
    lower.push(pt);
  }
  const upper: [number, number][] = [];
  for (const pt of p.reverse()) {
    while (upper.length >= 2 && turn(upper[upper.length - 2], upper[upper.length - 1], pt) <= 0) upper.pop();
    upper.push(pt);
  }

  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

export function renderSolid(fig: SolidFigure, width = SOLID_SIZE.width, height = SOLID_SIZE.height): Rendered {
  const dims = solidDims(fig);
  const mesh = buildMesh(fig.shape, dims);
  const cam = camera(fig.view);
  const showHidden = fig.show?.hidden !== false;
  const labels = fig.labels ?? {};

  // Centre the solid on the origin so it turns about its middle.
  const ys = mesh.vertices.map((v) => v[1]);
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const centre: V3 = [0, cy, 0];

  const project = (p: V3): [number, number] => {
    const q = sub(p, centre);
    return [dot(q, cam.right), -dot(q, cam.up)];
  };

  // Face normals (outward) and visibility.
  const normals = mesh.faces.map((f) => {
    const [a, b, c] = f.map((i) => mesh.vertices[i]);
    let n = norm(cross(sub(b, a), sub(c, a)));
    const fc = f.reduce<V3>((s, i) => [s[0] + mesh.vertices[i][0] / f.length, s[1] + mesh.vertices[i][1] / f.length, s[2] + mesh.vertices[i][2] / f.length], [0, 0, 0]);
    if (dot(n, sub(fc, centre)) < 0) n = [-n[0], -n[1], -n[2]];
    return n;
  });
  const visible = normals.map((n) => dot(n, cam.dir) > 1e-9);

  // Each edge with the faces that share it.
  const edges = new Map<string, { a: number; b: number; faces: number[] }>();
  mesh.faces.forEach((f, fi) => {
    f.forEach((v, k) => {
      const w = f[(k + 1) % f.length];
      const key = v < w ? `${v}-${w}` : `${w}-${v}`;
      const e = edges.get(key) ?? { a: v, b: w, faces: [] };
      e.faces.push(fi);
      edges.set(key, e);
    });
  });

  // Fit: scale the projected solid into the frame, with room for labels.
  const projected = mesh.vertices.map(project);
  const xs = projected.map((p) => p[0]);
  const yy = projected.map((p) => p[1]);
  const margin = 46;
  const scale = Math.min((width - margin * 2) / (Math.max(...xs) - Math.min(...xs) || 1), (height - margin * 2) / (Math.max(...yy) - Math.min(...yy) || 1));
  const ox = width / 2 - ((Math.max(...xs) + Math.min(...xs)) / 2) * scale;
  const oy = height / 2 - ((Math.max(...yy) + Math.min(...yy)) / 2) * scale;
  const toPx = (p: V3): [number, number] => {
    const [x, y] = project(p);
    return [ox + x * scale, oy + y * scale];
  };
  const shapeCentre = toPx(centre);

  const solid: string[] = [];
  const dashed: string[] = [];
  const seg = (p: V3, q: V3) => {
    const [x1, y1] = toPx(p);
    const [x2, y2] = toPx(q);
    return `M${r2(x1)} ${r2(y1)}L${r2(x2)} ${r2(y2)}`;
  };

  const SHARP = Math.cos((25 * Math.PI) / 180);
  for (const e of edges.values()) {
    const [f1, f2] = e.faces;
    const sharp = f2 === undefined || dot(normals[f1], normals[f2]) < SHARP;
    const seen = visible[f1] || (f2 !== undefined && visible[f2]);
    if (sharp) {
      if (seen) solid.push(seg(mesh.vertices[e.a], mesh.vertices[e.b]));
      else if (showHidden) dashed.push(seg(mesh.vertices[e.a], mesh.vertices[e.b]));
    } else if (f2 !== undefined && visible[f1] !== visible[f2]) {
      solid.push(seg(mesh.vertices[e.a], mesh.vertices[e.b]));
    }
  }

  // A sphere's equator: front half solid, back half dashed.
  if (fig.shape === "sphere") {
    const r = dims.r ?? 3;
    const eq = ring(r, cy);
    eq.forEach((p, i) => {
      const q = eq[(i + 1) % eq.length];
      const front = dot(sub(mid(p, q), centre), cam.dir) >= 0;
      if (front) solid.push(seg(p, q));
      else if (showHidden) dashed.push(seg(p, q));
    });
  }

  // Light fill behind the lines: the solid reads as a solid, and prints.
  const outline = hull(mesh.vertices.map(toPx));
  const fill = `<path d="M${outline.map(([x, y]) => `${r2(x)} ${r2(y)}`).join("L")}Z" fill="${fillOf(fig.fill, "#eef2ff")}" stroke="none"/>`;

  // Extra lines and the labels that go with them.
  const extras: string[] = [];
  /** Centres and the apex: small filled dots, as textbooks mark them. */
  const dots: string[] = [];
  const texts: string[] = [];
  // Every label goes through the placer: none overlaps another or leaves the frame.
  const placer = new LabelPlacer({ x0: 2, y0: 2, x1: width - 2, y1: height - 2 });
  const placeLabel = (x: number, y: number, text: string, o: { anchor?: Anchor; size?: number; fill?: string; italic?: boolean } = {}) =>
    placer.place(x, y, text, { spots: near(o.anchor ?? "start"), size: o.size, fill: o.fill, italic: o.italic });
  const place = (at: V3, text: string | undefined, push = 14) => {
    if (!text) return;
    const [x, y] = toPx(at);
    const dx = x - shapeCentre[0];
    const dy = y - shapeCentre[1];
    const l = Math.hypot(dx, dy) || 1;
    const lx = x + (dx / l) * push;
    const ly = y + (dy / l) * push + 4;
    texts.push(placeLabel(lx, ly, prettyLabel(text), { anchor: Math.abs(dx) < 6 ? "middle" : dx > 0 ? "start" : "end", size: 14, italic: /^[a-z]$/i.test(text) }));
  };
  /** Just above a point: where a radius's name goes, over its line. */
  const above = (at: V3, text: string | undefined) => {
    if (!text) return;
    const [x, y] = toPx(at);
    texts.push(placeLabel(x, y - 7, prettyLabel(text), { anchor: "middle", size: 14, italic: /^[a-z]$/i.test(text) }));
  };
  const line = (p: V3, q: V3, hidden: boolean) => (hidden ? dashed : extras).push(seg(p, q));
  const dotAt = (p: V3) => {
    const [x, y] = toPx(p);
    dots.push(`<circle cx="${r2(x)}" cy="${r2(y)}" r="2.6" fill="${INK}"/>`);
  };

  const round = ["cylinder", "cone", "frustum", "sphere", "hemisphere"].includes(fig.shape);
  const wantRadius = fig.show?.radius ?? (labels.r !== undefined || labels.r2 !== undefined);
  const wantHeight = fig.show?.height ?? labels.h !== undefined;

  if (round) {
    const r = dims.r ?? 3;
    // The radius points to whichever side of the circle faces right on screen.
    const rightward = (y: number, rad: number): V3 => {
      const t = Math.atan2(-cam.right[2], cam.right[0]) * -1;
      return [rad * Math.cos(t), y, rad * Math.sin(t)];
    };
    const topY = Math.max(...ys);
    const baseY = Math.min(...ys);
    if (wantRadius) {
      if (fig.shape === "sphere") {
        const c: V3 = [0, cy, 0];
        const edge = rightward(cy, r);
        line(c, edge, false);
        dotAt(c);
        above(mid(c, edge), labels.r);
      } else {
        // On the base the viewer sees: the top when looking down (unless a cone, whose top is a point).
        const useTop = fig.shape === "cylinder" && cam.dir[1] > 0;
        const y = useTop ? topY : baseY;
        const c: V3 = [0, y, 0];
        const edge = rightward(y, r);
        const baseSeen = useTop || cam.dir[1] < 0;
        line(c, edge, !baseSeen);
        dotAt(c);
        above(mid(c, edge), labels.r);
        if (fig.shape === "frustum" && dims.r2) {
          const ct: V3 = [0, topY, 0];
          const et = rightward(topY, dims.r2);
          line(ct, et, cam.dir[1] < 0);
          dotAt(ct);
          above(mid(ct, et), labels.r2);
        }
      }
    }
    if (wantHeight && fig.shape !== "sphere") {
      const top: V3 = [0, topY, 0];
      const bottom: V3 = [0, baseY, 0];
      line(top, bottom, true);
      const [hx, hy] = toPx(mid(top, bottom));
      if (labels.h) texts.push(placeLabel(hx + 8, hy + 4, prettyLabel(labels.h), { size: 14, italic: /^[a-z]$/i.test(labels.h) }));
    }
    if (fig.shape === "cone" && labels.l) {
      const apex = mesh.marks.apex!;
      place(mid(apex, rightward(baseY, r)), labels.l, 16);
    }
  } else {
    // Polyhedra: label the three edges meeting at the front-bottom corner the viewer sees best.
    const bottomVerts = mesh.vertices.map((v, i) => [v, i] as const).filter(([v]) => Math.abs(v[1] - Math.min(...ys)) < 1e-9);
    const front = bottomVerts.reduce((best, cur) => (dot(cur[0], cam.dir) > dot(best[0], cam.dir) ? cur : best));
    const neighbours = [...edges.values()]
      .filter((e) => e.a === front[1] || e.b === front[1])
      .map((e) => mesh.vertices[e.a === front[1] ? e.b : e.a]);
    const along = (axis: 0 | 2) => neighbours.find((n) => Math.abs(n[1] - front[0][1]) < 1e-9 && Math.abs(n[axis] - front[0][axis]) > 1e-9 && Math.abs(n[axis === 0 ? 2 : 0] - front[0][axis === 0 ? 2 : 0]) < 1e-9);
    const upEdge = neighbours.find((n) => n[1] > front[0][1] + 1e-9);

    if (fig.shape === "cube" || fig.shape === "cuboid") {
      const ex = along(0);
      const ez = along(2);
      if (ex) place(mid(front[0], ex), labels.a, 14);
      if (ez) place(mid(front[0], ez), labels.b ?? (fig.shape === "cube" ? undefined : undefined), 14);
      if (upEdge) place(mid(front[0], upEdge), labels.c, 14);
      if (fig.show?.diagonal ?? labels.d !== undefined) {
        const far: V3 = [-front[0][0], Math.max(...ys), -front[0][2]];
        line(front[0], far, true);
        place(mid(front[0], far), labels.d, 10);
      }
    } else {
      // Pyramids and the prism: the base edge in front, and the height.
      const baseNeighbour = neighbours.find((n) => Math.abs(n[1] - front[0][1]) < 1e-9);
      if (baseNeighbour) place(mid(front[0], baseNeighbour), labels.a, 14);
      if (wantHeight) {
        const topY = Math.max(...ys);
        const top: V3 = fig.shape === "prism3" ? [0, topY, 0] : mesh.marks.apex!;
        const bottom: V3 = [0, Math.min(...ys), 0];
        line(top, bottom, true);
        if (fig.shape !== "prism3") dotAt(bottom);
        const [hx, hy] = toPx(mid(top, bottom));
        if (labels.h) texts.push(placeLabel(hx + 8, hy + 4, prettyLabel(labels.h), { size: 14, italic: /^[a-z]$/i.test(labels.h) }));
      } else if (fig.shape === "prism3" && upEdge && labels.h) {
        place(mid(front[0], upEdge), labels.h, 14);
      }
    }
  }

  const body =
    fill +
    (dashed.length ? `<path d="${dashed.join("")}" fill="none" stroke="${MUTED}" stroke-width="1.3" stroke-dasharray="5 4" stroke-linecap="round"/>` : "") +
    `<path d="${solid.join("")}" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>` +
    (extras.length ? `<path d="${extras.join("")}" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>` : "") +
    dots.join("") +
    texts.join("");

  return { svg: svgDocument(width, height, `<g font-family="${FONT}">${body}</g>`, fig.alt ? esc(fig.alt) && fig.alt : undefined), width, height };
}
