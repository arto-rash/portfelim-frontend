import type { EnergyFigure, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, formatNumber, label, r2, svgDocument } from "./svg";
import { artDefs } from "./art";
import { unitsFor } from "./units";

/**
 * A body sliding along a track without friction, as physics books draw it:
 * the track through its points A, B, C… at their heights, the body at each,
 * and under it a bar of potential and kinetic energy at each point — their
 * sum the same everywhere (mgh + mv²/2). What the student finds is written
 * "?" and its bar left empty; energyFacts gives it, as the backend checks it
 * (App\Support\Energy).
 */

export const ENERGY_LIMITS = { points: 4, h: [0, 10000], mass: [0.001, 100000], speed: [0, 10000] } as const;

const clamp = (n: unknown, lo: number, hi: number, fallback: number) => (typeof n === "number" && Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback);
const num = (n: number) => formatNumber(Math.round(n * 100) / 100);
export const POINT_NAMES = "ABCD";

export type EnergyPoint = { name: string; h: number; ep: number; ek: number; v: number | null };
export type EnergyFacts = { mass: number; g: number; total: number; points: EnergyPoint[]; value: number | null };

/** Each point's energies: Ep = mgh, Ek = E − Ep (none where the body never gets: v is null). */
export function energyFacts(fig: EnergyFigure): EnergyFacts {
  const mass = clamp(fig.mass, ENERGY_LIMITS.mass[0], ENERGY_LIMITS.mass[1], 1);
  const g = fig.g === 9.8 ? 9.8 : 10;
  const raw = (Array.isArray(fig.points) ? fig.points : []).slice(0, ENERGY_LIMITS.points);
  const pts = (raw.length >= 2 ? raw : [{ h: 5 }, { h: 2 }, { h: 0 }]).map((p, i) => ({ name: p?.name?.trim() || POINT_NAMES[i], h: clamp(p?.h, ENERGY_LIMITS.h[0], ENERGY_LIMITS.h[1], 0) }));
  const v0 = clamp(fig.speed, ENERGY_LIMITS.speed[0], ENERGY_LIMITS.speed[1], 0);
  const total = mass * g * pts[0].h + (mass * v0 * v0) / 2;
  const points = pts.map((p) => {
    const ep = mass * g * p.h, ek = total - ep;
    return { ...p, ep, ek: Math.max(0, ek), v: ek >= -1e-9 ? Math.sqrt((2 * Math.max(0, ek)) / mass) : null };
  });
  const m = /^(Ep|Ek|v|h)([A-D])$/.exec(fig.unknown ?? "");
  const at = m ? points.find((p) => p.name === m[2]) : undefined;
  const value = at ? (m![1] === "Ep" ? at.ep : m![1] === "Ek" ? (at.v === null ? null : at.ek) : m![1] === "v" ? at.v : at.h) : null;
  return { mass, g, total, points, value };
}

export function renderEnergy(fig: EnergyFigure): Rendered {
  const f = energyFacts(fig);
  const U = unitsFor(fig.lang);
  const values = !!fig.show?.values, unknown = fig.unknown ?? "";
  const say = (key: string, book: string, text: string) => (unknown === key ? `${book} = ?` : values ? `${book} = ${text}` : book);
  const W = 480, parts: string[] = [];
  const n = f.points.length;
  // A margin on the left for the mass, the start's speed and the total; the points spread over the rest.
  const xs = f.points.map((_, i) => 130 + (i * (W - 180)) / (n - 1));
  let y = 20;

  // The track: a smooth curve through the points (a cosine between each two), the body at each, its height measured.
  if (fig.show?.track !== false) {
    const hMax = Math.max(...f.points.map((p) => p.h), 1e-9), top = 40, ground = 180;
    const Y = (h: number) => ground - (h / hMax) * (ground - top);
    let d = `M${xs[0] - 40} ${r2(Y(f.points[0].h))}H${xs[0]}`;
    for (let i = 1; i < n; i++) {
      for (let k = 1; k <= 24; k++) {
        const t = k / 24, x = xs[i - 1] + (xs[i] - xs[i - 1]) * t;
        const h = f.points[i - 1].h + (f.points[i].h - f.points[i - 1].h) * (1 - Math.cos(Math.PI * t)) / 2;
        d += `L${r2(x)} ${r2(Y(h))}`;
      }
    }
    d += `H${xs[n - 1] + 30}`;
    let hatch = `M${xs[0] - 50} ${ground}H${W - 20}`;
    for (let x = xs[0] - 46; x <= W - 20; x += 10) hatch += `M${x} ${ground}l-7 8`;
    parts.push(`<path d="${hatch}" stroke="${INK}" stroke-width="1.3"/>`, `<path d="${d}" fill="none" stroke="${INK}" stroke-width="2.2"/>`);
    f.points.forEach((p, i) => {
      parts.push(`<circle cx="${r2(xs[i])}" cy="${r2(Y(p.h) - 9)}" r="9" fill="${i === 0 ? "url(#art-ballBlue)" : "#ffffff"}" stroke="${CURVES[0]}" stroke-width="2"${i === 0 ? "" : ' stroke-dasharray="3 2"'}/>`);
      parts.push(label(xs[i], Y(p.h) - 24, p.name, { anchor: "middle", size: 14, fill: INK }));
      // A speed asked at a point (other than the start, written in the corner) is named beside its body.
      if (unknown === `v${p.name}` && i > 0) parts.push(label(xs[i] + (i === n - 1 ? -16 : 14), Y(p.h) - 12, `v_${p.name} = ?`, { anchor: i === n - 1 ? "end" : "start", size: 13, fill: CURVES[0] }));
      if (p.h > 0) {
        parts.push(`<path d="M${r2(xs[i])} ${r2(Y(p.h))}V${ground}" stroke="${MUTED}" stroke-dasharray="3 3"/>`);
        parts.push(label(xs[i] + 6, (Y(p.h) + ground) / 2 + 4, say(`h${p.name}`, `h_${p.name}`, `${num(p.h)} ${U.m}`), { size: 12, fill: INK, italic: !values && unknown !== `h${p.name}` }));
      }
    });
    // The mass, and the speed at the start when it has one.
    const v0 = f.points[0].v ?? 0;
    parts.push(label(16, 22, values ? `m = ${num(f.mass)} ${U.kg}` : "m", { size: 13, fill: INK, italic: !values }));
    if (v0 > 1e-9 || unknown === `v${f.points[0].name}`) parts.push(label(16, 40, say(`v${f.points[0].name}`, `v_${f.points[0].name}`, `${num(v0)} ${U.ms}`), { size: 13, fill: INK, italic: !values }));
    y = ground + 30;
  }

  // The bars: Ep and Ek side by side at each point, the total as a dashed line over them.
  if (fig.show?.bars !== false) {
    const barH = 140, base = y + barH + 10, scale = barH / Math.max(f.total, 1e-9);
    parts.push(`<path d="M${xs[0] - 40} ${r2(base)}H${W - 20}" stroke="${INK}" stroke-width="1.4"/>`);
    parts.push(`<path d="M${xs[0] - 40} ${r2(base - f.total * scale)}H${W - 20}" stroke="${MUTED}" stroke-dasharray="6 4"/>`);
    // The total named at the line's right end, clear of the bars' own numbers.
    parts.push(label(xs[0] - 46, base - f.total * scale + 4, values ? `E = ${num(f.total)} ${U.J}` : "E", { anchor: "end", size: 12, fill: MUTED, italic: !values }));
    f.points.forEach((p, i) => {
      for (const [k, which, color] of [[0, "Ep", CURVES[0]], [1, "Ek", CURVES[1]]] as const) {
        const val = which === "Ep" ? p.ep : p.ek, key = `${which}${p.name}`, x = xs[i] - 24 + k * 26;
        // Asked (or the speed it gives is asked): an empty bar with "?", so its height gives nothing away.
        if (unknown === key || (which === "Ek" && unknown === `v${p.name}`)) {
          parts.push(`<rect x="${r2(x)}" y="${r2(base - 40)}" width="22" height="40" fill="none" stroke="${color}" stroke-width="1.5" stroke-dasharray="4 3"/>`, label(x + 11, base - 46, "?", { anchor: "middle", size: 14, fill: color }));
          continue;
        }
        if (val > 1e-9) parts.push(`<rect x="${r2(x)}" y="${r2(base - val * scale)}" width="22" height="${r2(val * scale)}" fill="${color}" fill-opacity="0.85"/>`);
        if (values && val > 1e-9) parts.push(label(x + 11, base - val * scale - 5, num(val), { anchor: "middle", size: 10, fill: INK }));
      }
      parts.push(label(xs[i], base + 18, p.name, { anchor: "middle", size: 13, fill: INK }));
    });
    // The key: which colour is which energy.
    const ky = base + 36;
    parts.push(`<rect x="${W / 2 - 70}" y="${ky - 10}" width="12" height="12" fill="${CURVES[0]}"/>`, label(W / 2 - 52, ky + 1, "Ep", { size: 12, fill: INK, italic: true }));
    parts.push(`<rect x="${W / 2 + 20}" y="${ky - 10}" width="12" height="12" fill="${CURVES[1]}"/>`, label(W / 2 + 38, ky + 1, "Ek", { size: 12, fill: INK, italic: true }));
    y = ky + 16;
  }
  const alt = fig.alt ?? `A body sliding through ${f.points.map((p) => `${p.name} (${num(p.h)} m)`).join(", ")}`;
  return { svg: svgDocument(W, Math.round(y), `<g font-family="${esc(FONT)}">${artDefs("ballBlue")}${parts.join("")}</g>`, alt), width: W, height: Math.round(y) };
}
