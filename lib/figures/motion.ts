import type { MotionFigure, MotionGraph, Rendered } from "./types";
import { CURVES, FONT, GRID, INK, MUTED, esc, formatNumber, label, niceStep, r2, svgDocument } from "./svg";
import { unitsFor, type Units } from "./units";

/**
 * A motion graph as physics books draw it: coordinate, speed or acceleration
 * against time, in straight pieces, over a grid with numbered axes. On a v–t
 * graph the area under a stretch can be tinted (the distance travelled). The
 * numbers a student reads off it come from motionFacts, the same rules the
 * backend checks answers with (App\Support\Kinematics).
 */

/** Each graph's quantity and its unit, as the axis names it. */
export const motionAxis = (graph: MotionGraph, U: Units) => ({ s: `s, ${U.m}`, v: `v, ${U.ms}`, a: `a, ${U.ms2}` })[graph];
export const MOTION_LIMITS = { points: 8, t: [0, 1000], value: [-1000, 1000] } as const;

/** The points kept usable: finite, time rising, at most 8, at least 2. */
export function motionPoints(fig: Pick<MotionFigure, "points">): [number, number][] {
  const out: [number, number][] = [];
  for (const p of Array.isArray(fig.points) ? fig.points : []) {
    if (!Array.isArray(p) || p.length < 2) continue;
    const [t, v] = p.map(Number);
    if (!Number.isFinite(t) || !Number.isFinite(v)) continue;
    if (out.length && t <= out[out.length - 1][0]) continue;
    out.push([Math.max(MOTION_LIMITS.t[0], Math.min(MOTION_LIMITS.t[1], t)), Math.max(MOTION_LIMITS.value[0], Math.min(MOTION_LIMITS.value[1], v))]);
    if (out.length === MOTION_LIMITS.points) break;
  }
  return out.length >= 2 ? out : [[0, 0], [4, 8]];
}

/** The graph's value at time t (straight between points). */
export function valueAt(pts: [number, number][], t: number): number {
  if (t <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) {
    const [t0, v0] = pts[i - 1], [t1, v1] = pts[i];
    if (t <= t1) return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
  }
  return pts[pts.length - 1][1];
}

/** The area under a v–t graph between two times: the distance travelled (signed). */
export function areaUnder(pts: [number, number][], from: number, to: number): number {
  let area = 0;
  const lo = Math.min(from, to), hi = Math.max(from, to);
  const cuts = [lo, ...pts.map((p) => p[0]).filter((t) => t > lo && t < hi), hi];
  for (let i = 1; i < cuts.length; i++) area += ((valueAt(pts, cuts[i - 1]) + valueAt(pts, cuts[i])) / 2) * (cuts[i] - cuts[i - 1]);
  return area;
}

/** Each piece's slope: speed on an s–t graph, acceleration on a v–t graph. */
export function slopes(pts: [number, number][]): number[] {
  return pts.slice(1).map(([t, v], i) => (v - pts[i][1]) / (t - pts[i][0]));
}

export function renderMotion(fig: MotionFigure): Rendered {
  const pts = motionPoints(fig);
  const show = fig.show ?? {};
  const graph: MotionGraph = fig.graph === "s" || fig.graph === "a" ? fig.graph : "v";
  const U = unitsFor(fig.lang);

  const tMax = pts[pts.length - 1][0];
  const vals = pts.map((p) => p[1]);
  const vMin = Math.min(0, ...vals), vMax = Math.max(0, ...vals);
  const tStep = niceStep(tMax, 8), vStep = niceStep(Math.max(vMax - vMin, 1), 6);
  const tEnd = Math.ceil(tMax / tStep) * tStep;
  const vTop = Math.ceil(vMax / vStep) * vStep || vStep, vBot = Math.floor(vMin / vStep) * vStep;

  const W = 480, padL = 52, padR = 46, padT = 30, padB = 40, plotH = 260;
  const plotW = W - padL - padR;
  const H = padT + plotH + padB;
  const X = (t: number) => padL + (t / tEnd) * plotW;
  const Y = (v: number) => padT + ((vTop - v) / (vTop - vBot)) * plotH;

  const parts: string[] = [];
  if (show.grid !== false) {
    for (let t = tStep; t <= tEnd + 1e-9; t += tStep) parts.push(`<path d="M${r2(X(t))} ${r2(Y(vTop))}V${r2(Y(vBot))}" stroke="${GRID}" stroke-width="1"/>`);
    for (let v = vBot; v <= vTop + 1e-9; v += vStep) if (Math.abs(v) > 1e-9) parts.push(`<path d="M${r2(X(0))} ${r2(Y(v))}H${r2(X(tEnd))}" stroke="${GRID}" stroke-width="1"/>`);
  }

  // The distance travelled: the area under the graph, tinted and hatched for a black-and-white print.
  if (fig.shade && graph === "v") {
    const [a, b] = [Math.max(0, Math.min(fig.shade[0], fig.shade[1])), Math.min(tMax, Math.max(fig.shade[0], fig.shade[1]))];
    if (b > a) {
      const ts = [a, ...pts.map((p) => p[0]).filter((t) => t > a && t < b), b];
      const top = ts.map((t, i) => `${i ? "L" : "M"}${r2(X(t))} ${r2(Y(valueAt(pts, t)))}`).join("");
      parts.push(`<defs><pattern id="mo-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="${CURVES[0]}" fill-opacity="0.16"/><path d="M0 0V7" stroke="${CURVES[0]}" stroke-opacity="0.55" stroke-width="1.6"/></pattern></defs>`);
      parts.push(`<path d="${top}L${r2(X(b))} ${r2(Y(0))}L${r2(X(a))} ${r2(Y(0))}Z" fill="url(#mo-hatch)"/>`);
    }
  }

  // Axes with arrows, numbers and their quantities.
  parts.push(`<path d="M${r2(X(0))} ${r2(Y(vBot))}V${r2(Y(vTop) - 14)}M${r2(X(0))} ${r2(Y(0))}H${r2(X(tEnd) + 18)}" stroke="${INK}" stroke-width="1.6"/>`);
  parts.push(`<path d="M${r2(X(0))} ${r2(Y(vTop) - 20)}l-4 8h8z" fill="${INK}"/><path d="M${r2(X(tEnd) + 24)} ${r2(Y(0))}l-8 -4v8z" fill="${INK}"/>`);
  for (let t = tStep; t <= tEnd + 1e-9; t += tStep) parts.push(label(X(t), Y(0) + 16, formatNumber(r2(t)), { anchor: "middle", size: 11, fill: MUTED }));
  for (let v = vBot; v <= vTop + 1e-9; v += vStep) if (Math.abs(v) > 1e-9) parts.push(label(X(0) - 7, Y(v) + 4, formatNumber(r2(v)), { anchor: "end", size: 11, fill: MUTED }));
  parts.push(label(X(0) - 7, Y(0) + 16, "0", { anchor: "end", size: 11, fill: MUTED }));
  parts.push(label(X(tEnd) + 26, Y(0) + 32, `t, ${U.s}`, { anchor: "end", size: 12, fill: INK, italic: true }));
  parts.push(label(X(0) + 8, Y(vTop) - 10, motionAxis(graph, U), { size: 12, fill: INK, italic: true }));

  // Guides from each point to its values on the axes.
  if (show.values) {
    for (const [t, v] of pts) {
      if (Math.abs(v) < 1e-9 && t === 0) continue;
      parts.push(`<path d="M${r2(X(t))} ${r2(Y(0))}V${r2(Y(v))}H${r2(X(0))}" fill="none" stroke="${MUTED}" stroke-width="1" stroke-dasharray="3 3"/>`);
    }
  }

  parts.push(`<path d="${pts.map(([t, v], i) => `${i ? "L" : "M"}${r2(X(t))} ${r2(Y(v))}`).join("")}" fill="none" stroke="${CURVES[0]}" stroke-width="2.6" stroke-linejoin="round"/>`);
  for (const [t, v] of pts) parts.push(`<circle cx="${r2(X(t))}" cy="${r2(Y(v))}" r="3.4" fill="${CURVES[0]}"/>`);

  const alt = fig.alt ?? `${graph}–t graph through ${pts.map(([t, v]) => `(${formatNumber(t)}; ${formatNumber(v)})`).join(", ")}`;
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
