import type { HeatFigure, Rendered } from "./types";
import { CURVES, FONT, INK, esc, formatNumber, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { unitsFor } from "./units";
import { artDefs, flame, ground, shine, spiritLamp, stand, table } from "./art";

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

/** Wax holding a pin: a drop and the pin's head below it, or the pin fallen and lying on the table. */
const pin = (x: number, y: number, fallen: boolean) =>
  fallen
    ? `<path d="M${x - 9} ${y - 2.5}H${x + 7}" stroke="#4b5563" stroke-width="1.6" stroke-linecap="round"/><circle cx="${x + 9}" cy="${y - 2.5}" r="2.6" fill="#9ca3af" stroke="#4b5563"/><ellipse cx="${x - 14}" cy="${y - 1.5}" rx="4" ry="1.8" fill="#fef3c7" stroke="#d6b45c" stroke-width="0.8"/>`
    : `<ellipse cx="${x}" cy="${y + 3}" rx="5" ry="4" fill="#fef3c7" stroke="#d6b45c" stroke-width="0.9"/><path d="M${x} ${y + 6}V${y + 22}" stroke="#4b5563" stroke-width="1.6" stroke-linecap="round"/><circle cx="${x}" cy="${y + 6}" r="2.4" fill="#9ca3af" stroke="#4b5563"/>`;

/** A glass beaker from x0 to x1, its rim at top and base on y, water up to `level`. */
function beaker(x0: number, x1: number, top: number, y: number, level: number): string {
  return (
    `<rect x="${x0}" y="${top}" width="${x1 - x0}" height="${y - top}" fill="url(#art-glass)"/>` +
    `<rect x="${x0 + 2}" y="${level}" width="${x1 - x0 - 4}" height="${y - level - 2}" fill="url(#art-liquid)" opacity="0.85"/>` +
    `<ellipse cx="${(x0 + x1) / 2}" cy="${level}" rx="${(x1 - x0) / 2 - 2}" ry="4" fill="url(#art-surface)" opacity="0.9"/>` +
    `<path d="M${x0 - 6} ${top - 4}Q${x0} ${top} ${x0} ${top + 6}V${y - 6}Q${x0} ${y} ${x0 + 6} ${y}H${x1 - 6}Q${x1} ${y} ${x1} ${y - 6}V${top}" fill="none" stroke="#5b7a8c" stroke-width="1.8"/>` +
    shine(x1 - 14, top + 12, y - 14, 4)
  );
}

export function renderHeat(fig: HeatFigure): Rendered {
  const U = unitsFor(fig.lang);
  const values = !!fig.show?.values, unknown = fig.unknown ?? "";
  const parts: string[] = [];
  const W = 440;
  let H = 280;
  if (fig.setup === "conduction") {
    // A metal rod held in a stand, a spirit lamp under its free end; pins stuck on with wax hang under it, and the
    // ones nearest the flame have already fallen onto the table: the heat goes along the rod.
    const ty = 250, ry = 158;
    parts.push(artDefs("metal", "metalv", "wood", "glass", "flame", "core"));
    parts.push(table(10, W - 10, ty), stand(400, ty, 100, ry + 6, 330));
    parts.push(`<rect x="50" y="${ry}" width="296" height="12" rx="6" fill="url(#art-metal)" stroke="#4b5563" stroke-width="1.2"/>`);
    const lamp = spiritLamp(80, ty, 1);
    parts.push(lamp.svg);
    // Near the flame only the wax is left; further on the pins still hang.
    [140, 186, 232, 278, 316].forEach((x, k) => parts.push(k < 2 ? `<ellipse cx="${x}" cy="${ry + 13}" rx="4" ry="2" fill="#fef3c7" stroke="#d6b45c" stroke-width="0.8"/>` : pin(x, ry + 12, false)));
    parts.push(pin(150, ty, true), pin(204, ty, true));
    parts.push(arrow(150, ry - 24, 320, ry - 24, CURVES[1], 2.2), label(235, ry - 34, "Q", { anchor: "middle", size: 14, fill: CURVES[1], italic: true }));
    H = ty + 20;
  } else if (fig.setup === "convection") {
    // A beaker of water on a gauze over a spirit lamp: warm water up the middle, cool down the sides, in loops.
    const ty = 270, by = 172;
    parts.push(artDefs("glass", "liquid", "surface", "metal", "metalv", "wood", "flame", "core"));
    parts.push(table(40, 400, ty));
    // The tripod and its gauze.
    parts.push(`<path d="M150 ${by + 4}L132 ${ty}M290 ${by + 4}L308 ${ty}M220 ${by + 4}V${ty}" stroke="#4b5563" stroke-width="3" stroke-linecap="round"/><rect x="138" y="${by}" width="164" height="5" fill="#9ca3af" stroke="#4b5563" stroke-width="0.8"/>`);
    parts.push(spiritLamp(220, ty, 0.9).svg);
    parts.push(beaker(150, 290, 44, by, 66));
    for (const s of [-1, 1]) {
      parts.push(`<path d="M${220 + s * 6} ${by - 20}C${220 + s * 6} 110 ${220 + s * 10} 86 ${220 + s * 34} 84C${220 + s * 62} 82 ${220 + s * 58} 130 ${220 + s * 56} ${by - 26}C${220 + s * 54} ${by - 10} ${220 + s * 20} ${by - 8} ${220 + s * 8} ${by - 18}" fill="none" stroke="url(#cv-${s < 0 ? "l" : "r"})" stroke-width="2.4"/>`);
      parts.push(arrow(220 + s * 6, 124, 220 + s * 6, 102, CURVES[1], 2.2), arrow(220 + s * 57, 120, 220 + s * 56, 140, CURVES[0], 2.2));
    }
    parts.unshift(`<defs><linearGradient id="cv-l" x1="1" x2="0" y1="0" y2="0"><stop offset="0" stop-color="${CURVES[1]}"/><stop offset="1" stop-color="${CURVES[0]}"/></linearGradient><linearGradient id="cv-r" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${CURVES[1]}"/><stop offset="1" stop-color="${CURVES[0]}"/></linearGradient></defs>`);
    H = ty + 20;
  } else if (fig.setup === "radiation") {
    // A campfire on the left, a thermometer with a blackened bulb on the right, the rays between them through air.
    const gy = 232;
    parts.push(artDefs("flame", "core", "glass", "card", "red", "ground"));
    parts.push(ground(0, W, gy, 24));
    parts.push(`<path d="M44 ${gy - 4}L136 ${gy - 18}M48 ${gy - 18}L132 ${gy - 4}" stroke="#78350f" stroke-width="11" stroke-linecap="round"/><path d="M44 ${gy - 4}L136 ${gy - 18}M48 ${gy - 18}L132 ${gy - 4}" stroke="#a16207" stroke-width="4" stroke-linecap="round" opacity="0.6"/>`);
    parts.push(flame(90, gy - 12, 2.1), flame(70, gy - 12, 1.2), flame(112, gy - 12, 1.3));
    for (let k = 0; k < 3; k++) {
      let d = "";
      for (let i = 0; i <= 70; i++) d += `${i ? "L" : "M"}${r2(150 + i * 2.7)} ${r2(108 + k * 40 + 6 * Math.sin(i / 2.6))}`;
      parts.push(`<path d="${d}" fill="none" stroke="${CURVES[1]}" stroke-width="1.8"/>`, arrow(338, 108 + k * 40, 356, 108 + k * 40, CURVES[1], 1.8));
    }
    // The thermometer: on its card, the bulb painted black (it takes in the rays).
    const tx = 392;
    parts.push(`<rect x="${tx - 16}" y="48" width="40" height="176" rx="6" fill="url(#art-card)" stroke="#a8a29e"/>`);
    parts.push(`<path d="M${tx - 5} 186V62A5 5 0 0 1 ${tx + 5} 62V186A12 12 0 1 1 ${tx - 5} 186Z" fill="url(#art-glass)" stroke="#5b7a8c" stroke-width="1.3"/><rect x="${tx - 1.5}" y="110" width="3" height="80" fill="url(#art-red)"/><circle cx="${tx}" cy="197" r="9" fill="#111827"/>`);
    for (let i = 0; i < 12; i++) parts.push(`<path d="M${tx + 8} ${70 + i * 10}h${i % 2 ? 4 : 8}" stroke="${INK}" stroke-width="0.9"/>`);
    H = gy + 24;
  } else {
    // A calorimeter: a metal cup in an outer vessel with air between, a lid with the thermometer and a stirrer
    // through it, the water, and the hot body (1) in it. The givens in a key above.
    const f = heatFacts(fig);
    parts.push(artDefs("metal", "metalv", "liquid", "surface", "glass", "red", "bulb"));
    const x0 = 110, x1 = 330, top = 136, y = 300;
    parts.push(`<rect x="${x0 - 18}" y="${top - 6}" width="${x1 - x0 + 36}" height="${y - top + 22}" rx="8" fill="url(#art-metalv)" stroke="#374151" stroke-width="1.6"/>`);
    parts.push(`<rect x="${x0}" y="${top + 6}" width="${x1 - x0}" height="${y - top - 2}" rx="4" fill="#f8fafc" stroke="#6b7280" stroke-width="1"/>`);
    parts.push(`<rect x="${x0 + 10}" y="${top + 14}" width="${x1 - x0 - 20}" height="${y - top - 20}" rx="4" fill="url(#art-metalv)" stroke="#4b5563" stroke-width="1.2"/>`);
    parts.push(`<rect x="${x0 + 13}" y="${top + 46}" width="${x1 - x0 - 26}" height="${y - top - 55}" fill="url(#art-liquid)" opacity="0.9"/><ellipse cx="${(x0 + x1) / 2}" cy="${top + 46}" rx="${(x1 - x0) / 2 - 13}" ry="4" fill="url(#art-surface)"/>`);
    // The hot body: a brass block, its number on it.
    parts.push(`<rect x="170" y="${top + 90}" width="58" height="46" rx="3" fill="#d4a24c" stroke="#7c5a1d" stroke-width="1.4"/><path d="M170 ${top + 90}l8 -6h58l-8 6zM228 ${top + 90}l8 -6v46l-8 6z" fill="#b8862f" stroke="#7c5a1d" stroke-width="1"/>`);
    parts.push(label(199, top + 119, "1", { anchor: "middle", size: 15, fill: "#ffffff" }), label(x0 + 26, y - 14, "2", { anchor: "middle", size: 14, fill: INK }));
    // The lid, the stirrer, the thermometer.
    parts.push(`<rect x="${x0 - 22}" y="${top - 14}" width="${x1 - x0 + 44}" height="12" rx="4" fill="#57534e" stroke="#292524"/>`);
    parts.push(`<path d="M150 ${top - 40}V${y - 30}M140 ${y - 30}H160" stroke="#6b7280" stroke-width="2.4" stroke-linecap="round"/><circle cx="150" cy="${top - 42}" r="4" fill="#6b7280"/>`);
    const tx = 290;
    parts.push(`<path d="M${tx - 4} ${y - 40}V${top - 60}A4 4 0 0 1 ${tx + 4} ${top - 60}V${y - 40}A9 9 0 1 1 ${tx - 4} ${y - 40}Z" fill="url(#art-glass)" stroke="#5b7a8c" stroke-width="1.2"/><rect x="${tx - 1.3}" y="${top}" width="2.6" height="${y - 34 - top}" fill="url(#art-red)"/><circle cx="${tx}" cy="${y - 32}" r="6.5" fill="url(#art-bulb)"/>`);
    parts.push(label(tx + 12, top - 40, unknown === "t" ? "t = ?" : values ? `t = ${num(f.t)} °C` : "t", { size: 13, fill: CURVES[1], italic: !values && unknown !== "t" }));
    const [a, b] = f.bodies;
    const line = (m: number, c: number, t: number, i: number) => values ? `${i}:  m_${i} = ${num(m)} ${U.kg},  c_${i} = ${num(c)} ${U.c},  t_${i} = ${num(t)} °C` : `${i}:  m_${i}, c_${i}, t_${i}`;
    parts.push(label(14, 22, line(a.m, a.c, a.t, 1), { size: 12, fill: INK, italic: !values }), label(14, 42, line(b.m, b.c, b.t, 2), { size: 12, fill: INK, italic: !values }));
    if (unknown === "Q") parts.push(label(W - 10, y + 36, "Q = ?", { anchor: "end", size: 13, fill: INK }));
    H = y + 44;
  }
  const alt = fig.alt ?? ({ conduction: "Heat conducted along a rod", convection: "Convection in heated water", radiation: "Heat radiated from a fire", calorimeter: "A calorimeter" } as const)[fig.setup] ?? "Heat transfer";
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
