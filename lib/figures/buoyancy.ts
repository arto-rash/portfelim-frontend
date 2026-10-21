import type { BuoyancyFigure, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, formatNumber, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { unitsFor } from "./units";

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
const WATER = "#bfdbfe";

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
  parts.push(`<rect x="${x}" y="${r2(level)}" width="${w}" height="${r2(bottom - level)}" fill="${WATER}"/>`);
  parts.push(`<path d="M${x} ${top}V${bottom}H${x + w}V${top}" fill="none" stroke="${INK}" stroke-width="2.2"/>`);
}

/** A spring dynamometer hanging from a hook, its scale and its reading. */
function dynamometer(parts: string[], cx: number, top: number, text: string, italic: boolean): number {
  parts.push(`<path d="M${cx - 30} ${top}H${cx + 30}" stroke="${INK}" stroke-width="2"/>`);
  parts.push(`<rect x="${cx - 13}" y="${top + 4}" width="26" height="86" rx="4" fill="#f8fafc" stroke="${INK}" stroke-width="1.6"/>`);
  for (let i = 0; i <= 6; i++) parts.push(`<path d="M${cx - 13} ${top + 14 + i * 11}h6" stroke="${MUTED}"/>`);
  parts.push(`<path d="M${cx} ${top + 4}V${top + 54}" stroke="${MUTED}" stroke-width="1.2"/><path d="M${cx - 9} ${top + 54}H${cx + 9}" stroke="${CURVES[1]}" stroke-width="2.4"/>`);
  parts.push(`<path d="M${cx} ${top + 90}V${top + 112}" stroke="${INK}" stroke-width="1.6"/>`);
  parts.push(label(cx + 20, top + 50, text, { size: 13, fill: CURVES[1], italic }));
  return top + 112;
}

function renderFloat(f: BuoyancyFacts, fig: BuoyancyFigure) {
  const S = sayer(fig), U = unitsFor(fig.lang);
  const W = 420, parts: string[] = [];
  const x = 90, w = 240, top = 50, bottom = 270, level = 130, bw = 90, bh = 70;
  beaker(parts, x, w, top, bottom, level);
  // Floating: its part under the surface; sinking: on the bottom.
  const by = f.floats ? level - bh * (1 - f.part) : bottom - bh, bx = x + w / 2 - bw / 2;
  parts.push(`<rect x="${bx}" y="${r2(by)}" width="${bw}" height="${bh}" fill="#fcd34d" fill-opacity="0.9" stroke="${INK}" stroke-width="1.8"/>`);
  parts.push(`<rect x="${x}" y="${r2(level)}" width="${w}" height="${r2(Math.max(0, Math.min(bh, by + bh - level)))}" fill="${WATER}" fill-opacity="0.45"/>`);
  parts.push(`<path d="M${x} ${level}H${x + w}" stroke="${CURVES[0]}" stroke-width="1.4"/>`);
  // Its weight down and the buoyant force up, both from its middle; its density written on it.
  const cx = bx + bw / 2, cy = by + bh / 2;
  parts.push(arrow(cx - 16, cy, cx - 16, cy + 64, INK, 2.2), label(cx - 24, cy + 62, "mg", { anchor: "end", size: 13, fill: INK, italic: true }));
  parts.push(arrow(cx + 16, cy, cx + 16, cy - 64, CURVES[0], 2.4), label(cx + 24, cy - 52, S.say("FA", "F_A", `${num(f.fa)} ${U.N}`), { size: 13, fill: CURVES[0], italic: S.italic("FA") }));
  parts.push(label(cx, by + 15, S.say("rho", "ρ", `${num(f.rho)} ${U.dens}`), { anchor: "middle", size: 11, fill: INK, italic: S.italic("rho") }));
  parts.push(label(bx - 10, by + 16, S.say("V", "V", `${num(f.volume)} ${U.cm3}`), { anchor: "end", size: 13, fill: INK, italic: S.italic("V") }));
  parts.push(label(x + w - 8, bottom - 12, S.say("liquid", "ρ_m", `${num(f.liquid)} ${U.dens}`), { anchor: "end", size: 13, fill: INK, italic: S.italic("liquid") }));
  // The part under the surface measured on its right, when it floats.
  if (f.floats) {
    const mx = bx + bw + 12;
    parts.push(`<path d="M${mx - 4} ${level}H${mx + 4}M${mx - 4} ${r2(by + bh)}H${mx + 4}M${mx} ${level}V${r2(by + bh)}" stroke="${MUTED}" stroke-width="1.2"/>`);
    parts.push(label(mx + 7, (level + by + bh) / 2 + 5, S.say("part", "V_1", `${num(f.part)}V`), { size: 12, fill: MUTED, italic: S.italic("part") }));
  }
  return { body: parts.join(""), W, H: bottom + 20 };
}

function renderHang(f: BuoyancyFacts, fig: BuoyancyFigure) {
  const S = sayer(fig), U = unitsFor(fig.lang);
  const W = 460, parts: string[] = [];
  // In air, and in the liquid: the same body, the reading smaller by F_A.
  const a = 120, b = 330, top = 24;
  const hookA = dynamometer(parts, a, top, S.say("P1", "P_1", `${num(f.p1)} ${U.N}`), S.italic("P1"));
  parts.push(`<rect x="${a - 26}" y="${hookA}" width="52" height="44" fill="#9ca3af" stroke="${INK}" stroke-width="1.8"/>`);
  beaker(parts, b - 70, 140, hookA - 20, hookA + 110, hookA - 6);
  const hookB = dynamometer(parts, b, top, S.say("P2", "P_2", `${num(f.p2)} ${U.N}`), S.italic("P2"));
  parts.push(`<rect x="${b - 26}" y="${hookB + 10}" width="52" height="44" fill="#9ca3af" stroke="${INK}" stroke-width="1.8"/>`);
  parts.push(arrow(b + 36, hookB + 80, b + 36, hookB + 30, CURVES[0], 2.4), label(b + 44, hookB + 62, S.say("FA", "F_A", `${num(f.fa)} ${U.N}`), { size: 13, fill: CURVES[0], italic: S.italic("FA") }));
  parts.push(label(b + 62, hookA + 100, S.say("liquid", "ρ_m", `${num(f.liquid)} ${U.dens}`), { anchor: "end", size: 12, fill: INK, italic: S.italic("liquid") }));
  parts.push(label(a, hookA + 64, S.say("V", "V", `${num(f.volume)} ${U.cm3}`), { anchor: "middle", size: 13, fill: INK, italic: S.italic("V") }));
  if (fig.unknown === "rho") parts.push(label(a, hookA + 82, S.say("rho", "ρ", ""), { anchor: "middle", size: 13, fill: INK }));
  return { body: parts.join(""), W, H: hookA + 124 };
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
  parts.push(`<rect x="272" y="${r2(bottom - 40)}" width="36" height="32" fill="#9ca3af" stroke="${INK}" stroke-width="1.6"/>`);
  parts.push(label(210, (top + bottom) / 2, S.say("V", "V", `${num(f.volume)} ${U.cm3}`), { anchor: "middle", size: 13, fill: INK, italic: S.italic("V") }));
  parts.push(label(210, top + 14, U.cm3, { anchor: "middle", size: 11, fill: MUTED }));
  return { body: parts.join(""), W, H: bottom + 20 };
}

export function renderBuoyancy(fig: BuoyancyFigure): Rendered {
  const f = buoyancyFacts(fig);
  const { body, W, H } = f.setup === "hang" ? renderHang(f, fig) : f.setup === "cylinder" ? renderCylinder(f, fig) : renderFloat(f, fig);
  const alt = fig.alt ?? ({ float: "A body floating in a liquid", hang: "A body on a dynamometer in air and in a liquid", cylinder: "A body lowered into a measuring cylinder" } as const)[f.setup];
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${body}</g>`, alt), width: W, height: H };
}
