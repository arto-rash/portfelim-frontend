import type { HeatingFigure, Rendered } from "./types";
import { CURVES, FONT, GRID, INK, MUTED, esc, formatNumber, label, niceStep, r2, svgDocument } from "./svg";
import { unitsFor } from "./units";

/**
 * A heating or cooling curve as physics books draw it: the temperature of a
 * substance against time, in straight pieces through its corner points; a
 * flat piece is a change of state at a fixed temperature (melting and
 * boiling while it heats, condensing and freezing while it cools). The
 * corners can be lettered A, B, C… for questions like "which part is the
 * melting". heatingFacts names the flat pieces, as the backend checks
 * answers with them (App\Support\Heating).
 */

export const HEATING_LIMITS = { points: 8, t: [0, 10000], temp: [-273, 5000] } as const;

export type Plateau = { from: number; to: number; temp: number; letters: [string, string] };

/** The points kept usable: finite, time rising, at most 8, at least 2. */
export function heatingPoints(fig: Pick<HeatingFigure, "points">): [number, number][] {
  const out: [number, number][] = [];
  for (const p of Array.isArray(fig.points) ? fig.points : []) {
    if (!Array.isArray(p) || p.length < 2) continue;
    const [t, v] = p.map(Number);
    if (!Number.isFinite(t) || !Number.isFinite(v) || (out.length && t <= out[out.length - 1][0])) continue;
    out.push([Math.max(HEATING_LIMITS.t[0], Math.min(HEATING_LIMITS.t[1], t)), Math.max(HEATING_LIMITS.temp[0], Math.min(HEATING_LIMITS.temp[1], v))]);
    if (out.length === HEATING_LIMITS.points) break;
  }
  return out.length >= 2 ? out : [[0, -20], [4, 0], [10, 0], [16, 100], [22, 100]];
}

export const LETTERS = "ABCDEFGH";

/** The flat pieces (changes of state) in order, and whether the substance is heating or cooling overall. */
export function heatingFacts(fig: Pick<HeatingFigure, "points">) {
  const pts = heatingPoints(fig);
  const plateaus: Plateau[] = [];
  for (let i = 1; i < pts.length; i++) {
    if (Math.abs(pts[i][1] - pts[i - 1][1]) < 1e-9) plateaus.push({ from: pts[i - 1][0], to: pts[i][0], temp: pts[i][1], letters: [LETTERS[i - 1], LETTERS[i]] });
  }
  const heating = pts[pts.length - 1][1] >= pts[0][1];
  return { pts, plateaus, heating };
}

export function renderHeating(fig: HeatingFigure): Rendered {
  const { pts } = heatingFacts(fig);
  const U = unitsFor(fig.lang);
  const show = fig.show ?? {};

  const tMax = pts[pts.length - 1][0];
  const temps = pts.map((p) => p[1]);
  const lo = Math.min(0, ...temps), hi = Math.max(0, ...temps);
  const tStep = niceStep(tMax, 8), vStep = niceStep(Math.max(hi - lo, 1), 6);
  const tEnd = Math.ceil(tMax / tStep) * tStep;
  // A step of headroom over the hottest point, for its letter; the bottom at or under the coldest.
  const vTop = Math.ceil(hi / vStep) * vStep + (hi % vStep === 0 ? vStep : 0), vBot = Math.floor(lo / vStep) * vStep;

  const W = 480, padL = 56, padR = 54, padT = 30, padB = 40, plotH = 250;
  const plotW = W - padL - padR, H = padT + plotH + padB;
  const X = (t: number) => padL + (t / tEnd) * plotW;
  const Y = (v: number) => padT + ((vTop - v) / (vTop - vBot)) * plotH;
  const parts: string[] = [];
  if (show.grid !== false) {
    for (let t = tStep; t <= tEnd + 1e-9; t += tStep) parts.push(`<path d="M${r2(X(t))} ${r2(Y(vTop))}V${r2(Y(vBot))}" stroke="${GRID}"/>`);
    for (let v = vBot + vStep; v <= vTop + 1e-9; v += vStep) parts.push(`<path d="M${r2(X(0))} ${r2(Y(v))}H${r2(X(tEnd))}" stroke="${GRID}"/>`);
  }
  // The time axis along the bottom, so a change of state at 0 °C (ice melting) never lies on its numbers.
  const base = Y(vBot);
  parts.push(`<path d="M${r2(X(0))} ${r2(base)}V${r2(Y(vTop) - 14)}M${r2(X(0))} ${r2(base)}H${r2(X(tEnd) + 18)}" stroke="${INK}" stroke-width="1.6"/>`);
  parts.push(`<path d="M${r2(X(0))} ${r2(Y(vTop) - 20)}l-4 8h8z" fill="${INK}"/><path d="M${r2(X(tEnd) + 24)} ${r2(base)}l-8 -4v8z" fill="${INK}"/>`);
  for (let t = tStep; t <= tEnd + 1e-9; t += tStep) parts.push(label(X(t), base + 16, formatNumber(r2(t)), { anchor: "middle", size: 11, fill: MUTED }));
  for (let v = vBot; v <= vTop + 1e-9; v += vStep) parts.push(label(X(0) - 7, Y(v) + 4, formatNumber(r2(v)), { anchor: "end", size: 11, fill: MUTED }));
  parts.push(label(X(tEnd) + 26, base + 32, `τ, ${U.min}`, { anchor: "end", size: 12, fill: INK, italic: true }));
  parts.push(label(X(0) + 8, Y(vTop) - 10, "t, °C", { size: 12, fill: INK, italic: true }));

  if (show.values) {
    for (const [t, v] of pts) {
      if (t === 0 && Math.abs(v) < 1e-9) continue;
      parts.push(`<path d="M${r2(X(t))} ${r2(base)}V${r2(Y(v))}H${r2(X(0))}" fill="none" stroke="${MUTED}" stroke-dasharray="3 3"/>`);
    }
  }
  parts.push(`<path d="${pts.map(([t, v], i) => `${i ? "L" : "M"}${r2(X(t))} ${r2(Y(v))}`).join("")}" fill="none" stroke="${CURVES[1]}" stroke-width="2.6" stroke-linejoin="round"/>`);
  pts.forEach(([t, v], i) => {
    parts.push(`<circle cx="${r2(X(t))}" cy="${r2(Y(v))}" r="3.4" fill="${CURVES[1]}"/>`);
    // A letter outside the corner its two pieces make (an end: above its one piece), off the curve.
    if (fig.letters) {
      const unit = (q: [number, number] | undefined) => {
        if (!q) return null;
        const dx = X(q[0]) - X(t), dy = Y(q[1]) - Y(v), d = Math.hypot(dx, dy) || 1;
        return [dx / d, dy / d];
      };
      const a = unit(pts[i - 1]), b = unit(pts[i + 1]);
      let [ox, oy] = a && b ? [-(a[0] + b[0]), -(a[1] + b[1])] : [-(a ?? b)![1], (a ?? b)![0]];
      if (Math.hypot(ox, oy) < 1e-6) [ox, oy] = [0, -1];
      if (!(a && b) && oy > 0) [ox, oy] = [-ox, -oy];
      const d = Math.hypot(ox, oy);
      parts.push(label(X(t) + (ox / d) * 14, Y(v) + (oy / d) * 14 + 4, LETTERS[i], { anchor: "middle", size: 13, fill: INK, italic: false }));
    }
  });

  const alt = fig.alt ?? `Temperature against time through ${pts.map(([t, v]) => `(${formatNumber(t)} min; ${formatNumber(v)} °C)`).join(", ")}`;
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
