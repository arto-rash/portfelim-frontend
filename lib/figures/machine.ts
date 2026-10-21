import type { MachineFigure, Rendered } from "./types";
import { CURVES, FONT, GRID, INK, MUTED, esc, formatNumber, label, niceStep, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";

/**
 * Simple machines as physics books draw them, always balanced and ideal: a
 * lever on its pivot with its forces and arms, pulleys (fixed, movable, a
 * block and tackle) with the load and the pull, an inclined plane with a
 * load pulled up it — and, beside them, a spring stretched by a load or its
 * F–x graph (Hooke's law). What the student finds (`unknown`) is written "?" and
 * worked out from the rest by machineFacts, the same rules the backend
 * checks answers with (App\Support\Machines).
 */

export const MACHINE_LIMITS = { length: [0.1, 100], force: [0.01, 100000], forces: 4, ropes: [2, 6], k: [0.1, 100000] } as const;

const clamp = (n: unknown, lo: number, hi: number, fallback: number) => (typeof n === "number" && Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback);
const num = (n: number) => formatNumber(Math.round(n * 100) / 100);

export type LeverForce = { at: number; size: number; up: boolean; arm: number };
export type MachineFacts =
  | { machine: "lever"; length: number; pivot: number; forces: LeverForce[]; value: number | null }
  | { machine: "pulley"; setup: "fixed" | "movable" | "tackle"; ropes: number; load: number; effort: number; value: number | null }
  | { machine: "incline"; length: number; height: number; load: number; effort: number; value: number | null }
  | { machine: "spring"; k: number; force: number; x: number; value: number | null };

/** What a lever force turns it by, about its pivot: + one way (a downward force right of the pivot), − the other. */
const moment = (f: { at: number; size: number; up?: boolean }, pivot: number) => f.size * (f.at - pivot) * (f.up ? -1 : 1);

/**
 * The machine's numbers, with the unknown worked out so it balances, and
 * that unknown's value (null when there is none, or it cannot balance).
 */
export function machineFacts(fig: MachineFigure): MachineFacts {
  const unknown = fig.unknown ?? "";
  if (fig.machine === "pulley") {
    const setup = fig.setup === "movable" || fig.setup === "tackle" ? fig.setup : "fixed";
    const ropes = setup === "fixed" ? 1 : setup === "movable" ? 2 : Math.round(clamp(fig.ropes, MACHINE_LIMITS.ropes[0], MACHINE_LIMITS.ropes[1], 4));
    const load = clamp(fig.load, MACHINE_LIMITS.force[0], MACHINE_LIMITS.force[1], 200);
    const effort = load / ropes;
    return { machine: "pulley", setup, ropes, load, effort, value: unknown === "effort" ? effort : unknown === "load" ? load : null };
  }
  if (fig.machine === "incline") {
    // An ideal slope: the pull along it is to the load as its height to its length (F = P·h / l).
    const length = clamp(fig.length, MACHINE_LIMITS.length[0], MACHINE_LIMITS.length[1], 2);
    const height = clamp(fig.height, 0.01, length * 0.95, Math.min(0.5, length * 0.5));
    const load = clamp(fig.load, MACHINE_LIMITS.force[0], MACHINE_LIMITS.force[1], 100);
    const effort = (load * height) / length;
    const value = ({ effort, load, h: height, l: length } as Record<string, number>)[unknown] ?? null;
    return { machine: "incline", length, height, load, effort, value };
  }
  if (fig.machine === "spring") {
    const k = clamp(fig.k, MACHINE_LIMITS.k[0], MACHINE_LIMITS.k[1], 200);
    const force = clamp(fig.force, MACHINE_LIMITS.force[0], MACHINE_LIMITS.force[1], 10);
    const x = force / k;
    return { machine: "spring", k, force, x, value: unknown === "k" ? k : unknown === "x" ? x : unknown === "force" ? force : null };
  }

  const length = clamp(fig.length, MACHINE_LIMITS.length[0], MACHINE_LIMITS.length[1], 1);
  const pivot = clamp(fig.pivot, 0, length, length / 2);
  const raw = (Array.isArray(fig.forces) ? fig.forces : []).slice(0, MACHINE_LIMITS.forces).map((f) => ({
    at: clamp(f?.at, 0, length, 0),
    size: clamp(f?.size, MACHINE_LIMITS.force[0], MACHINE_LIMITS.force[1], 10),
    up: !!f?.up,
  }));
  const forces = (raw.length ? raw : [{ at: 0, size: 30, up: false }, { at: length, size: 30, up: false }]).sort((a, b) => a.at - b.at);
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

/** A label for a quantity: its value when values are shown, "?" when it is the unknown, else its name. */
function named(name: string, value: string, isUnknown: boolean, values: boolean): string {
  if (isUnknown) return `${name} = ?`;
  return values ? `${name} = ${value}` : name;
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

/** A load box with its weight named inside or beside it. */
function box(cx: number, top: number, text: string): string {
  return `<rect x="${r2(cx - 26)}" y="${r2(top)}" width="52" height="40" rx="3" fill="#e9ecef" stroke="${INK}" stroke-width="1.6"/>` +
    label(cx + 34, top + 25, text, { size: 13, fill: INK });
}

function renderLever(f: Extract<MachineFacts, { machine: "lever" }>, fig: MachineFigure, values: boolean): { body: string; W: number; H: number } {
  const W = 440, x0 = 44, x1 = 396, by = 130;
  const X = (m: number) => x0 + (m / f.length) * (x1 - x0);
  const parts: string[] = [];
  const maxSize = Math.max(...f.forces.map((g) => g.size));
  const unknown = fig.unknown ?? "";

  // Arms above the beam, from the pivot to each force, the nearer ones closer; each side stacked on its own.
  const level: Record<string, number> = { left: 0, right: 0 };
  const order = f.forces.map((g, i) => ({ g, i })).filter(({ g }) => g.arm > 1e-9).sort((a, b) => a.g.arm - b.g.arm);
  let top = by - 10;
  for (const { g, i } of order) {
    const side = g.at < f.pivot ? "left" : "right";
    const y = by - 30 - 22 * level[side]++;
    top = Math.min(top, y - 16);
    const [a, b] = [X(f.pivot), X(g.at)];
    parts.push(`<path d="M${r2(a)} ${r2(y - 5)}V${r2(y + 5)}M${r2(b)} ${r2(y - 5)}V${r2(y + 5)}M${r2(a)} ${r2(y)}H${r2(b)}" stroke="${MUTED}" stroke-width="1.2"/>`);
    parts.push(`<path d="M${r2(b)} ${r2(y + 5)}V${r2(by - 6)}" stroke="${MUTED}" stroke-width="1" stroke-dasharray="3 3"/>`);
    parts.push(label((a + b) / 2, y - 5, named(`l_${i + 1}`, `${num(g.arm)} m`, unknown === `l${i + 1}`, values), { anchor: "middle", size: 12, fill: INK, italic: !values && unknown !== `l${i + 1}` }));
  }

  // The beam and its pivot on the ground.
  parts.push(`<rect x="${x0}" y="${by - 6}" width="${x1 - x0}" height="12" rx="2" fill="#e9ecef" stroke="${INK}" stroke-width="1.6"/>`);
  const px = X(f.pivot);
  parts.push(`<path d="M${r2(px)} ${by + 6}L${r2(px - 16)} ${by + 36}H${r2(px + 16)}Z" fill="#cbd5e1" stroke="${INK}" stroke-width="1.6"/>`);
  let ground = `M${r2(px - 30)} ${by + 36}H${r2(px + 30)}`;
  for (let x = px - 26; x <= px + 30; x += 9) ground += `M${r2(x)} ${by + 36}l-7 8`;
  parts.push(`<path d="${ground}" stroke="${INK}" stroke-width="1.4"/>`);
  parts.push(`<circle cx="${r2(px)}" cy="${by}" r="3" fill="${INK}"/>`);
  parts.push(label(px + 20, by + 30, "O", { size: 12, fill: MUTED, italic: true }));

  // The forces: down from the beam's underside, up from its top, length by size.
  let bottom = by + 50;
  f.forces.forEach((g, i) => {
    const len = 30 + 46 * (g.size / maxSize);
    const x = X(g.at);
    const name = named(`F_${i + 1}`, `${num(g.size)} N`, unknown === `F${i + 1}`, values);
    // Named on the pivot's side of the arrow, so a force at the beam's end stays on the page.
    const inward = g.at <= f.pivot;
    const style = { anchor: (inward ? "start" : "end") as "end" | "start", size: 13, fill: CURVES[1], italic: !values && unknown !== `F${i + 1}` };
    const dx = inward ? 7 : -7;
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

function renderPulley(f: Extract<MachineFacts, { machine: "pulley" }>, fig: MachineFigure, values: boolean): { body: string; W: number; H: number } {
  const W = 420, cx = 200, r = 24;
  const parts: string[] = [];
  const unknown = fig.unknown ?? "";
  const P = named("P", `${num(f.load)} N`, unknown === "load", values);
  const F = named("F", `${num(f.effort)} N`, unknown === "effort", values);
  const italic = (u: string) => !values && unknown !== u;
  const rope = (d: string) => parts.push(`<path d="${d}" fill="none" stroke="${INK}" stroke-width="1.6"/>`);
  const wheel = (x: number, y: number, rr = r) => parts.push(`<circle cx="${r2(x)}" cy="${r2(y)}" r="${rr}" fill="#ffffff" stroke="${INK}" stroke-width="2"/><circle cx="${r2(x)}" cy="${r2(y)}" r="3.5" fill="${INK}"/>`);
  const force = (x: number, y1: number, y2: number) => {
    parts.push(arrow(x, y1, x, y2, CURVES[1], 2.6));
    parts.push(label(x + 10, (y1 + y2) / 2 + 5, F, { size: 13, fill: CURVES[1], italic: italic("effort") }));
  };
  const weight = (x: number, top: number, left = false) => {
    parts.push(box(x, top, ""));
    parts.push(label(x + (left ? -34 : 34), top + 25, P, { anchor: left ? "end" : "start", size: 13, fill: INK, italic: italic("load") }));
  };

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
  parts.push(`<rect x="${r2(cx - w / 2)}" y="${topY}" width="${r2(w)}" height="30" rx="8" fill="#e9ecef" stroke="${INK}" stroke-width="1.8"/>`);
  parts.push(`<rect x="${r2(cx - w / 2 + 6)}" y="${botY}" width="${r2(w - 12)}" height="26" rx="8" fill="#e9ecef" stroke="${INK}" stroke-width="1.8"/>`);
  // The free end, from the upper block out and down to the hand.
  const fx = cx + w / 2 + 22;
  rope(`M${r2(cx + w / 2)} ${topY + 15}H${r2(fx)}V150`);
  force(fx, 150, 214);
  rope(`M${cx} ${botY + 26}V${botY + 46}`);
  weight(cx, botY + 46);
  return { body: parts.join(""), W, H: botY + 46 + 56 };
}

function renderIncline(f: Extract<MachineFacts, { machine: "incline" }>, fig: MachineFigure, values: boolean): { body: string; W: number; H: number } {
  const unknown = fig.unknown ?? "";
  const it = (u: string) => !values && unknown !== u;
  const W = 440, left = 50, ground = 250;
  // The slope to its own angle, as wide as fits and no taller than the page allows.
  const a = Math.asin(f.height / f.length);
  let base = 300, rise = base * Math.tan(a);
  if (rise > 170) [rise, base] = [170, 170 / Math.tan(a)];
  const A = [left, ground], C = [left + base, ground], B = [left + base, ground - rise];
  const parts: string[] = [];
  parts.push(`<path d="M${r2(A[0])} ${r2(A[1])}L${r2(C[0])} ${r2(C[1])}L${r2(B[0])} ${r2(B[1])}Z" fill="#e9ecef" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`);
  let hatch = `M${r2(left - 16)} ${ground}H${r2(C[0] + 24)}`;
  for (let x = left - 12; x <= C[0] + 24; x += 10) hatch += `M${r2(x)} ${ground}l-7 8`;
  parts.push(`<path d="${hatch}" stroke="${INK}" stroke-width="1.3"/>`);
  // The load: a box on the slope, half way up, the pull along it and its weight down.
  // Along the slope (up it) and out of it, in page coordinates.
  const ux = Math.cos(a), uy = -Math.sin(a), nx = -Math.sin(a), ny = -Math.cos(a);
  const t = 0.42 * Math.hypot(base, rise);
  const foot = [A[0] + ux * t, A[1] + uy * t];
  const bw = 44, bh = 30, cx = foot[0] + nx * (bh / 2), cy = foot[1] + ny * (bh / 2);
  parts.push(`<rect x="${r2(cx - bw / 2)}" y="${r2(cy - bh / 2)}" width="${bw}" height="${bh}" rx="3" fill="#ffffff" stroke="${INK}" stroke-width="1.6" transform="rotate(${r2((-a * 180) / Math.PI)} ${r2(cx)} ${r2(cy)})"/>`);
  const fx = cx + ux * (bw / 2), fy = cy + uy * (bw / 2);
  parts.push(arrow(fx, fy, fx + ux * 70, fy + uy * 70, CURVES[1], 2.6));
  // F named above its arrow's tip, clear of the slope.
  const ftx = fx + ux * 70 + nx * 16, fty = fy + uy * 70 + ny * 16;
  parts.push(label(ftx, fty + 4, named("F", `${num(f.effort)} N`, unknown === "effort", values), { size: 13, fill: CURVES[1], italic: it("effort") }));
  parts.push(arrow(cx, cy, cx, cy + 52, INK, 2.2));
  // P beside its arrow's tip when that is clear of the ground, else under the ground's hatching.
  const pLow = cy + 52 > ground - 8;
  parts.push(label(pLow ? cx : cx + 8, pLow ? Math.max(ground + 26, cy + 68) : cy + 48, named("P", `${num(f.load)} N`, unknown === "load", values), { anchor: pLow ? "middle" : "start", size: 13, fill: INK, italic: it("load") }));
  // l along the slope, outside it; h beside the upright side.
  // l measured along the slope, out past the box.
  const off = bh + 24, mx = (A[0] + B[0]) / 2 + nx * off, my = (A[1] + B[1]) / 2 + ny * off;
  parts.push(`<path d="M${r2(A[0] + nx * (off - 8))} ${r2(A[1] + ny * (off - 8))}L${r2(A[0] + nx * off)} ${r2(A[1] + ny * off)}L${r2(B[0] + nx * off)} ${r2(B[1] + ny * off)}L${r2(B[0] + nx * (off - 8))} ${r2(B[1] + ny * (off - 8))}" fill="none" stroke="${MUTED}" stroke-width="1.2"/>`);
  parts.push(label(mx + nx * 16, my + ny * 16 + 4, named("l", `${num(f.length)} m`, unknown === "l", values), { anchor: "middle", size: 13, fill: INK, italic: it("l") }));
  const hx = C[0] + 16;
  parts.push(`<path d="M${r2(hx - 4)} ${r2(B[1])}H${r2(hx + 4)}M${r2(hx - 4)} ${ground}H${r2(hx + 4)}M${r2(hx)} ${r2(B[1])}V${ground}" stroke="${MUTED}" stroke-width="1.2"/>`);
  parts.push(label(hx + 8, (B[1] + ground) / 2 + 5, named("h", `${num(f.height)} m`, unknown === "h", values), { size: 13, fill: INK, italic: it("h") }));
  // Everything drawn above the slope's top: the l line's far end, its name, F's name.
  const top = Math.min(B[1], B[1] + ny * off, my + ny * 16 - 14, fty - 14) - 10;
  return { body: `<g transform="translate(0 ${r2(-top)})">${parts.join("")}</g>`, W, H: Math.round(Math.max(ground + 34, cy + 76) - top) };
}

function renderSpring(f: Extract<MachineFacts, { machine: "spring" }>, fig: MachineFigure, values: boolean): { body: string; W: number; H: number } {
  const unknown = fig.unknown ?? "";
  const cm = f.x < 1;
  const xText = cm ? `${num(f.x * 100)} cm` : `${num(f.x)} m`;
  const kName = named("k", `${num(f.k)} N/m`, unknown === "k", values);
  const fName = named("F", `${num(f.force)} N`, unknown === "force", values);
  const xName = named("x", xText, unknown === "x", values);
  const it = (u: string) => !values && unknown !== u;
  const parts: string[] = [];

  if (fig.view === "graph") {
    // F against x through the origin: the student reads k as the slope.
    const W = 440, padL = 56, padR = 40, padT = 34, padB = 44, plotW = W - padL - padR, plotH = 230;
    const xs = cm ? f.x * 100 : f.x;
    const xMax = xs * 1.6, fMax = f.force * 1.6;
    const sx = niceStep(xMax, 6), sf = niceStep(fMax, 5);
    const xEnd = Math.ceil(xMax / sx) * sx, fEnd = Math.ceil(fMax / sf) * sf;
    const X = (v: number) => padL + (v / xEnd) * plotW, Y = (v: number) => padT + plotH - (v / fEnd) * plotH;
    for (let v = sx; v <= xEnd + 1e-9; v += sx) parts.push(`<path d="M${r2(X(v))} ${r2(Y(0))}V${r2(Y(fEnd))}" stroke="${GRID}"/>`, label(X(v), Y(0) + 16, formatNumber(r2(v)), { anchor: "middle", size: 11, fill: MUTED }));
    for (let v = sf; v <= fEnd + 1e-9; v += sf) parts.push(`<path d="M${r2(X(0))} ${r2(Y(v))}H${r2(X(xEnd))}" stroke="${GRID}"/>`, label(X(0) - 7, Y(v) + 4, formatNumber(r2(v)), { anchor: "end", size: 11, fill: MUTED }));
    parts.push(label(X(0) - 7, Y(0) + 16, "0", { anchor: "end", size: 11, fill: MUTED }));
    parts.push(`<path d="M${X(0)} ${r2(Y(0))}H${r2(X(xEnd) + 14)}M${X(0)} ${r2(Y(0))}V${r2(Y(fEnd) - 14)}" stroke="${INK}" stroke-width="1.6"/>`);
    parts.push(`<path d="M${r2(X(xEnd) + 20)} ${r2(Y(0))}l-8 -4v8z" fill="${INK}"/><path d="M${X(0)} ${r2(Y(fEnd) - 20)}l-4 8h8z" fill="${INK}"/>`);
    parts.push(label(X(xEnd) + 20, Y(0) - 8, cm ? "x, cm" : "x, m", { anchor: "end", size: 12, fill: INK, italic: true }));
    parts.push(label(X(0) + 8, Y(fEnd) - 10, "F, N", { size: 12, fill: INK, italic: true }));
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
  parts.push(box(b, top + l0 + stretch + 10, ""));
  parts.push(arrow(b, top + l0 + stretch + 50, b, top + l0 + stretch + 96, CURVES[1], 2.6));
  parts.push(label(b + 10, top + l0 + stretch + 88, fName, { size: 13, fill: CURVES[1], italic: it("force") }));
  parts.push(label(b + 22, top + 60, kName, { size: 13, fill: INK, italic: it("k") }));
  // x: from the free spring's end to the stretched one's, measured at the right.
  const y1 = top + l0, y2 = top + l0 + stretch;
  parts.push(`<path d="M${a + 18} ${y1}H${b + 60}" stroke="${MUTED}" stroke-width="1" stroke-dasharray="4 4"/><path d="M${b - 18} ${y2}H${b + 60}" stroke="${MUTED}" stroke-width="1" stroke-dasharray="4 4"/>`);
  parts.push(`<path d="M${b + 52} ${y1}H${b + 60}M${b + 52} ${y2}H${b + 60}M${b + 56} ${y1}V${y2}" stroke="${INK}" stroke-width="1.3"/>`);
  parts.push(label(b + 64, (y1 + y2) / 2 + 5, xName, { size: 13, fill: INK, italic: it("x") }));
  return { body: parts.join(""), W, H: top + l0 + stretch + 110 };
}

export function renderMachine(fig: MachineFigure): Rendered {
  const f = machineFacts(fig);
  const values = !!fig.show?.values;
  const { body, W, H } = f.machine === "lever" ? renderLever(f, fig, values) : f.machine === "pulley" ? renderPulley(f, fig, values) : f.machine === "incline" ? renderIncline(f, fig, values) : renderSpring(f, fig, values);
  const alt = fig.alt ?? ({ lever: "A lever on its pivot with the forces on it", pulley: "Pulleys lifting a load", incline: "A load pulled up an inclined plane", spring: "A spring stretched by a load" } as const)[f.machine];
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${body}</g>`, alt), width: W, height: H };
}
