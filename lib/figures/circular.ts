import type { CircularFigure, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, formatNumber, label, r2, svgDocument } from "./svg";
import { artDefs } from "./art";
import { arrow } from "./projectile";
import { unitsFor } from "./units";

/**
 * A body going round a circle at a steady speed, as physics books draw it:
 * its radius, its velocity along the circle, its acceleration toward the
 * centre (a = v²/R); its period T = 2πR/v, frequency ν = 1/T and angular
 * speed ω = v/R. circularFacts gives them, as the backend checks answers
 * (App\Support\Circular).
 */

const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);

export type CircularFacts = { R: number; v: number; T: number; f: number; omega: number; a: number; value: number | null };

export function circularFacts(fig: CircularFigure): CircularFacts {
  const R = typeof fig.radius === "number" && fig.radius > 0 ? fig.radius : 2;
  const v = typeof fig.speed === "number" && fig.speed > 0 ? fig.speed : typeof fig.period === "number" && fig.period > 0 ? (2 * Math.PI * R) / fig.period : 4;
  const T = (2 * Math.PI * R) / v;
  const all: Record<string, number> = { R, v, T, f: 1 / T, omega: v / R, a: (v * v) / R };
  return { R, v, T, f: 1 / T, omega: v / R, a: (v * v) / R, value: all[fig.unknown ?? ""] ?? null };
}

export function renderCircular(fig: CircularFigure): Rendered {
  const c = circularFacts(fig);
  const U = unitsFor(fig.lang);
  const values = !!fig.show?.values, unknown = fig.unknown ?? "";
  // With something asked, only the givens are written; what follows from them (a from v) would give it away.
  const given = (key: string) => key === "R" || (key === "v" && fig.speed !== undefined) || (key === "T" && fig.period !== undefined) || unknown === "";
  const say = (key: string, book: string, text: string) => (unknown === key ? `${book} = ?` : values && given(key) ? `${book} = ${text}` : book);
  const W = 420, H = 320, cx = 190, cy = 165, r = 110, parts: string[] = [];
  parts.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${MUTED}" stroke-width="1.6" stroke-dasharray="6 4"/>`, `<circle cx="${cx}" cy="${cy}" r="3.5" fill="${INK}"/>`, label(cx - 8, cy + 18, "O", { size: 12, fill: MUTED, italic: true }));
  // The body up and to the right of the centre, going round anticlockwise.
  const a = (-40 * Math.PI) / 180, bx = cx + r * Math.cos(a), by = cy + r * Math.sin(a);
  parts.push(`<path d="M${cx} ${cy}L${r2(bx)} ${r2(by)}" stroke="${INK}" stroke-width="1.4"/>`);
  parts.push(label((cx + bx) / 2 - 14, (cy + by) / 2 - 4, say("R", "R", `${num(c.R)} ${U.m}`), { anchor: "end", size: 13, fill: INK, italic: !values && unknown !== "R" }));
  const tx = Math.sin(a), ty = -Math.cos(a);
  parts.push(arrow(bx, by, bx + tx * 80, by + ty * 80, CURVES[1], 2.6), label(bx + tx * 80 + 8, by + ty * 80 - 4, say("v", "v", `${num(c.v)} ${U.ms}`), { size: 13, fill: CURVES[1], italic: !values && unknown !== "v" }));
  parts.push(arrow(bx, by, bx + (cx - bx) * 0.45, by + (cy - by) * 0.45, CURVES[0], 2.6), label(bx + (cx - bx) * 0.45 + 2, by + (cy - by) * 0.45 + 18, say("a", "a", `${num(c.a)} ${U.ms2}`), { size: 13, fill: CURVES[0], italic: !values && unknown !== "a" }));
  parts.push(`<circle cx="${r2(bx)}" cy="${r2(by)}" r="10" fill="url(#art-ballGreen)" stroke="${INK}" stroke-width="1.4"/>`);
  // The way round, and what goes with the motion as a whole.
  // The way it goes round: an arc outside the circle with its head.
  const ra = r + 18, e1 = -2.4, e2 = -1.75;
  parts.push(`<path d="M${r2(cx + ra * Math.cos(e1))} ${r2(cy + ra * Math.sin(e1))}A${ra} ${ra} 0 0 1 ${r2(cx + ra * Math.cos(e2))} ${r2(cy + ra * Math.sin(e2))}" fill="none" stroke="${MUTED}" stroke-width="1.4"/>`, arrow(cx + ra * Math.cos(e2 - 0.08), cy + ra * Math.sin(e2 - 0.08), cx + ra * Math.cos(e2 + 0.02), cy + ra * Math.sin(e2 + 0.02), MUTED, 1.4));
  const notes = [["T", "T", `${num(c.T)} ${U.s}`], ["f", "ν", `${num(c.f)} ${U.hz}`], ["omega", "ω", `${num(c.omega)} ${U.rads}`]].filter(([k]) => unknown === k || (values && (k === "T" ? fig.period !== undefined : false)));
  notes.forEach(([k, book, text], i) => parts.push(label(W - 12, 24 + i * 18, say(k, book, text), { anchor: "end", size: 13, fill: INK })));
  const alt = fig.alt ?? `A body going round a circle of radius ${num(c.R)} m at ${num(c.v)} m/s`;
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${artDefs("ballGreen")}${parts.join("")}</g>`, alt), width: W, height: H };
}
