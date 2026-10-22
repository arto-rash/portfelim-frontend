import type { MachineFigure, Rendered } from "./types";
import { CURVES, FONT, GRID, INK, MUTED, esc, formatNumber, label, niceStep, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { artDefs } from "./art";
import { UNITS, unitsFor } from "./units";

/**
 * Simple machines as physics books draw them, always balanced: a lever on
 * its pivot with its forces (or hanging loads) and arms, pulleys (fixed,
 * movable, a block and tackle), an inclined plane, a wheel and axle — each
 * with its load mg (or mass m) and pull F, ideal or with an efficiency —
 * and, beside them, a spring stretched by a load or its F–x graph (Hooke's
 * law). What the student finds (`unknown`) is written "?" and worked out
 * from the rest by machineFacts, the same rules the backend checks answers
 * with (App\Support\Machines).
 */

export const MACHINE_LIMITS = { length: [0.01, 100], force: [0.01, 100000], forces: 4, ropes: [2, 6], k: [0.1, 100000], efficiency: [1, 100] } as const;

const clamp = (n: unknown, lo: number, hi: number, fallback: number) => (typeof n === "number" && Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback);
const num = (n: number) => formatNumber(Math.round(n * 100) / 100);

export type LeverForce = { at: number; size: number; up: boolean; box: boolean; arm: number };
export type MachineFacts =
  | { machine: "lever"; length: number; pivot: number; forces: LeverForce[]; value: number | null }
  | { machine: "pulley"; setup: "fixed" | "movable" | "tackle"; ropes: number; load: number; effort: number; efficiency: number; value: number | null }
  | { machine: "incline"; length: number; height: number; load: number; effort: number; efficiency: number; value: number | null }
  | { machine: "wheel"; radius: number; axle: number; load: number; effort: number; efficiency: number; value: number | null }
  | { machine: "spring"; k: number; force: number; x: number; value: number | null };

/** What a lever force turns it by, about its pivot: + one way (a downward force right of the pivot), − the other. */
const moment = (f: { at: number; size: number; up?: boolean }, pivot: number) => f.size * (f.at - pivot) * (f.up ? -1 : 1);

/**
 * The machine's numbers, with the unknown worked out so it balances, and
 * that unknown's value (null when there is none, or it cannot balance).
 * With an efficiency below 100 % the pull is the ideal one divided by it.
 */
export function machineFacts(fig: MachineFigure): MachineFacts {
  const unknown = fig.unknown ?? "";
  const efficiency = clamp(fig.efficiency, MACHINE_LIMITS.efficiency[0], MACHINE_LIMITS.efficiency[1], 100);
  const pick = (all: Record<string, number>) => all[unknown] ?? null;
  if (fig.machine === "pulley") {
    const setup = fig.setup === "movable" || fig.setup === "tackle" ? fig.setup : "fixed";
    const ropes = setup === "fixed" ? 1 : setup === "movable" ? 2 : Math.round(clamp(fig.ropes, MACHINE_LIMITS.ropes[0], MACHINE_LIMITS.ropes[1], 4));
    const load = clamp(fig.load, MACHINE_LIMITS.force[0], MACHINE_LIMITS.force[1], 200);
    const effort = load / ropes / (efficiency / 100);
    return { machine: "pulley", setup, ropes, load, effort, efficiency, value: pick({ effort, load, eta: efficiency }) };
  }
  if (fig.machine === "incline") {
    // The pull along the slope is to the load as its height to its length (F = mg·h / l), over the efficiency.
    const length = clamp(fig.length, MACHINE_LIMITS.length[0], MACHINE_LIMITS.length[1], 2);
    const height = clamp(fig.height, 0.01, length * 0.95, Math.min(0.5, length * 0.5));
    const load = clamp(fig.load, MACHINE_LIMITS.force[0], MACHINE_LIMITS.force[1], 100);
    const effort = (load * height) / length / (efficiency / 100);
    return { machine: "incline", length, height, load, effort, efficiency, value: pick({ effort, load, h: height, l: length, eta: efficiency }) };
  }
  if (fig.machine === "wheel") {
    // A wheel and axle is a lever turning about its axis: F·R = mg·r.
    const radius = clamp(fig.radius, MACHINE_LIMITS.length[0], MACHINE_LIMITS.length[1], 0.5);
    const axle = clamp(fig.axle, MACHINE_LIMITS.length[0], radius * 0.9, Math.min(0.1, radius * 0.5));
    const load = clamp(fig.load, MACHINE_LIMITS.force[0], MACHINE_LIMITS.force[1], 500);
    const effort = (load * axle) / radius / (efficiency / 100);
    return { machine: "wheel", radius, axle, load, effort, efficiency, value: pick({ effort, load, R: radius, r: axle, eta: efficiency }) };
  }
  if (fig.machine === "spring") {
    const k = clamp(fig.k, MACHINE_LIMITS.k[0], MACHINE_LIMITS.k[1], 200);
    const force = clamp(fig.force, MACHINE_LIMITS.force[0], MACHINE_LIMITS.force[1], 10);
    const x = force / k;
    return { machine: "spring", k, force, x, value: pick({ k, x, force }) };
  }

  const length = clamp(fig.length, MACHINE_LIMITS.length[0], MACHINE_LIMITS.length[1], 1);
  const pivot = clamp(fig.pivot, 0, length, length / 2);
  const raw = (Array.isArray(fig.forces) ? fig.forces : []).slice(0, MACHINE_LIMITS.forces).map((f) => ({
    at: clamp(f?.at, 0, length, 0),
    size: clamp(f?.size, MACHINE_LIMITS.force[0], MACHINE_LIMITS.force[1], 10),
    up: !!f?.up && !f?.box,
    box: !!f?.box,
  }));
  const forces = (raw.length ? raw : [{ at: 0, size: 30, up: false, box: false }, { at: length, size: 30, up: false, box: false }]).sort((a, b) => a.at - b.at);
  let value: number | null = null;
  const m = /^([Fl])([1-4])$/.exec(unknown);
  const i = m ? Number(m[2]) - 1 : -1;
  if (i >= 0 && i < forces.length) {
    const others = forces.reduce((sum, f, j) => (j === i ? sum : sum + moment(f, pivot)), 0);
    const f = forces[i];
    const sign = f.up ? -1 : 1;
    if (m![1] === "F") {
      // The force that balances the others at its own place.
      const size = -others / ((f.at - pivot) * sign);
      if (Number.isFinite(size) && size > 0) [f.size, value] = [size, size];
    } else {
      // Where it balances them, on its own side of the pivot.
      const at = pivot - others / (f.size * sign);
      if (Number.isFinite(at) && at >= -1e-9 && at <= length + 1e-9 && Math.sign(at - pivot) === Math.sign(f.at - pivot || at - pivot)) {
        f.at = at;
        value = Math.abs(at - pivot);
      }
    }
  }
  return { machine: "lever", length, pivot, forces: forces.map((f) => ({ ...f, arm: Math.abs(f.at - pivot) })), value };
}

type Unit = "N" | "load" | "length" | "k" | "pct";

/** Units as each language's books spell them (lib/figures/units.ts). */
export const MACHINE_UNITS = UNITS;
export const machineUnits = (fig: Pick<MachineFigure, "lang">) => unitsFor(fig.lang);

/**
 * How the drawing names and writes its quantities: the teacher's names (or
 * the book's), masses or weights, metres or centimetres, "?" for the
 * unknown, values only when shown.
 */
function sayer(fig: MachineFigure, values: boolean, cmByDefault = false) {
  const names = fig.labels ?? {};
  const unknown = fig.unknown ?? "";
  const g = fig.g === 9.8 ? 9.8 : 10;
  const cm = fig.cm ?? cmByDefault;
  const U = machineUnits(fig);
  const write = (unit: Unit, v: number) =>
    unit === "length" ? (cm ? `${num(v * 100)} ${U.cm}` : `${num(v)} ${U.m}`)
      : unit === "load" && fig.mass ? `${num(v / g)} ${U.kg}`
        : unit === "k" ? `${num(v)} ${U.k}`
          : unit === "pct" ? `${num(v)}%`
            : `${num(v)} ${U.N}`;
  const name = (key: string, book: string) => names[key]?.trim() || book;
  return {
    cm,
    U,
    /** The quantity as the drawing writes it: "F₂ = ?", "l₁ = 40 cm", or only its name. */
    say: (key: string, book: string, unit: Unit, v: number) => (unknown === key ? `${name(key, book)} = ?` : values ? `${name(key, book)} = ${write(unit, v)}` : name(key, book)),
    /** A quantity's name alone ("mg" beside a weight's arrow when the box is named by its mass). */
    name,
    /** A symbol set alone is italic, as books set it; a value or "?" is not. */
    italic: (key: string) => !values && unknown !== key,
    /** The load's name: its mass m, or its weight mg. */
    loadName: fig.mass ? "m" : "mg",
    shown: (key: string) => fig.show?.dims !== false || unknown === key,
    unknown,
  };
}

/** A coil spring between two heights, its turns spread evenly. */
function coil(x: number, y1: number, y2: number, turns = 9, w = 13): string {
  const lead = 8, len = y2 - y1 - 2 * lead, step = len / (turns * 2);
  let d = `M${r2(x)} ${r2(y1)}V${r2(y1 + lead)}`;
  for (let i = 0; i < turns * 2; i++) d += `L${r2(x + (i % 2 ? -w : w))} ${r2(y1 + lead + step * (i + 0.5))}`;
  d += `L${r2(x)} ${r2(y2 - lead)}V${r2(y2)}`;
  return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`;
}

/** A ceiling: a line with hatching above it. */
function ceiling(x1: number, x2: number, y: number): string {
  let d = `M${r2(x1)} ${r2(y)}H${r2(x2)}`;
  for (let x = x1 + 4; x <= x2; x += 10) d += `M${r2(x)} ${r2(y)}l-8 -8`;
  return `<path d="${d}" stroke="${INK}" stroke-width="1.6"/>`;
}

/** A load box hanging from a rope. */
const box = (cx: number, top: number, w = 52, h = 40) => `<rect x="${r2(cx - w / 2)}" y="${r2(top)}" width="${w}" height="${h}" rx="3" fill="url(#art-metalv)" stroke="#374151" stroke-width="1.4"/><path d="M${r2(cx - w / 2 + 3)} ${r2(top + 3)}H${r2(cx + w / 2 - 3)}" stroke="#ffffff" stroke-opacity="0.7" stroke-width="1.4"/>`;

/** The efficiency, written in a corner when it is not ideal or is asked. */
function efficiencyNote(parts: string[], S: ReturnType<typeof sayer>, efficiency: number, x: number, y: number) {
  if (efficiency < 100 - 1e-9 || S.unknown === "eta") parts.push(label(x, y, S.say("eta", "η", "pct", efficiency), { size: 13, fill: INK, italic: S.italic("eta") }));
}

function renderLever(f: Extract<MachineFacts, { machine: "lever" }>, fig: MachineFigure, S: ReturnType<typeof sayer>) {
  const W = 440, x0 = 44, x1 = 396, by = 130;
  const X = (m: number) => x0 + (m / f.length) * (x1 - x0);
  const parts: string[] = [];
  const maxSize = Math.max(...f.forces.map((g) => g.size));

  // Arms above the beam, from the pivot to each force, the nearer ones closer; each side stacked on its own.
  const level: Record<string, number> = { left: 0, right: 0 };
  const order = f.forces.map((g, i) => ({ g, i })).filter(({ g, i }) => g.arm > 1e-9 && S.shown(`l${i + 1}`)).sort((a, b) => a.g.arm - b.g.arm);
  let top = by - 10;
  for (const { g, i } of order) {
    const side = g.at < f.pivot ? "left" : "right";
    const y = by - 30 - 22 * level[side]++;
    top = Math.min(top, y - 16);
    const [a, b] = [X(f.pivot), X(g.at)];
    parts.push(`<path d="M${r2(a)} ${r2(y - 5)}V${r2(y + 5)}M${r2(b)} ${r2(y - 5)}V${r2(y + 5)}M${r2(a)} ${r2(y)}H${r2(b)}" stroke="${MUTED}" stroke-width="1.2"/>`);
    parts.push(`<path d="M${r2(b)} ${r2(y + 5)}V${r2(by - 6)}" stroke="${MUTED}" stroke-width="1" stroke-dasharray="3 3"/>`);
    parts.push(label((a + b) / 2, y - 5, S.say(`l${i + 1}`, `l_${i + 1}`, "length", g.arm), { anchor: "middle", size: 12, fill: INK, italic: S.italic(`l${i + 1}`) }));
  }

  // The beam and its pivot on the ground.
  parts.push(`<rect x="${x0}" y="${by - 6}" width="${x1 - x0}" height="12" rx="2" fill="url(#art-wood)" stroke="#8a6331" stroke-width="1.4"/>`);
  const px = X(f.pivot);
  parts.push(`<path d="M${r2(px)} ${by + 6}L${r2(px - 16)} ${by + 36}H${r2(px + 16)}Z" fill="url(#art-metalv)" stroke="#374151" stroke-width="1.4"/>`);
  let ground = `M${r2(px - 30)} ${by + 36}H${r2(px + 30)}`;
  for (let x = px - 26; x <= px + 30; x += 9) ground += `M${r2(x)} ${by + 36}l-7 8`;
  parts.push(`<path d="${ground}" stroke="${INK}" stroke-width="1.4"/>`);
  parts.push(`<circle cx="${r2(px)}" cy="${by}" r="3" fill="${INK}"/>`);
  parts.push(label(px + 20, by + 30, "O", { size: 12, fill: MUTED, italic: true }));

  // The forces: down from the beam's underside, up from its top, length by size; a load hangs as a box.
  let bottom = by + 50;
  f.forces.forEach((g, i) => {
    const key = `F${i + 1}`;
    const x = X(g.at);
    // Named on the pivot's side, so a force at the beam's end stays on the page.
    const inward = g.at <= f.pivot;
    const style = { anchor: (inward ? "start" : "end") as "end" | "start", size: 13, fill: CURVES[1], italic: S.italic(key) };
    const dx = inward ? 7 : -7;
    if (g.box) {
      const h = 26 + 18 * (g.size / maxSize), w = 30 + 10 * (g.size / maxSize);
      parts.push(`<path d="M${r2(x)} ${by + 6}V${by + 30}" stroke="${INK}" stroke-width="1.5"/>`, box(x, by + 30, w, h));
      parts.push(label(x + (inward ? w / 2 + 6 : -w / 2 - 6), by + 30 + h / 2 + 5, S.say(key, fig.mass ? `m_${i + 1}` : `F_${i + 1}`, "load", g.size), { ...style, fill: INK }));
      bottom = Math.max(bottom, by + 30 + h + 12);
      return;
    }
    const len = 30 + 46 * (g.size / maxSize);
    const name = S.say(key, `F_${i + 1}`, "N", g.size);
    if (g.up) {
      parts.push(arrow(x, by - 6, x, by - 6 - len, CURVES[1], 2.6));
      parts.push(label(x + dx, by - len + 4, name, style));
      top = Math.min(top, by - len - 14);
    } else {
      parts.push(arrow(x, by + 6, x, by + 6 + len, CURVES[1], 2.6));
      parts.push(label(x + dx, by + len, name, style));
      bottom = Math.max(bottom, by + len + 20);
    }
  });
  const shift = Math.min(0, top - 14);
  return { body: `<g transform="translate(0 ${r2(-shift)})">${parts.join("")}</g>`, W, H: Math.round(bottom - shift + 6) };
}

function renderPulley(f: Extract<MachineFacts, { machine: "pulley" }>, fig: MachineFigure, S: ReturnType<typeof sayer>) {
  const W = 420, cx = 200, r = 24;
  const parts: string[] = [];
  const rope = (d: string) => parts.push(`<path d="${d}" fill="none" stroke="${INK}" stroke-width="1.6"/>`);
  const wheel = (x: number, y: number) => parts.push(`<circle cx="${r2(x)}" cy="${r2(y)}" r="${r}" fill="url(#art-chrome)" stroke="#374151" stroke-width="1.6"/><circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(r * 0.72)}" fill="url(#art-face)" stroke="#6b7280" stroke-width="1"/><circle cx="${r2(x)}" cy="${r2(y)}" r="3.5" fill="${INK}"/>`);
  const force = (x: number, y1: number, y2: number) => {
    parts.push(arrow(x, y1, x, y2, CURVES[1], 2.6));
    parts.push(label(x + 10, (y1 + y2) / 2 + 5, S.say("effort", "F", "N", f.effort), { size: 13, fill: CURVES[1], italic: S.italic("effort") }));
  };
  const weight = (x: number, top: number, left = false) => {
    parts.push(box(x, top));
    parts.push(label(x + (left ? -34 : 34), top + 25, S.say("load", S.loadName, "load", f.load), { anchor: left ? "end" : "start", size: 13, fill: INK, italic: S.italic("load") }));
  };
  efficiencyNote(parts, S, f.efficiency, 300, 60);

  if (f.setup === "fixed") {
    parts.push(ceiling(cx - 60, cx + 60, 30));
    rope(`M${cx} 30V${90}`);
    rope(`M${cx - r} 200V90A${r} ${r} 0 0 1 ${cx + r} 90V170`);
    wheel(cx, 90);
    weight(cx - r, 200, true);
    force(cx + r, 170, 236);
    return { body: parts.join(""), W, H: 260 };
  }
  if (f.setup === "movable") {
    // The rope from the ceiling, under the movable wheel, up to the hand.
    parts.push(ceiling(cx - r - 50, cx - r + 30, 30));
    rope(`M${cx - r} 30V170A${r} ${r} 0 0 0 ${cx + r} 170V96`);
    force(cx + r, 96, 40);
    rope(`M${cx} 170V214`);
    wheel(cx, 170);
    weight(cx, 214);
    return { body: parts.join(""), W, H: 270 };
  }
  // Block and tackle, drawn as books do: a block on the ceiling, a block under it with the load, the ropes holding it between them.
  const n = f.ropes;
  const w = 26 + 18 * n, topY = 56, botY = 176;
  parts.push(ceiling(cx - w / 2 - 20, cx + w / 2 + 20, 24));
  rope(`M${cx} 24V${topY}`);
  for (let i = 0; i < n; i++) {
    const x = cx - w / 2 + 13 + (i * (w - 26)) / Math.max(1, n - 1);
    rope(`M${r2(x)} ${topY + 30}V${botY}`);
  }
  parts.push(`<rect x="${r2(cx - w / 2)}" y="${topY}" width="${r2(w)}" height="30" rx="8" fill="url(#art-case)" stroke="#475569" stroke-width="1.6"/>`);
  parts.push(`<rect x="${r2(cx - w / 2 + 6)}" y="${botY}" width="${r2(w - 12)}" height="26" rx="8" fill="url(#art-case)" stroke="#475569" stroke-width="1.6"/>`);
  // The free end, from the upper block out and down to the hand.
  const fx = cx + w / 2 + 22;
  rope(`M${r2(cx + w / 2)} ${topY + 15}H${r2(fx)}V150`);
  force(fx, 150, 214);
  rope(`M${cx} ${botY + 26}V${botY + 46}`);
  weight(cx, botY + 46, true);
  return { body: parts.join(""), W, H: botY + 46 + 56 };
}

function renderIncline(f: Extract<MachineFacts, { machine: "incline" }>, fig: MachineFigure, S: ReturnType<typeof sayer>) {
  const W = 440, left = 50, ground = 250;
  // The slope to its own angle, as wide as fits and no taller than the page allows.
  const a = Math.asin(f.height / f.length);
  let base = 300, rise = base * Math.tan(a);
  if (rise > 170) [rise, base] = [170, 170 / Math.tan(a)];
  const A = [left, ground], C = [left + base, ground], B = [left + base, ground - rise];
  const parts: string[] = [];
  parts.push(`<path d="M${r2(A[0])} ${r2(A[1])}L${r2(C[0])} ${r2(C[1])}L${r2(B[0])} ${r2(B[1])}Z" fill="url(#art-wood)" stroke="#8a6331" stroke-width="1.6" stroke-linejoin="round"/>`);
  let hatch = `M${r2(left - 16)} ${ground}H${r2(C[0] + 24)}`;
  for (let x = left - 12; x <= C[0] + 24; x += 10) hatch += `M${r2(x)} ${ground}l-7 8`;
  parts.push(`<path d="${hatch}" stroke="${INK}" stroke-width="1.3"/>`);
  // Along the slope (up it) and out of it, in page coordinates.
  const ux = Math.cos(a), uy = -Math.sin(a), nx = -Math.sin(a), ny = -Math.cos(a);
  // The load: a box on the slope, the pull along it and its weight down.
  const t = 0.42 * Math.hypot(base, rise);
  const foot = [A[0] + ux * t, A[1] + uy * t];
  const bw = 44, bh = 30, cx = foot[0] + nx * (bh / 2), cy = foot[1] + ny * (bh / 2);
  parts.push(`<rect x="${r2(cx - bw / 2)}" y="${r2(cy - bh / 2)}" width="${bw}" height="${bh}" rx="3" fill="url(#art-metalv)" stroke="#374151" stroke-width="1.4" transform="rotate(${r2((-a * 180) / Math.PI)} ${r2(cx)} ${r2(cy)})"/>`);
  const fx = cx + ux * (bw / 2), fy = cy + uy * (bw / 2);
  parts.push(arrow(fx, fy, fx + ux * 70, fy + uy * 70, CURVES[1], 2.6));
  // F named above its arrow's tip, clear of the slope.
  const ftx = fx + ux * 70 + nx * 16, fty = fy + uy * 70 + ny * 16;
  parts.push(label(ftx, fty + 4, S.say("effort", "F", "N", f.effort), { size: 13, fill: CURVES[1], italic: S.italic("effort") }));
  parts.push(arrow(cx, cy, cx, cy + 52, INK, 2.2));
  // The weight beside its arrow's tip when that is clear of the ground, else under the ground's hatching.
  // Given as a mass, the box is named by it (m = 10 kg) and the arrow is mg.
  const pLow = cy + 52 > ground - 8;
  const weight = fig.mass ? S.name("weight", "mg") : S.say("load", S.loadName, "load", f.load);
  parts.push(label(pLow ? cx : cx + 8, pLow ? Math.max(ground + 26, cy + 68) : cy + 48, weight, { anchor: pLow ? "middle" : "start", size: 13, fill: INK, italic: fig.mass || S.italic("load") }));
  let boxTop = cy - bh;
  if (fig.mass) {
    const mx0 = cx - ux * (bw / 2) + nx * (bh / 2 + 10), my0 = cy - uy * (bw / 2) + ny * (bh / 2 + 10);
    parts.push(label(mx0, my0, S.say("load", "m", "load", f.load), { anchor: "end", size: 13, fill: INK, italic: S.italic("load") }));
    boxTop = Math.min(boxTop, my0 - 14);
  }
  // l measured along the slope, out past the box; h beside the upright side.
  const off = bh + 24, mx = (A[0] + B[0]) / 2 + nx * off, my = (A[1] + B[1]) / 2 + ny * off;
  let top = Math.min(B[1], fty - 14, boxTop);
  if (S.shown("l")) {
    parts.push(`<path d="M${r2(A[0] + nx * (off - 8))} ${r2(A[1] + ny * (off - 8))}L${r2(A[0] + nx * off)} ${r2(A[1] + ny * off)}L${r2(B[0] + nx * off)} ${r2(B[1] + ny * off)}L${r2(B[0] + nx * (off - 8))} ${r2(B[1] + ny * (off - 8))}" fill="none" stroke="${MUTED}" stroke-width="1.2"/>`);
    parts.push(label(mx + nx * 16, my + ny * 16 + 4, S.say("l", "l", "length", f.length), { anchor: "middle", size: 13, fill: INK, italic: S.italic("l") }));
    top = Math.min(top, B[1] + ny * off, my + ny * 16 - 14);
  }
  if (S.shown("h")) {
    const hx = C[0] + 16;
    parts.push(`<path d="M${r2(hx - 4)} ${r2(B[1])}H${r2(hx + 4)}M${r2(hx - 4)} ${ground}H${r2(hx + 4)}M${r2(hx)} ${r2(B[1])}V${ground}" stroke="${MUTED}" stroke-width="1.2"/>`);
    parts.push(label(hx + 8, (B[1] + ground) / 2 + 5, S.say("h", "h", "length", f.height), { size: 13, fill: INK, italic: S.italic("h") }));
  }
  top -= 10;
  efficiencyNote(parts, S, f.efficiency, left - 30, top + 14);
  return { body: `<g transform="translate(0 ${r2(-top)})">${parts.join("")}</g>`, W, H: Math.round(Math.max(ground + 34, cy + 76) - top) };
}

function renderWheel(f: Extract<MachineFacts, { machine: "wheel" }>, fig: MachineFigure, S: ReturnType<typeof sayer>) {
  const W = 420, cx = 180, cy = 116, R = 70, r = Math.max(14, (R * f.axle) / f.radius);
  const parts: string[] = [];
  parts.push(ceiling(cx - 60, cx + 60, 22));
  parts.push(`<path d="M${cx - 16} 22L${cx} ${cy}L${cx + 16} 22" fill="none" stroke="${INK}" stroke-width="2"/>`);
  // The wheel with its spokes, the axle on it, both turning together.
  let spokes = "";
  for (const deg of [45, 135, 225, 315]) spokes += `M${r2(cx + r * Math.cos((deg * Math.PI) / 180))} ${r2(cy + r * Math.sin((deg * Math.PI) / 180))}L${r2(cx + R * Math.cos((deg * Math.PI) / 180))} ${r2(cy + R * Math.sin((deg * Math.PI) / 180))}`;
  parts.push(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="url(#art-chrome)" stroke="#374151" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="${r2(R - 6)}" fill="url(#art-face)" stroke="#9ca3af"/><path d="${spokes}" stroke="${MUTED}" stroke-width="1.4"/>`);
  parts.push(`<circle cx="${cx}" cy="${cy}" r="${r2(r)}" fill="url(#art-metalv)" stroke="#374151" stroke-width="1.8"/><circle cx="${cx}" cy="${cy}" r="3.5" fill="${INK}"/>`);
  // The load's rope off the axle's left side, the pull's off the wheel's right.
  const boxTop = cy + R + 34;
  parts.push(`<path d="M${r2(cx - r)} ${cy}V${boxTop}" stroke="${INK}" stroke-width="1.6"/>`, box(cx - r, boxTop));
  parts.push(label(cx - r - 34, boxTop + 25, S.say("load", S.loadName, "load", f.load), { anchor: "end", size: 13, fill: INK, italic: S.italic("load") }));
  parts.push(`<path d="M${cx + R} ${cy}V${cy + R}" stroke="${INK}" stroke-width="1.6"/>`);
  parts.push(arrow(cx + R, cy + R, cx + R, cy + R + 64, CURVES[1], 2.6));
  parts.push(label(cx + R + 10, cy + R + 40, S.say("effort", "F", "N", f.effort), { size: 13, fill: CURVES[1], italic: S.italic("effort") }));
  // R up and to the right, r up and to the left.
  if (S.shown("R")) {
    const a = (-60 * Math.PI) / 180;
    parts.push(`<path d="M${cx} ${cy}L${r2(cx + R * Math.cos(a))} ${r2(cy + R * Math.sin(a))}" stroke="${CURVES[0]}" stroke-width="1.6"/>`);
    parts.push(label(cx + (R + 10) * Math.cos(a), cy + (R + 10) * Math.sin(a) - 2, S.say("R", "R", "length", f.radius), { size: 13, fill: CURVES[0], italic: S.italic("R") }));
  }
  if (S.shown("r")) {
    const a = (-150 * Math.PI) / 180;
    parts.push(`<path d="M${cx} ${cy}L${r2(cx + r * Math.cos(a))} ${r2(cy + r * Math.sin(a))}" stroke="${CURVES[1]}" stroke-width="1.6"/>`);
    parts.push(label(cx + (R + 12) * Math.cos(a), cy + (R + 12) * Math.sin(a), S.say("r", "r", "length", f.axle), { anchor: "end", size: 13, fill: CURVES[1], italic: S.italic("r") }));
    parts.push(`<path d="M${r2(cx + r * Math.cos(a))} ${r2(cy + r * Math.sin(a))}L${r2(cx + (R + 6) * Math.cos(a))} ${r2(cy + (R + 6) * Math.sin(a))}" stroke="${CURVES[1]}" stroke-width="1" stroke-dasharray="3 3"/>`);
  }
  efficiencyNote(parts, S, f.efficiency, 300, 50);
  return { body: parts.join(""), W, H: boxTop + 56 };
}

function renderSpring(f: Extract<MachineFacts, { machine: "spring" }>, fig: MachineFigure, S: ReturnType<typeof sayer>) {
  const kName = S.say("k", "k", "k", f.k);
  const fName = S.say("force", "F", "N", f.force);
  const xName = S.say("x", "x", "length", f.x);
  const parts: string[] = [];

  if (fig.view === "graph") {
    // F against x through the origin: the student reads k as the slope.
    const W = 440, padL = 56, padR = 40, padT = 34, padB = 44, plotW = W - padL - padR, plotH = 230;
    const xs = S.cm ? f.x * 100 : f.x;
    const xMax = xs * 1.6, fMax = f.force * 1.6;
    const sx = niceStep(xMax, 6), sf = niceStep(fMax, 5);
    const xEnd = Math.ceil(xMax / sx) * sx, fEnd = Math.ceil(fMax / sf) * sf;
    const X = (v: number) => padL + (v / xEnd) * plotW, Y = (v: number) => padT + plotH - (v / fEnd) * plotH;
    for (let v = sx; v <= xEnd + 1e-9; v += sx) parts.push(`<path d="M${r2(X(v))} ${r2(Y(0))}V${r2(Y(fEnd))}" stroke="${GRID}"/>`, label(X(v), Y(0) + 16, formatNumber(r2(v)), { anchor: "middle", size: 11, fill: MUTED }));
    for (let v = sf; v <= fEnd + 1e-9; v += sf) parts.push(`<path d="M${r2(X(0))} ${r2(Y(v))}H${r2(X(xEnd))}" stroke="${GRID}"/>`, label(X(0) - 7, Y(v) + 4, formatNumber(r2(v)), { anchor: "end", size: 11, fill: MUTED }));
    parts.push(label(X(0) - 7, Y(0) + 16, "0", { anchor: "end", size: 11, fill: MUTED }));
    parts.push(`<path d="M${X(0)} ${r2(Y(0))}H${r2(X(xEnd) + 14)}M${X(0)} ${r2(Y(0))}V${r2(Y(fEnd) - 14)}" stroke="${INK}" stroke-width="1.6"/>`);
    parts.push(`<path d="M${r2(X(xEnd) + 20)} ${r2(Y(0))}l-8 -4v8z" fill="${INK}"/><path d="M${X(0)} ${r2(Y(fEnd) - 20)}l-4 8h8z" fill="${INK}"/>`);
    parts.push(label(X(xEnd) + 20, Y(0) - 8, `${S.name("x", "x")}, ${S.cm ? S.U.cm : S.U.m}`, { anchor: "end", size: 12, fill: INK, italic: true }));
    parts.push(label(X(0) + 8, Y(fEnd) - 10, `${S.name("force", "F")}, ${S.U.N}`, { size: 12, fill: INK, italic: true }));
    const k = f.force / xs, xTop = Math.min(xEnd, fEnd / k);
    parts.push(`<path d="M${r2(X(0))} ${r2(Y(0))}L${r2(X(xTop))} ${r2(Y(k * xTop))}" stroke="${CURVES[0]}" stroke-width="2.6"/>`);
    parts.push(`<path d="M${r2(X(xs))} ${r2(Y(0))}V${r2(Y(f.force))}H${r2(X(0))}" fill="none" stroke="${MUTED}" stroke-dasharray="3 3"/><circle cx="${r2(X(xs))}" cy="${r2(Y(f.force))}" r="3.6" fill="${CURVES[0]}"/>`);
    return { body: parts.join(""), W, H: padT + plotH + padB };
  }

  // Hanging: the spring as it is, and the same spring stretched by the load, x between their ends.
  const W = 440, a = 130, b = 290, l0 = 110, stretch = 64, top = 30;
  parts.push(ceiling(70, 370, top));
  parts.push(coil(a, top, top + l0));
  parts.push(`<circle cx="${a}" cy="${top + l0 + 4}" r="4" fill="none" stroke="${INK}" stroke-width="1.6"/>`);
  parts.push(coil(b, top, top + l0 + stretch, 9, 11));
  parts.push(`<path d="M${b} ${top + l0 + stretch}V${top + l0 + stretch + 10}" stroke="${INK}" stroke-width="1.6"/>`);
  parts.push(box(b, top + l0 + stretch + 10));
  parts.push(arrow(b, top + l0 + stretch + 50, b, top + l0 + stretch + 96, CURVES[1], 2.6));
  parts.push(label(b + 10, top + l0 + stretch + 88, fName, { size: 13, fill: CURVES[1], italic: S.italic("force") }));
  parts.push(label(b + 22, top + 60, kName, { size: 13, fill: INK, italic: S.italic("k") }));
  // x: from the free spring's end to the stretched one's, measured at the right.
  if (S.shown("x")) {
    const y1 = top + l0, y2 = top + l0 + stretch;
    parts.push(`<path d="M${a + 18} ${y1}H${b + 60}" stroke="${MUTED}" stroke-width="1" stroke-dasharray="4 4"/><path d="M${b - 18} ${y2}H${b + 60}" stroke="${MUTED}" stroke-width="1" stroke-dasharray="4 4"/>`);
    parts.push(`<path d="M${b + 52} ${y1}H${b + 60}M${b + 52} ${y2}H${b + 60}M${b + 56} ${y1}V${y2}" stroke="${INK}" stroke-width="1.3"/>`);
    parts.push(label(b + 64, (y1 + y2) / 2 + 5, xName, { size: 13, fill: INK, italic: S.italic("x") }));
  }
  return { body: parts.join(""), W, H: top + l0 + stretch + 110 };
}

export function renderMachine(fig: MachineFigure): Rendered {
  const f = machineFacts(fig);
  const S = sayer(fig, !!fig.show?.values, f.machine === "spring" && f.x < 1);
  const { body, W, H } =
    f.machine === "lever" ? renderLever(f, fig, S)
      : f.machine === "pulley" ? renderPulley(f, fig, S)
        : f.machine === "incline" ? renderIncline(f, fig, S)
          : f.machine === "wheel" ? renderWheel(f, fig, S)
            : renderSpring(f, fig, S);
  const alt = fig.alt ?? ({ lever: "A lever on its pivot with the forces on it", pulley: "Pulleys lifting a load", incline: "A load pulled up an inclined plane", wheel: "A wheel and axle lifting a load", spring: "A spring stretched by a load" } as const)[f.machine];
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${artDefs("metal", "metalv", "wood", "chrome", "face", "case")}${body}</g>`, alt), width: W, height: H };
}
