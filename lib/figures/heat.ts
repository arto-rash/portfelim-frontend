import type { HeatFigure, Rendered } from "./types";
import { CURVES, FONT, INK, esc, formatNumber, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { unitsFor } from "./units";
import { artDefs, ground, spiritLamp, stand, table, vessel } from "./art";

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
    // A beaker of water on a gauze over a spirit lamp, the flame's tip just under the gauze. Warm water (red)
    // rises up the middle and spreads under the surface; cool water (blue) sinks down the sides and back in.
    const ty = 276;
    parts.push(artDefs("glass", "liquid", "surface", "metal", "metalv", "wood", "flame", "core"));
    parts.push(table(40, 400, ty));
    const lamp = spiritLamp(220, ty, 1);
    const by = Math.round(lamp.top - 3);
    // The tripod seen from the front: its ring, two legs splayed (the third behind), the gauze with its ceramic middle.
    parts.push(`<path d="M150 ${by + 5}L124 ${ty}M290 ${by + 5}L316 ${ty}" stroke="#4b5563" stroke-width="3.4" stroke-linecap="round"/><rect x="140" y="${by + 2}" width="160" height="5" rx="1.5" fill="url(#art-metal)" stroke="#374151" stroke-width="0.8"/>`);
    parts.push(`<rect x="134" y="${by - 3}" width="172" height="5" fill="#d1d5db" stroke="#6b7280" stroke-width="0.8"/><path d="${Array.from({ length: 21 }, (_, i) => `M${136 + i * 8.4} ${by - 3}v5`).join("")}" stroke="#9ca3af" stroke-width="0.6"/><rect x="190" y="${by - 3}" width="60" height="5" fill="#e7e5e4" stroke="#a8a29e" stroke-width="0.6"/>`);
    parts.push(lamp.svg);
    const x0 = 150, x1 = 290, top = 40, level = 62, bottom = by - 3;
    parts.push(vessel(x0, x1, top, bottom, level));
    // Each loop in two halves: the warm one up the middle and out under the surface, the cool one down the side
    // and back in along the bottom; arrowheads on the line itself.
    const head = (x: number, y: number, dx: number, dy: number, c: string) => `<path d="M${r2(x + dx * 7)} ${r2(y + dy * 7)}L${r2(x - dx * 4 - dy * 5)} ${r2(y - dy * 4 + dx * 5)}L${r2(x - dx * 4 + dy * 5)} ${r2(y - dy * 4 - dx * 5)}Z" fill="${c}"/>`;
    const yT = level + 20, yB = bottom - 16, R = 16;
    for (const sd of [-1, 1]) {
      const xm = 220 + sd * 9, xs = 220 + sd * 58;
      parts.push(`<path d="M${xm} ${yB}V${yT + R}Q${xm} ${yT} ${xm + sd * R} ${yT}H${xs - sd * R}Q${xs} ${yT} ${xs} ${yT + R}" fill="none" stroke="${CURVES[1]}" stroke-width="2.4" stroke-linecap="round"/>`);
      parts.push(`<path d="M${xs} ${yT + R}V${yB - R}Q${xs} ${yB} ${xs - sd * R} ${yB}H${xm + sd * R}Q${xm} ${yB} ${xm} ${yB - R}V${yB}" fill="none" stroke="${CURVES[0]}" stroke-width="2.4" stroke-linecap="round"/>`);
      parts.push(head(xm, (yT + yB) / 2 - 6, 0, -1, CURVES[1]), head((xm + xs) / 2, yT, sd, 0, CURVES[1]), head(xs, (yT + yB) / 2 + 6, 0, 1, CURVES[0]), head((xm + xs) / 2, yB, -sd, 0, CURVES[0]));
    }
    H = ty + 20;
  } else if (fig.setup === "radiation") {
    // A campfire on the left — logs crossed in a ring of stones, one flame with three tongues over its embers —
    // a thermometer with a blackened bulb on the right; the rays between them through the air.
    const gy = 236, fx = 96;
    parts.push(artDefs("glass", "card", "red", "ground"));
    parts.push(`<defs><linearGradient id="hf-outer" x1="0" x2="0" y1="1" y2="0"><stop offset="0" stop-color="#ea580c"/><stop offset="0.55" stop-color="#f97316"/><stop offset="1" stop-color="#dc2626"/></linearGradient><linearGradient id="hf-mid" x1="0" x2="0" y1="1" y2="0"><stop offset="0" stop-color="#fb923c"/><stop offset="1" stop-color="#fbbf24"/></linearGradient><linearGradient id="hf-in" x1="0" x2="0" y1="1" y2="0"><stop offset="0" stop-color="#fef3c7"/><stop offset="1" stop-color="#fde68a"/></linearGradient><radialGradient id="hf-glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#fb923c" stop-opacity="0.55"/><stop offset="1" stop-color="#fb923c" stop-opacity="0"/></radialGradient></defs>`);
    parts.push(ground(0, W, gy, 24));
    parts.push(`<ellipse cx="${fx}" cy="${gy - 10}" rx="74" ry="34" fill="url(#hf-glow)"/>`);
    // The flame: one outline with three tongues, layered, each layer the same shape smaller round its foot.
    const tongue = "M-34 0C-42 -20 -32 -36 -22 -48C-21 -38 -17 -31 -11 -28C-14 -48 -6 -66 2 -84C7 -64 11 -48 12 -34C17 -40 23 -48 27 -62C37 -40 40 -18 33 0Z";
    for (const [k, fill] of [[1.15, "url(#hf-outer)"], [0.78, "url(#hf-mid)"], [0.45, "url(#hf-in)"]] as const) parts.push(`<path d="${tongue}" fill="${fill}" transform="translate(${fx} ${gy - 16}) scale(${k} ${k * 1.05})"/>`);
    // The logs, crossed in front of the flame's foot, their cut ends showing the grain; the stones round them.
    for (const [ang, dy] of [[-14, -14], [14, -12]] as const) {
      parts.push(`<g transform="translate(${fx} ${gy + dy}) rotate(${ang})"><rect x="-52" y="-7" width="104" height="14" rx="7" fill="#8b5a2b" stroke="#5c3a1a" stroke-width="1.2"/><path d="M-44 -2H40M-40 3H34" stroke="#6f4520" stroke-width="1"/><ellipse cx="52" cy="0" rx="5" ry="7" fill="#d6a86c" stroke="#5c3a1a" stroke-width="1"/><ellipse cx="52" cy="0" rx="2.4" ry="3.6" fill="none" stroke="#a5743f" stroke-width="0.8"/></g>`);
    }
    for (const [dx, r] of [[-62, 9], [-46, 8], [46, 8], [62, 9], [0, 7]] as const) parts.push(`<ellipse cx="${fx + dx}" cy="${gy - 3}" rx="${r + 3}" ry="${r - 1}" fill="#9ca3af" stroke="#4b5563" stroke-width="1"/><ellipse cx="${fx + dx - 2}" cy="${gy - 6}" rx="${r - 2}" ry="${(r - 1) / 2.5}" fill="#d1d5db"/>`);
    // The rays: waves of heat, each ending in its own arrowhead.
    for (let k = 0; k < 3; k++) {
      const y = 104 + k * 40;
      let d = "";
      for (let i = 0; i <= 64; i++) d += `${i ? "L" : "M"}${r2(176 + i * 2.6)} ${r2(y + 6 * Math.sin(i / 2.6))}`;
      parts.push(`<path d="${d}" fill="none" stroke="${CURVES[1]}" stroke-width="2" stroke-linecap="round" opacity="0.85"/>`, `<path d="M${r2(176 + 64 * 2.6 + 12)} ${r2(y + 6 * Math.sin(64 / 2.6))}l-12 -5v10z" fill="${CURVES[1]}"/>`);
    }
    // The thermometer: on its card, the bulb painted black (it takes in the rays).
    const tx = 392;
    parts.push(`<rect x="${tx - 16}" y="48" width="40" height="176" rx="6" fill="url(#art-card)" stroke="#a8a29e"/>`);
    parts.push(`<path d="M${tx - 5} 186V62A5 5 0 0 1 ${tx + 5} 62V186A12 12 0 1 1 ${tx - 5} 186Z" fill="url(#art-glass)" stroke="#5b7a8c" stroke-width="1.3"/><rect x="${tx - 1.5}" y="104" width="3" height="86" fill="url(#art-red)"/><circle cx="${tx}" cy="197" r="9" fill="#111827"/><ellipse cx="${tx - 3}" cy="193" rx="2.5" ry="3.5" fill="#ffffff" opacity="0.4"/>`);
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
