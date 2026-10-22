import type { PressureFigure, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, formatNumber, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { unitsFor } from "./units";
import { artDefs } from "./art";

/**
 * Pressure in liquids as physics books draw it: connected vessels of
 * different shapes with the liquid at one level and a point at a depth
 * (p = ρgh); a U-tube with a lighter liquid poured on a heavier one
 * (ρ₁h₁ = ρ₂h₂, the heights above their boundary); a hydraulic press, a small
 * piston pushed and a large one lifted (F₁/S₁ = F₂/S₂). What the student finds
 * is written "?" and worked out from the rest by pressureFacts, the same rules
 * the backend checks answers with (App\Support\Pressure).
 */

const clamp = (n: unknown, lo: number, hi: number, fallback: number) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.max(lo, Math.min(hi, n)) : fallback);
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);
// Liquids with depth (art.ts); a stroke cannot take the gradient, so a pipe or a tube is one clear blue.
const WATER = "url(#art-liquid)", WATER_LINE = "#8dbdea", OIL = "#fcd97a", GLASS = "#5b7a8c";

export type PressureFacts =
  | { setup: "vessels"; rho: number; depth: number; g: number; p: number; value: number | null }
  | { setup: "utube"; rho1: number; rho2: number; h1: number; h2: number; value: number | null }
  | { setup: "press"; f1: number; f2: number; s1: number; s2: number; value: number | null };

/** The numbers, with the unknown worked out from the rest. */
export function pressureFacts(fig: PressureFigure): PressureFacts {
  const u = fig.unknown ?? "";
  const g = fig.g === 9.8 ? 9.8 : 10;
  if (fig.setup === "utube") {
    let rho1 = clamp(fig.rho1, 1, 30000, 800), rho2 = clamp(fig.rho2, 1, 30000, 1000), h1 = clamp(fig.h1, 0.001, 100, 0.1), h2 = clamp(fig.h2, 0.001, 100, 0.08);
    // ρ₁h₁ = ρ₂h₂: the one asked follows from the other three; with none asked, h₂ does.
    if (u === "rho1") rho1 = (rho2 * h2) / h1;
    else if (u === "rho2") rho2 = (rho1 * h1) / h2;
    else if (u === "h1") h1 = (rho2 * h2) / rho1;
    else h2 = (rho1 * h1) / rho2;
    const value = ({ rho1, rho2, h1, h2 } as Record<string, number>)[u] ?? null;
    return { setup: "utube", rho1, rho2, h1, h2, value };
  }
  if (fig.setup === "press") {
    let f1 = clamp(fig.f1, 0.001, 1e7, 100), f2 = clamp(fig.f2, 0.001, 1e9, 2000), s1 = clamp(fig.s1, 0.001, 1e6, 5), s2 = clamp(fig.s2, 0.001, 1e7, 100);
    // F₁/S₁ = F₂/S₂, the same way.
    if (u === "f1") f1 = (f2 * s1) / s2;
    else if (u === "s1") s1 = (f1 * s2) / f2;
    else if (u === "s2") s2 = (f2 * s1) / f1;
    else f2 = (f1 * s2) / s1;
    const value = ({ f1, f2, s1, s2 } as Record<string, number>)[u] ?? null;
    return { setup: "press", f1, f2, s1, s2, value };
  }
  const rho = clamp(fig.rho, 1, 30000, 1000), depth = clamp(fig.depth, 0.001, 11000, 0.3);
  const p = rho * g * depth;
  return { setup: "vessels", rho, depth, g, p, value: u === "p" ? p : null };
}

function sayer(fig: PressureFigure) {
  const values = !!fig.show?.values, unknown = fig.unknown ?? "", names = fig.labels ?? {};
  const name = (key: string, book: string) => names[key]?.trim() || book;
  return {
    say: (key: string, book: string, text: string) => (unknown === key ? `${name(key, book)} = ?` : values ? `${name(key, book)} = ${text}` : name(key, book)),
    italic: (key: string) => !values && unknown !== key,
  };
}

/** A measure beside an upright stretch, its name to one side. */
function measure(parts: string[], x: number, y1: number, y2: number, text: string, italic: boolean, left = false) {
  parts.push(`<path d="M${r2(x - 4)} ${r2(y1)}H${r2(x + 4)}M${r2(x - 4)} ${r2(y2)}H${r2(x + 4)}M${r2(x)} ${r2(y1)}V${r2(y2)}" stroke="${INK}" stroke-width="1.3"/>`);
  parts.push(label(x + (left ? -7 : 7), (y1 + y2) / 2 + 5, text, { anchor: left ? "end" : "start", size: 13, fill: INK, italic }));
}

function renderVessels(f: Extract<PressureFacts, { setup: "vessels" }>, fig: PressureFigure) {
  const S = sayer(fig), U = unitsFor(fig.lang);
  const W = 460, top = 40, base = 230, level = 90, parts: string[] = [];
  const len = (v: number) => (fig.cm ? `${num(v * 100)} ${U.cm}` : `${num(v)} ${U.m}`);
  // Three vessels — narrow, widening, wide — joined at the bottom by a pipe; the liquid stands at one level in all.
  const shapes = [
    { top: [50, 90], bottom: [50, 90] },
    { top: [140, 250], bottom: [175, 215] },
    { top: [290, 420], bottom: [300, 410] },
  ];
  const at = (s: { top: number[]; bottom: number[] }, y: number, side: 0 | 1) => s.top[side] + ((s.bottom[side] - s.top[side]) * (y - top)) / (base - top);
  // Each vessel closed at its bottom, all joined by a narrow pipe underneath: the gaps between them are plainly outside.
  const mids = shapes.map((v) => (v.bottom[0] + v.bottom[1]) / 2), pipe = base + 16;
  const pipePath = `M${mids[0]} ${base}V${pipe}H${mids[2]}V${base}M${mids[1]} ${base}V${pipe}`;
  parts.push(`<path d="${pipePath}" fill="none" stroke="${GLASS}" stroke-width="16" stroke-linejoin="round"/>`, `<path d="${pipePath}" fill="none" stroke="${WATER_LINE}" stroke-width="12" stroke-linejoin="round"/>`);
  for (const v of shapes) {
    parts.push(`<path d="M${v.top[0]} ${top}L${v.bottom[0]} ${base}H${v.bottom[1]}L${v.top[1]} ${top}Z" fill="url(#art-glass)"/>`);
    parts.push(`<path d="M${r2(at(v, level, 0))} ${level}L${v.bottom[0]} ${base}H${v.bottom[1]}L${r2(at(v, level, 1))} ${level}Z" fill="${WATER}"/>`);
    parts.push(`<path d="M${v.top[0]} ${top}L${v.bottom[0]} ${base}H${v.bottom[1]}L${v.top[1]} ${top}" fill="none" stroke="${GLASS}" stroke-width="2" stroke-linejoin="round"/>`);
  }
  for (const m of mids) parts.push(`<rect x="${m - 6}" y="${base - 1.5}" width="12" height="4" fill="${WATER_LINE}"/>`);
  parts.push(`<path d="M30 ${level}H440" stroke="${CURVES[0]}" stroke-width="1" stroke-dasharray="5 4"/>`);
  // The point at its depth in the wide vessel, its pressure named above it; the depth measured between the vessels.
  const scale = (base - level - 12) / Math.max(f.depth, 1e-9);
  const py = level + Math.min(f.depth * scale, base - level - 12), px = 355, mx = 270;
  parts.push(`<circle cx="${px}" cy="${r2(py)}" r="4" fill="${CURVES[1]}"/>`);
  parts.push(label(px, py - 10, S.say("p", "p", `${num(f.p)} ${U.pa}`), { anchor: "middle", size: 13, fill: CURVES[1], italic: S.italic("p") }));
  measure(parts, mx, level, py, S.say("depth", "h", len(f.depth)), S.italic("depth"), true);
  parts.push(`<path d="M${mx} ${r2(py)}H${px - 5}" stroke="${MUTED}" stroke-dasharray="3 3"/>`);
  parts.push(label(440, 28, S.say("rho", "ρ", `${num(f.rho)} ${U.dens}`), { anchor: "end", size: 13, fill: INK, italic: S.italic("rho") }));
  return { body: parts.join(""), W, H: base + 34 };
}

function renderUtube(f: Extract<PressureFacts, { setup: "utube" }>, fig: PressureFigure) {
  const S = sayer(fig), U = unitsFor(fig.lang);
  const len = (v: number) => (fig.cm ? `${num(v * 100)} ${U.cm}` : `${num(v)} ${U.m}`);
  const W = 420, parts: string[] = [];
  // The tube as one bent line drawn thick: its wall, its inside, then each liquid along the same line.
  // The heavier liquid fills the bend; the lighter one stands h₁ over their boundary on the left, the heavier h₂ over it on the right.
  const lx = 140, rx = 280, w = 40, R = (rx - lx) / 2, bend = 230, boundary = 200;
  const k = 110 / Math.max(f.h1, f.h2);
  const top1 = boundary - f.h1 * k, top2 = boundary - f.h2 * k, tubeTop = Math.min(top1, top2) - 30;
  const along = (from: string, to: string) => `M${from}${to}`;
  const U_PATH = (y1: number, y2: number) => `M${lx} ${r2(y1)}V${bend}A${R} ${R} 0 0 0 ${rx} ${bend}V${r2(y2)}`;
  parts.push(`<path d="${U_PATH(tubeTop, tubeTop)}" fill="none" stroke="${GLASS}" stroke-width="${w + 4}"/>`);
  parts.push(`<path d="${U_PATH(tubeTop - 3, tubeTop - 3)}" fill="none" stroke="#eef6fb" stroke-width="${w}"/>`);
  parts.push(`<path d="${U_PATH(boundary, top2)}" fill="none" stroke="${WATER_LINE}" stroke-width="${w}"/>`);
  parts.push(`<path d="${along(`${lx} ${r2(top1)}`, `V${boundary}`)}" fill="none" stroke="${OIL}" stroke-width="${w}"/>`);
  parts.push(`<path d="M${lx - w / 2 - 2} ${r2(tubeTop - 3)}H${lx + w / 2 + 2}M${rx - w / 2 - 2} ${r2(tubeTop - 3)}H${rx + w / 2 + 2}" stroke="#ffffff" stroke-width="5"/>`);
  parts.push(`<path d="M${lx - w / 2 - 14} ${boundary}H${rx + w / 2 + 14}" stroke="${MUTED}" stroke-dasharray="5 4"/>`);
  measure(parts, lx - w / 2 - 12, top1, boundary, S.say("h1", "h_1", len(f.h1)), S.italic("h1"), true);
  measure(parts, rx + w / 2 + 12, top2, boundary, S.say("h2", "h_2", len(f.h2)), S.italic("h2"));
  parts.push(label(lx, tubeTop - 14, S.say("rho1", "ρ_1", `${num(f.rho1)} ${U.dens}`), { anchor: "middle", size: 13, fill: INK, italic: S.italic("rho1") }));
  parts.push(label(rx, tubeTop - 14, S.say("rho2", "ρ_2", `${num(f.rho2)} ${U.dens}`), { anchor: "middle", size: 13, fill: INK, italic: S.italic("rho2") }));
  const shift = Math.min(0, tubeTop - 40);
  return { body: `<g transform="translate(0 ${r2(-shift)})">${parts.join("")}</g>`, W, H: Math.round(bend + R + w / 2 + 16 - shift) };
}

function renderPress(f: Extract<PressureFacts, { setup: "press" }>, fig: PressureFigure) {
  const S = sayer(fig), U = unitsFor(fig.lang);
  const W = 460, parts: string[] = [];
  // Widths grow with the areas' square roots, as the pistons' diameters would.
  const r = Math.sqrt(f.s2 / f.s1), w1 = Math.max(26, Math.min(60, 160 / (1 + r))), w2 = Math.max(60, Math.min(190, w1 * r));
  const x1 = 110, x2 = 310, top = 110, base = 250;
  parts.push(`<path d="M${x1 - w1 / 2} ${top}V${base}H${x2 + w2 / 2}V${top}H${x2 - w2 / 2}V${base - 30}H${x1 + w1 / 2}V${top}Z" fill="${WATER}" stroke="${GLASS}" stroke-width="2.4" stroke-linejoin="round"/>`);
  // The pistons, the push down on the small one, the large one pressing up on its load.
  parts.push(`<rect x="${x1 - w1 / 2}" y="${top - 12}" width="${w1}" height="12" fill="url(#art-metal)" stroke="#374151" stroke-width="1.4"/>`);
  parts.push(`<rect x="${x2 - w2 / 2}" y="${top - 12}" width="${w2}" height="12" fill="url(#art-metal)" stroke="#374151" stroke-width="1.4"/>`);
  parts.push(arrow(x1, top - 76, x1, top - 14, CURVES[1], 2.6));
  parts.push(label(x1 + 10, top - 50, S.say("f1", "F_1", `${num(f.f1)} ${U.N}`), { size: 13, fill: CURVES[1], italic: S.italic("f1") }));
  parts.push(arrow(x2, top - 14, x2, top - 76, CURVES[1], 2.6));
  parts.push(label(x2 + 10, top - 50, S.say("f2", "F_2", `${num(f.f2)} ${U.N}`), { size: 13, fill: CURVES[1], italic: S.italic("f2") }));
  parts.push(label(x1, top + 30, S.say("s1", "S_1", `${num(f.s1)} ${U.cm2}`), { anchor: "middle", size: 13, fill: INK, italic: S.italic("s1") }));
  parts.push(label(x2, top + 30, S.say("s2", "S_2", `${num(f.s2)} ${U.cm2}`), { anchor: "middle", size: 13, fill: INK, italic: S.italic("s2") }));
  return { body: parts.join(""), W, H: base + 20 };
}

export function renderPressure(fig: PressureFigure): Rendered {
  const f = pressureFacts(fig);
  const { body, W, H } = f.setup === "utube" ? renderUtube(f, fig) : f.setup === "press" ? renderPress(f, fig) : renderVessels(f, fig);
  const alt = fig.alt ?? ({ vessels: "Connected vessels with the liquid at one level", utube: "A U-tube with two liquids", press: "A hydraulic press" } as const)[f.setup];
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${artDefs("glass", "liquid", "metal")}${body}</g>`, alt), width: W, height: H };
}
