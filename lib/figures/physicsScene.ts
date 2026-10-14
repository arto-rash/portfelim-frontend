import type { ConstructionFigure, ConstructionObject } from "./types";
import type { LookColor } from "./look";
import type { FillName } from "./svg";

/**
 * A school physics drawing described by what it shows — a body on a slope
 * with the forces on it, rays through a lens — built into a construction.
 * The same builder as the backend's App\Support\PhysicsScene (kept in step
 * by a shared fixture test), so a scene the AI described and one a teacher
 * set up in the physics editor are drawn alike. The scene's settings ride
 * along on the figure, so the physics editor can open it again.
 */

export type ForceDirection = "down" | "up" | "left" | "right" | "normal" | "along_up" | "along_down";
/** A force by a named direction, or — once dragged in the editor — by its angle (degrees from the right, counter-clockwise), which then wins. */
export type Force = { label: string; direction: ForceDirection; size?: number; angle?: number; color?: LookColor };
export type SceneName = "incline" | "floor" | "hanging" | "lens" | "mirror";

export type PhysicsParams = {
  scene: SceneName;
  angle?: number;
  angle_label?: string;
  body_label?: string;
  /** The body's tint (a figure fill); its usual pale blue when unset. */
  body_fill?: FillName;
  /** Where the body stands along its slope or floor: 0 at the start, 1 at the end. */
  position?: number;
  forces?: Force[];
  lens?: "converging" | "diverging";
  focal?: number;
  distance?: number;
  height?: number;
  rays?: boolean;
  show_image?: boolean;
};

export const SCENES: SceneName[] = ["incline", "floor", "hanging", "lens", "mirror"];
export const DIRECTIONS: ForceDirection[] = ["down", "up", "left", "right", "normal", "along_up", "along_down"];

/** A sensible start for each scene: the forces a textbook draws there. */
export const SCENE_DEFAULTS: Record<SceneName, PhysicsParams> = {
  incline: { scene: "incline", angle: 30, angle_label: "α", body_label: "m", forces: [{ label: "mg", direction: "down" }, { label: "N", direction: "normal", size: 2.1 }, { label: "F_tr", direction: "along_up", size: 1.2 }] },
  floor: { scene: "floor", body_label: "m", forces: [{ label: "mg", direction: "down" }, { label: "N", direction: "up" }, { label: "F", direction: "right", size: 3 }, { label: "F_tr", direction: "left", size: 1.5 }] },
  hanging: { scene: "hanging", body_label: "m", forces: [{ label: "T", direction: "up" }, { label: "mg", direction: "down" }] },
  lens: { scene: "lens", lens: "converging", focal: 2, distance: 5, height: 1.5, rays: true, show_image: false },
  mirror: { scene: "mirror", distance: 3, height: 1.5, rays: true, show_image: false },
};

const round3 = (n: number) => Math.round(n * 1000) / 1000;
const num = (v: unknown, fallback: number, min: number, max: number) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.max(min, Math.min(max, v)) : fallback);
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

function point(id: string, x: number, y: number, hidden = false, label?: string): ConstructionObject {
  return { id, type: "point", x: round3(x), y: round3(y), ...(label !== undefined ? { label } : {}), ...(hidden ? { style: { hidden: true } } : {}) };
}

function forces(list: Force[] | undefined, angleDeg: number): ConstructionObject[] {
  const a = (angleDeg * Math.PI) / 180;
  const dir: Record<ForceDirection, [number, number]> = {
    down: [0, -1], up: [0, 1], left: [-1, 0], right: [1, 0],
    normal: [-Math.sin(a), Math.cos(a)], along_up: [Math.cos(a), Math.sin(a)], along_down: [-Math.cos(a), -Math.sin(a)],
  };
  const out: ConstructionObject[] = [];
  (list ?? []).slice(0, 6).forEach((f, i) => {
    const custom = typeof f.angle === "number" && Number.isFinite(f.angle) ? (f.angle * Math.PI) / 180 : null;
    const d: [number, number] | undefined = custom !== null ? [Math.cos(custom), Math.sin(custom)] : dir[f.direction];
    if (!d) return;
    const len = num(f.size, 2.4, 0.6, 5);
    const label = text(f.label);
    out.push({ id: `f${i + 1}`, type: "vector", refs: ["body"], x: round3(d[0] * len), y: round3(d[1] * len), ...(label ? { label } : {}), ...(f.color ? { style: { color: f.color } } : {}) });
  });
  return out;
}

function body(p: PhysicsParams, incline: boolean): ConstructionObject[] {
  const angle = num(p.angle, 30, 5, 70);
  const o: ConstructionObject[] = [point("A", 0, 0, !incline), point("B", 8, 0, !incline)];
  if (incline) {
    const label = text(p.angle_label);
    o.push({ id: "slope", type: "incline", refs: ["A", "B"], value: angle, ...(label ? { label } : {}) });
  } else {
    o.push({ id: "floor", type: "segment", refs: ["A", "B"], style: { hidden: true } }, { id: "gr", type: "ground", refs: ["floor"] });
  }
  const surface = incline ? "slope" : "floor";
  const bodyLabel = text(p.body_label ?? "m");
  o.push(
    { id: "P", type: "glider", refs: [surface], value: round3(typeof p.position === "number" && Number.isFinite(p.position) ? Math.max(0.1, Math.min(0.9, p.position)) : 0.5), style: { hidden: true } },
    { id: "body", type: "body", refs: ["P", surface], value: 1.6, ...(bodyLabel ? { label: bodyLabel } : {}), ...(p.body_fill ? { style: { fill: p.body_fill } } : {}) },
  );
  return [...o, ...forces(p.forces, incline ? angle : 0)];
}

function hanging(p: PhysicsParams): ConstructionObject[] {
  const bodyLabel = text(p.body_label ?? "m");
  return [
    point("C", 2, 5, true),
    point("D", -2, 5, true),
    { id: "ceil", type: "segment", refs: ["C", "D"], style: { hidden: true } },
    { id: "gr", type: "ground", refs: ["ceil"] },
    point("T", 0, 5, true),
    point("P", 0, 1.6, true),
    { id: "thread", type: "segment", refs: ["T", "P"] },
    point("Q", 0, 1.6 - 0.56, true),
    { id: "body", type: "body", refs: ["Q"], value: 1.6, ...(bodyLabel ? { label: bodyLabel } : {}), ...(p.body_fill ? { style: { fill: p.body_fill } } : {}) },
    ...forces(p.forces, 0),
  ];
}

function lens(p: PhysicsParams): ConstructionObject[] {
  const f = num(p.focal, 2, 0.5, 20) * (p.lens === "diverging" ? -1 : 1);
  const d = num(p.distance, Math.abs(f) * 2.5, 0.2, 60);
  const h = num(p.height, Math.abs(f) * 0.7, 0.1, 30);
  const o: ConstructionObject[] = [
    point("O", 0, 0, false, ""),
    point("X", -d - Math.abs(f), 0, true),
    { id: "axis", type: "line", refs: ["X", "O"] },
    { id: "lens", type: "lens", refs: ["O", "axis"], value: round3(f) },
    { id: "F1", type: "focus", refs: ["lens"], value: 0, label: "F" },
    { id: "F2", type: "focus", refs: ["lens"], value: 1, label: "F" },
    point("A", -d, 0),
    point("B", -d, h),
    { id: "AB", type: "vector", refs: ["A", "B"] },
  ];
  const image = Math.abs(d - f) > 1e-6 ? 1 / (1 / f - 1 / d) : null;
  const show = p.show_image === true && image !== null && Math.abs(image) < 60;
  const real = image !== null && image > 0;
  if (p.rays !== false) {
    o.push(point("K", 0, h, true), { id: "r1", type: "segment", refs: ["B", "K"], style: { arrow: true } });
    if (f > 0) {
      o.push({ id: "r2", type: "ray", refs: ["K", "F1"], style: { arrow: true } });
    } else {
      o.push(point("K2", Math.abs(f), 2 * h, true), { id: "r2", type: "ray", refs: ["K", "K2"], style: { arrow: true } }, { id: "r2b", type: "segment", refs: ["F2", "K"], style: { dashed: true } });
    }
    o.push({ id: "r3", type: "ray", refs: ["B", "O"], style: { arrow: true } });
  }
  if (show && image !== null) {
    o.push(point("A'", round3(image), 0), point("B'", round3(image), round3((-h * image) / d)), { id: "img", type: "vector", refs: ["A'", "B'"], ...(real ? {} : { style: { dashed: true } }) });
  }
  return o;
}

function mirror(p: PhysicsParams): ConstructionObject[] {
  const d = num(p.distance, 3, 0.5, 30);
  const h = num(p.height, 1.5, 0.3, 20);
  const o: ConstructionObject[] = [
    point("M1", 0, h * 2 + 0.5, true),
    point("M2", 0, -0.8, true),
    { id: "mirror", type: "mirror", refs: ["M2", "M1"] },
    point("A", -d, 0),
    point("B", -d, h),
    { id: "AB", type: "vector", refs: ["A", "B"] },
  ];
  if (p.rays !== false) {
    ([[0.4, "K1"], [1.6, "K2"]] as const).forEach(([k, id], i) => {
      o.push(
        point(id, 0, round3(h * k), true),
        { id: `in${i}`, type: "segment", refs: ["B", id], style: { arrow: true } },
        point(`E${i}`, round3(-d), round3(h * k + (h * k - h)), true),
        { id: `out${i}`, type: "ray", refs: [id, `E${i}`], style: { arrow: true } },
      );
    });
  }
  if (p.show_image === true) {
    o.push(point("A'", d, 0), point("B'", d, h), { id: "img", type: "vector", refs: ["A'", "B'"], style: { dashed: true } });
    if (p.rays !== false) {
      o.push({ id: "back0", type: "segment", refs: ["K1", "B'"], style: { dashed: true } }, { id: "back1", type: "segment", refs: ["K2", "B'"], style: { dashed: true } });
    }
  }
  return o;
}

/** The scene as a construction, carrying its settings so the physics editor can reopen it. */
export function buildScene(p: PhysicsParams, alt?: string): ConstructionFigure {
  const objects =
    p.scene === "incline" ? body(p, true) : p.scene === "floor" ? body(p, false) : p.scene === "hanging" ? hanging(p) : p.scene === "lens" ? lens(p) : mirror(p);
  return { v: 1, kind: "construction", objects, scene: p, ...(alt ? { alt } : {}) };
}
