import type { GasFigure, GasProcess, Rendered } from "./types";
import { CURVES, FONT, GRID, INK, MUTED, esc, formatNumber, label, niceStep, r2, svgDocument } from "./svg";
import { unitsFor } from "./units";

/**
 * A gas changing state, as physics books graph it: from its first state by
 * up to three steps — isothermal (pV kept), isobaric (V/T kept), isochoric
 * (p/T kept) — on p–V, V–T or p–T axes, each state numbered. An isotherm on
 * p–V is its hyperbola; every other step a straight line. The gas's work is
 * the area under the p–V path (kPa·L = J). gasFacts gives every state and
 * the work, as the backend checks answers (App\Support\Gas).
 */

export const GAS_LIMITS = { steps: 3, p: [0.001, 1e6], V: [0.001, 1e6], T: [1, 1e5] } as const;

const clamp = (n: unknown, lo: number, hi: number, fallback: number) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.max(lo, Math.min(hi, n)) : fallback);

export type GasState = { p: number; V: number; T: number };
export type GasFacts = { states: GasState[]; processes: GasProcess[]; work: number; value: number | null };

/** The next state after a step: isothermal and isobaric to a new V, isochoric to a new T. */
function next(s: GasState, process: GasProcess, to: number): GasState {
  if (process === "isothermal") return { p: (s.p * s.V) / to, V: to, T: s.T };
  if (process === "isobaric") return { p: s.p, V: to, T: (s.T * to) / s.V };
  return { p: (s.p * to) / s.T, V: s.V, T: to };
}

/** The work of one step: p·ΔV at constant pressure, pV·ln(V₂/V₁) at constant temperature, none at constant volume. */
const workOf = (a: GasState, b: GasState, process: GasProcess) => (process === "isobaric" ? a.p * (b.V - a.V) : process === "isothermal" ? a.p * a.V * Math.log(b.V / a.V) : 0);

export function gasFacts(fig: GasFigure): GasFacts {
  const start = { p: clamp(fig.start?.p, GAS_LIMITS.p[0], GAS_LIMITS.p[1], 100), V: clamp(fig.start?.V, GAS_LIMITS.V[0], GAS_LIMITS.V[1], 2), T: clamp(fig.start?.T, GAS_LIMITS.T[0], GAS_LIMITS.T[1], 300) };
  const states = [start];
  const processes: GasProcess[] = [];
  for (const step of (Array.isArray(fig.steps) ? fig.steps : []).slice(0, GAS_LIMITS.steps)) {
    const process: GasProcess = step?.process === "isothermal" || step?.process === "isochoric" ? step.process : "isobaric";
    const to = clamp(step?.to, process === "isochoric" ? GAS_LIMITS.T[0] : GAS_LIMITS.V[0], process === "isochoric" ? GAS_LIMITS.T[1] : GAS_LIMITS.V[1], process === "isochoric" ? states[states.length - 1].T * 2 : states[states.length - 1].V * 2);
    states.push(next(states[states.length - 1], process, to));
    processes.push(process);
  }
  const work = processes.reduce((w, pr, i) => w + workOf(states[i], states[i + 1], pr), 0);
  const m = /^([pVT])([1-4])$/.exec(fig.unknown ?? "");
  const value = fig.unknown === "work" ? work : m && states[Number(m[2]) - 1] ? states[Number(m[2]) - 1][m[1] as "p" | "V" | "T"] : null;
  return { states, processes, work, value };
}

export function renderGas(fig: GasFigure): Rendered {
  const f = gasFacts(fig);
  const U = unitsFor(fig.lang);
  const axes = fig.axes === "VT" || fig.axes === "pT" ? fig.axes : "pV";
  const [xq, yq] = axes === "pV" ? (["V", "p"] as const) : axes === "VT" ? (["T", "V"] as const) : (["T", "p"] as const);
  const unit = { p: U.kpa, V: U.l, T: U.K };
  const xs = f.states.map((s) => s[xq]), ys = f.states.map((s) => s[yq]);
  const xStep = niceStep(Math.max(...xs) * 1.2, 6), yStep = niceStep(Math.max(...ys) * 1.2, 5);
  const xEnd = Math.ceil((Math.max(...xs) * 1.15) / xStep) * xStep, yEnd = Math.ceil((Math.max(...ys) * 1.15) / yStep) * yStep;
  const W = 460, padL = 56, padR = 40, padT = 34, padB = 44, plotW = W - padL - padR, plotH = 250, H = padT + plotH + padB;
  const X = (v: number) => padL + (v / xEnd) * plotW, Y = (v: number) => padT + plotH - (v / yEnd) * plotH;
  const parts: string[] = [];
  if (fig.show?.grid !== false) {
    for (let v = xStep; v <= xEnd + 1e-9; v += xStep) parts.push(`<path d="M${r2(X(v))} ${r2(Y(0))}V${r2(Y(yEnd))}" stroke="${GRID}"/>`);
    for (let v = yStep; v <= yEnd + 1e-9; v += yStep) parts.push(`<path d="M${r2(X(0))} ${r2(Y(v))}H${r2(X(xEnd))}" stroke="${GRID}"/>`);
  }
  for (let v = xStep; v <= xEnd + 1e-9; v += xStep) parts.push(label(X(v), Y(0) + 16, formatNumber(r2(v)), { anchor: "middle", size: 11, fill: MUTED }));
  for (let v = yStep; v <= yEnd + 1e-9; v += yStep) parts.push(label(X(0) - 7, Y(v) + 4, formatNumber(r2(v)), { anchor: "end", size: 11, fill: MUTED }));
  parts.push(label(X(0) - 7, Y(0) + 16, "0", { anchor: "end", size: 11, fill: MUTED }));

  // Each step sampled along its own law; the work (on p–V) shaded under the path when it is asked.
  const path = (i: number) => {
    const a = f.states[i], b = f.states[i + 1], pr = f.processes[i];
    const pts: [number, number][] = [];
    for (let k = 0; k <= 40; k++) {
      const t = k / 40;
      const s = pr === "isochoric" ? next(a, "isochoric", a.T + (b.T - a.T) * t) : next(a, pr, a.V + (b.V - a.V) * t);
      pts.push([s[xq], s[yq]]);
    }
    return pts;
  };
  if (fig.unknown === "work" && axes === "pV") {
    f.processes.forEach((pr, i) => {
      if (pr === "isochoric") return;
      const pts = path(i);
      parts.push(`<path d="M${r2(X(pts[0][0]))} ${r2(Y(0))}${pts.map(([x, y]) => `L${r2(X(x))} ${r2(Y(y))}`).join("")}L${r2(X(pts[pts.length - 1][0]))} ${r2(Y(0))}Z" fill="${CURVES[0]}" fill-opacity="0.15"/>`);
    });
    parts.push(label(X((Math.min(...xs) + Math.max(...xs)) / 2), Y(Math.min(...ys) / 2) + 4, "A = ?", { anchor: "middle", size: 14, fill: CURVES[0] }));
  }
  parts.push(`<path d="M${X(0)} ${r2(Y(0))}H${r2(X(xEnd) + 14)}M${X(0)} ${r2(Y(0))}V${r2(Y(yEnd) - 14)}" stroke="${INK}" stroke-width="1.6"/>`);
  parts.push(`<path d="M${r2(X(xEnd) + 20)} ${r2(Y(0))}l-8 -4v8z" fill="${INK}"/><path d="M${X(0)} ${r2(Y(yEnd) - 20)}l-4 8h8z" fill="${INK}"/>`);
  parts.push(label(X(xEnd) + 20, Y(0) - 8, `${xq}, ${unit[xq]}`, { anchor: "end", size: 12, fill: INK, italic: true }));
  parts.push(label(X(0) + 8, Y(yEnd) - 10, `${yq}, ${unit[yq]}`, { size: 12, fill: INK, italic: true }));

  f.processes.forEach((_, i) => {
    const pts = path(i);
    parts.push(`<path d="${pts.map(([x, y], k) => `${k ? "L" : "M"}${r2(X(x))} ${r2(Y(y))}`).join("")}" fill="none" stroke="${CURVES[1]}" stroke-width="2.6"/>`);
    // An arrowhead half way, the way the gas goes.
    const [x1, y1] = pts[19], [x2, y2] = pts[21];
    const ang = Math.atan2(Y(y2) - Y(y1), X(x2) - X(x1)), mx = X(pts[20][0]), my = Y(pts[20][1]);
    parts.push(`<path d="M${r2(mx + 8 * Math.cos(ang))} ${r2(my + 8 * Math.sin(ang))}L${r2(mx - 6 * Math.cos(ang) - 5 * Math.sin(ang))} ${r2(my - 6 * Math.sin(ang) + 5 * Math.cos(ang))}L${r2(mx - 6 * Math.cos(ang) + 5 * Math.sin(ang))} ${r2(my - 6 * Math.sin(ang) - 5 * Math.cos(ang))}Z" fill="${CURVES[1]}"/>`);
  });
  const m = /^([pVT])([1-4])$/.exec(fig.unknown ?? "");
  f.states.forEach((s, i) => {
    const x = X(s[xq]), y = Y(s[yq]);
    if (fig.show?.values) parts.push(`<path d="M${r2(x)} ${r2(Y(0))}V${r2(y)}H${r2(X(0))}" fill="none" stroke="${MUTED}" stroke-dasharray="3 3"/>`);
    // A cycle back to an earlier state keeps that state's number.
    const same = f.states.findIndex((o) => Math.abs(o.p - s.p) < 1e-6 * s.p && Math.abs(o.V - s.V) < 1e-6 * s.V);
    parts.push(`<circle cx="${r2(x)}" cy="${r2(y)}" r="4" fill="${CURVES[1]}"/>`);
    if (same === i) parts.push(label(x + 8, y - 8, String(i + 1), { size: 14, fill: INK }));
    if (m && Number(m[2]) === i + 1) parts.push(label(x + 8, y + 18, `${m[1]}_${i + 1} = ?`, { size: 13, fill: CURVES[1] }));
  });
  const alt = fig.alt ?? `A gas through ${f.states.length} states on ${axes} axes: ${f.processes.join(", ")}`;
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}

