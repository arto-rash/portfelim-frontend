import type { BuoyancyFigure, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, formatNumber, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { unitsFor } from "./units";
import { artDefs, block, hangingWeight, springBalance, underwater, vessel } from "./art";

/**
 * Archimedes' force as physics books draw it: a body floating with the part
 * of it under the surface that its density gives (ρ_body/ρ_liquid); a body
 * hanging on a dynamometer, in air and then in a liquid, the reading smaller
 * by the buoyant force (F_A = ρ_liquid·g·V); a body lowered into a measuring
 * cylinder, its volume the rise of the level. What the student finds is
 * written "?"; buoyancyFacts gives it, as the backend checks it
 * (App\Support\Buoyancy).
 */

const clamp = (n: unknown, lo: number, hi: number, fallback: number) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.max(lo, Math.min(hi, n)) : fallback);
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);

export type BuoyancyFacts = { setup: BuoyancyFigure["setup"]; rho: number; liquid: number; volume: number; g: number; part: number; floats: boolean; fa: number; p1: number; p2: number; v1: number; v2: number; value: number | null };

/** The numbers: the part under the surface, the buoyant force, the readings; the unknown's value. */
export function buoyancyFacts(fig: BuoyancyFigure): BuoyancyFacts {
  const g = fig.g === 9.8 ? 9.8 : 10;
  const liquid = clamp(fig.liquid, 1, 30000, 1000);
  const volume = clamp(fig.volume, 0.001, 1e9, 200);
  const vm3 = volume / 1e6;
  let rho = clamp(fig.rho, 1, 30000, fig.setup === "float" ? 600 : 2700);
  let p1 = rho * g * vm3;
  if (fig.setup !== "float" && typeof fig.p1 === "number" && fig.p1 > 0) {
    // On the dynamometer the weight in air is given; the body's density follows from it.
    p1 = fig.p1;
    rho = p1 / (g * vm3);
  }
  const floats = rho < liquid;
  const part = floats && fig.setup === "float" ? rho / liquid : 1;
  const fa = liquid * g * vm3 * part;
  const p2 = Math.max(0, p1 - fa);
  const v1 = clamp(fig.v1, 0.001, 1e9, 100);
  const v2 = v1 + volume;
  const all: Record<string, number> = { FA: fa, rho, V: volume, P1: p1, P2: p2, part };
  return { setup: fig.setup === "hang" || fig.setup === "cylinder" ? fig.setup : "float", rho, liquid, volume, g, part, floats, fa, p1, p2, v1, v2, value: all[fig.unknown ?? ""] ?? null };
}

function sayer(fig: BuoyancyFigure) {
  const values = !!fig.show?.values, unknown = fig.unknown ?? "", names = fig.labels ?? {};
  const name = (key: string, book: string) => names[key]?.trim() || book;
  return {
    say: (key: string, book: string, text: string) => (unknown === key ? `${name(key, book)} = ?` : values ? `${name(key, book)} = ${text}` : name(key, book)),
    italic: (key: string) => !values && unknown !== key,
  };
}

/** An open beaker with a liquid to a level. */
function beaker(parts: string[], x: number, w: number, top: number, bottom: number, level: number) {
  parts.push(vessel(x, x + w, top, bottom, level));
}

/** A spring dynamometer hanging from a hook, its scale and its reading. */
function dynamometer(parts: string[], cx: number, top: number, text: string, italic: boolean, frac = 0.55): number {
  const b = springBalance(cx, top, frac, 74);
  parts.push(b.svg, label(cx + 24, b.pointer + 5, text, { size: 13, fill: CURVES[1], italic }));
  return b.hook;
}

function renderFloat(f: BuoyancyFacts, fig: BuoyancyFigure) {
  const S = sayer(fig), U = unitsFor(fig.lang);
  const W = 420, parts: string[] = [];
  const x = 70, w = 280, top = 40, bottom = 280, level = 130, bw = 120, bh = 72;
  beaker(parts, x, w, top, bottom, level);
  // Floating: its part under the surface; sinking: on the bottom.
  // Floating in the middle; sunk, resting on the bottom left of the middle (the liquid's name on the right stays clear).
  const by = f.floats ? level - bh * (1 - f.part) : bottom - bh - 2, bx = f.floats ? x + w / 2 - bw / 2 : x + 30;
  // Wood when it floats, metal when it sinks; the water over its part below the surface.
  parts.push(block(bx, by, bw, bh, f.floats ? "wood" : "metal"));
  const wet = Math.max(0, Math.min(bh, by + bh - level));
  parts.push(underwater(bx, by + bh - wet, bw + 8, wet), `<path d="M${x + 2} ${level}H${x + w - 2}" stroke="#2563eb" stroke-width="1.2" opacity="0.7"/>`);
  // Its weight down from its bottom, the buoyant force up from its top; its density written on its face,
  // its volume beside it; each label in a place of its own.
  const cx = bx + bw / 2;
  // A sunk body rests on the floor: its weight drawn from its middle, inside it, never through the glass.
  if (f.floats) parts.push(arrow(cx, by + bh, cx, by + bh + 52, INK, 2.2), label(cx - 8, by + bh + 48, "mg", { anchor: "end", size: 13, fill: INK, italic: true }));
  else parts.push(arrow(cx + bw / 2 + 22, by + bh / 2 - 26, cx + bw / 2 + 22, by + bh / 2 + 30, INK, 2.2), label(cx + bw / 2 + 30, by + bh / 2 + 26, "mg", { size: 13, fill: INK, italic: true }));
  parts.push(arrow(cx, by, cx, by - 52, CURVES[0], 2.4), label(cx + 9, by - 36, S.say("FA", "F_A", `${num(f.fa)} ${U.N}`), { size: 13, fill: CURVES[0], italic: S.italic("FA") }));
  // Its density and volume on its face, one under the other.
  parts.push(label(cx, by + bh / 2 - 3, S.say("rho", "ρ", `${num(f.rho)} ${U.dens}`), { anchor: "middle", size: 11, fill: INK, italic: S.italic("rho") }));
  parts.push(label(cx, by + bh / 2 + 15, S.say("V", "V", `${num(f.volume)} ${U.cm3}`), { anchor: "middle", size: 11, fill: INK, italic: S.italic("V") }));
  // The liquid named where the drawing leaves room: low on the left beside a floating body, high on the right over a sunk one.
  parts.push(f.floats
    ? label(x + 12, bottom - 12, S.say("liquid", "ρ_m", `${num(f.liquid)} ${U.dens}`), { size: 13, fill: INK, italic: S.italic("liquid") })
    : label(x + w - 12, level + 24, S.say("liquid", "ρ_m", `${num(f.liquid)} ${U.dens}`), { anchor: "end", size: 13, fill: INK, italic: S.italic("liquid") }));
  // The part under the surface measured past its side face, when it floats.
  if (f.floats) {
    const mx = bx + bw + 20;
    parts.push(`<path d="M${mx - 4} ${level}H${mx + 4}M${mx - 4} ${r2(by + bh)}H${mx + 4}M${mx} ${level}V${r2(by + bh)}" stroke="${INK}" stroke-width="1.2"/>`);
    parts.push(label(mx + 7, (level + by + bh) / 2 + 5, S.say("part", "V_1", `${num(f.part)}V`), { size: 12, fill: INK, italic: S.italic("part") }));
  }
  return { body: parts.join(""), W, H: bottom + 20 };
}

function renderHang(f: BuoyancyFacts, fig: BuoyancyFigure) {
  const S = sayer(fig), U = unitsFor(fig.lang);
  const W = 500, parts: string[] = [];
  // In air, and in the liquid: the same weight on the same balance, the reading smaller by F_A.
  const a = 116, b = 330, top = 24;
  const hookA = dynamometer(parts, a, top, S.say("P1", "P_1", `${num(f.p1)} ${U.N}`), S.italic("P1"));
  const wA = hangingWeight(a, hookA);
  parts.push(wA.svg, label(wA.cx, wA.bottom + 22, S.say("V", "V", `${num(f.volume)} ${U.cm3}`), { anchor: "middle", size: 13, fill: INK, italic: S.italic("V") }));
  if (fig.unknown === "rho") parts.push(label(wA.cx, wA.bottom + 40, S.say("rho", "ρ", ""), { anchor: "middle", size: 13, fill: INK }));
  // The vessel first, so the balance and its weight are drawn into it; the water over the weight.
  const hookB = hookA, wB = hangingWeight(b, hookB), level = wB.top - 22, x0 = b - 96, x1 = b + 84;
  beaker(parts, x0, x1 - x0, level - 24, wB.bottom + 46, level);
  dynamometer(parts, b, top, S.say("P2", "P_2", `${num(f.p2)} ${U.N}`), S.italic("P2"));
  parts.push(wB.svg, underwater(wB.cx - 23, level, 46, wB.bottom - level));
  // F_A: the arrow up beside the weight, its name outside the glass, level with it.
  const ay0 = wB.bottom - 4, ay1 = wB.top + 6;
  parts.push(arrow(wB.cx + 38, ay0, wB.cx + 38, ay1, CURVES[0], 2.4), label(x1 + 10, (ay0 + ay1) / 2 + 5, S.say("FA", "F_A", `${num(f.fa)} ${U.N}`), { size: 13, fill: CURVES[0], italic: S.italic("FA") }));
  parts.push(`<path d="M${wB.cx + 44} ${r2((ay0 + ay1) / 2)}H${x1 + 6}" stroke="${CURVES[0]}" stroke-width="0.8" stroke-dasharray="2 2"/>`);
  parts.push(label(x1 - 10, wB.bottom + 36, S.say("liquid", "ρ_m", `${num(f.liquid)} ${U.dens}`), { anchor: "end", size: 12, fill: INK, italic: S.italic("liquid") }));
  return { body: parts.join(""), W, H: wB.bottom + 56 };
}

function renderCylinder(f: BuoyancyFacts, fig: BuoyancyFigure) {
  const S = sayer(fig), U = unitsFor(fig.lang);
  const W = 420, parts: string[] = [];
  // Two measuring cylinders on one scale: the level before, and with the body in it.
  const vMax = Math.ceil((f.v2 * 1.25) / 50) * 50, top = 40, bottom = 280, h = bottom - top;
  const Y = (v: number) => bottom - (v / vMax) * h;
  const step = vMax <= 200 ? 10 : vMax <= 500 ? 25 : 50;
  for (const [cx, level, key, book, val] of [[130, f.v1, "v1", "V_1", f.v1], [290, f.v2, "v2", "V_2", f.v2]] as const) {
    beaker(parts, cx - 34, 68, top, bottom, Y(level));
    for (let v = step; v < vMax; v += step) {
      const major = v % (step * 2) === 0;
      parts.push(`<path d="M${cx - 34} ${r2(Y(v))}h${major ? 14 : 8}" stroke="${INK}" stroke-width="1"/>`);
      if (major) parts.push(label(cx - 40, Y(v) + 4, formatNumber(v), { anchor: "end", size: 10, fill: MUTED }));
    }
    parts.push(label(cx, top - 10, `${S.say(key, book, `${num(val)} ${U.cm3}`)}`, { anchor: "middle", size: 13, fill: INK, italic: S.italic(key) }));
  }
  parts.push(block(270, bottom - 38, 34, 30, "metal", 6), underwater(270, bottom - 44, 40, 36));
  parts.push(label(210, (top + bottom) / 2, S.say("V", "V", `${num(f.volume)} ${U.cm3}`), { anchor: "middle", size: 13, fill: INK, italic: S.italic("V") }));
  parts.push(label(210, top + 14, U.cm3, { anchor: "middle", size: 11, fill: MUTED }));
  return { body: parts.join(""), W, H: bottom + 20 };
}

export function renderBuoyancy(fig: BuoyancyFigure): Rendered {
  const f = buoyancyFacts(fig);
  const { body, W, H } = f.setup === "hang" ? renderHang(f, fig) : f.setup === "cylinder" ? renderCylinder(f, fig) : renderFloat(f, fig);
  const alt = fig.alt ?? ({ float: "A body floating in a liquid", hang: "A body on a dynamometer in air and in a liquid", cylinder: "A body lowered into a measuring cylinder" } as const)[f.setup];
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${artDefs("glass", "liquid", "surface", "metalv", "wood", "case")}${body}</g>`, alt), width: W, height: H };
}
