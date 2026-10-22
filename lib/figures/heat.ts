import type { HeatFigure, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, formatNumber, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { unitsFor } from "./units";

/**
 * Heat transfer as physics books picture it: conduction along a metal rod
 * held in a flame (wax drops falling off in turn); convection in a heated
 * pot (warm water rising in the middle, cool sinking at the sides);
 * radiation from a fire to a hand with nothing between; and a calorimeter,
 * a hot body and a cold one coming to one temperature,
 * t = (c₁m₁t₁ + c₂m₂t₂)/(c₁m₁ + c₂m₂). heatFacts gives it, as the backend
 * checks answers (App\Support\Heat).
 */

const num = (n: number) => formatNumber(Math.round(n * 100) / 100);

export function heatFacts(fig: HeatFigure) {
  const bodies = (fig.bodies && fig.bodies.length >= 2 ? fig.bodies : [{ m: 0.2, c: 4200, t: 80 }, { m: 0.3, c: 4200, t: 20 }]).slice(0, 2);
  const [a, b] = bodies;
  const t = (a.c * a.m * a.t + b.c * b.m * b.t) / (a.c * a.m + b.c * b.m);
  const q = Math.abs(a.c * a.m * (a.t - t));
  const all: Record<string, number> = { t, Q: q };
  return { bodies, t, q, value: all[fig.unknown ?? ""] ?? null };
}

/** A flame: an orange tongue with a yellow heart. */
const flame = (x: number, y: number, s = 1) => `<path d="M${x} ${y}c${-14 * s} ${-10 * s} ${-10 * s} ${-30 * s} 0 ${-46 * s}c${10 * s} ${16 * s} ${14 * s} ${36 * s} 0 ${46 * s}z" fill="#f97316"/><path d="M${x} ${y}c${-6 * s} ${-6 * s} ${-4 * s} ${-16 * s} 0 ${-24 * s}c${4 * s} ${8 * s} ${6 * s} ${18 * s} 0 ${24 * s}z" fill="#fde047"/>`;

export function renderHeat(fig: HeatFigure): Rendered {
  const U = unitsFor(fig.lang);
  const values = !!fig.show?.values, unknown = fig.unknown ?? "";
  const parts: string[] = [];
  const W = 440, H = 280;
  if (fig.setup === "conduction") {
    // A rod over a flame at one end, wax drops (pins) along it, the ones nearest the flame falling first.
    parts.push(`<rect x="60" y="110" width="320" height="12" rx="3" fill="#9ca3af" stroke="${INK}" stroke-width="1.4"/>`, flame(80, 200, 1.3), `<rect x="40" y="200" width="80" height="20" fill="#6b7280"/>`);
    [140, 190, 240, 290, 340].forEach((x, k) => {
      const fell = k < 2;
      parts.push(`<path d="M${x} ${fell ? 160 + k * 30 : 122}v18" stroke="${INK}" stroke-width="1.6"/><circle cx="${x}" cy="${fell ? 158 + k * 30 : 124}" r="5" fill="#fde68a" stroke="${INK}"/>`);
    });
    parts.push(arrow(150, 92, 330, 92, CURVES[1], 2), label(240, 82, "Q", { anchor: "middle", size: 14, fill: CURVES[1], italic: true }));
  } else if (fig.setup === "convection") {
    // A pot on a flame: warm water up the middle, cool down the sides, in loops.
    parts.push(`<path d="M120 60V220H320V60" fill="none" stroke="${INK}" stroke-width="2.4"/><rect x="122" y="80" width="196" height="138" fill="#dbeafe"/>`, flame(220, 262, 1.1));
    for (const s of [-1, 1]) {
      parts.push(`<path d="M220 200C220 120 220 110 ${220 + s * 40} 100C${220 + s * 80} 92 ${220 + s * 80} 150 ${220 + s * 70} 200C${220 + s * 60} 214 230 214 222 206" fill="none" stroke="${s < 0 ? CURVES[1] : CURVES[0]}" stroke-width="2"/>`);
      parts.push(arrow(220, 160, 220, 120, CURVES[1], 2), arrow(220 + s * 74, 140, 220 + s * 72, 180, CURVES[0], 2));
    }
  } else if (fig.setup === "radiation") {
    // A fire on the left, a hand on the right, waves between them through nothing.
    parts.push(flame(90, 200, 2), `<rect x="50" y="200" width="80" height="16" fill="#78350f"/>`);
    for (let k = 0; k < 3; k++) {
      let d = "";
      for (let i = 0; i <= 80; i++) d += `${i ? "L" : "M"}${r2(140 + i * 2.6)} ${r2(110 + k * 40 + 6 * Math.sin(i / 3))}`;
      parts.push(`<path d="${d}" fill="none" stroke="${CURVES[1]}" stroke-width="1.6"/>`, arrow(340, 110 + k * 40, 358, 110 + k * 40, CURVES[1], 1.6));
    }
    parts.push(`<path d="M380 100h30v80h-30zM380 100l-8 -20M390 100l-2 -26M400 100l4 -24M410 100l10 -18" fill="#fcd9b6" stroke="${INK}" stroke-width="1.6"/>`);
  } else {
    // A calorimeter: the hot body and the cold water, both at their temperatures, a thermometer in it.
    const f = heatFacts(fig);
    parts.push(`<path d="M120 80V240H320V80" fill="none" stroke="${INK}" stroke-width="2.4"/><path d="M110 70V250H330V70" fill="none" stroke="${MUTED}" stroke-width="1.4" stroke-dasharray="4 3"/>`);
    parts.push(`<rect x="122" y="120" width="196" height="118" fill="#dbeafe"/><rect x="190" y="150" width="60" height="50" fill="#f87171" stroke="${INK}" stroke-width="1.6"/>`);
    parts.push(`<rect x="290" y="40" width="10" height="170" rx="5" fill="#ffffff" stroke="${INK}" stroke-width="1.4"/><circle cx="295" cy="214" r="9" fill="${CURVES[1]}"/>`);
    const [a, b] = f.bodies;
    const line = (m: number, c: number, t: number, i: number) => values ? `m_${i} = ${num(m)} ${U.kg}, c_${i} = ${num(c)} ${U.c}, t_${i} = ${num(t)} °C` : `m_${i}, c_${i}, t_${i}`;
    parts.push(label(220, 175, "1", { anchor: "middle", size: 14, fill: "#ffffff" }), label(150, 228, "2", { anchor: "middle", size: 14, fill: INK }));
    parts.push(label(20, 26, line(a.m, a.c, a.t, 1), { size: 12, fill: INK, italic: !values }), label(20, 44, line(b.m, b.c, b.t, 2), { size: 12, fill: INK, italic: !values }));
    parts.push(label(310, 34, unknown === "t" ? "t = ?" : values ? `t = ${num(f.t)} °C` : "t", { size: 13, fill: CURVES[1], italic: !values && unknown !== "t" }));
    if (unknown === "Q") parts.push(label(W - 10, 270, "Q = ?", { anchor: "end", size: 13, fill: INK }));
  }
  const alt = fig.alt ?? ({ conduction: "Heat conducted along a rod", convection: "Convection in heated water", radiation: "Heat radiated from a fire", calorimeter: "A calorimeter" } as const)[fig.setup] ?? "Heat transfer";
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
