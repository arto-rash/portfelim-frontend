import type { NucleusFigure, Rendered } from "./types";
import { CURVES, FONT, GRID, INK, MUTED, esc, formatNumber, label, niceStep, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { element } from "./elements";
import { unitsFor } from "./units";

/**
 * The atom and its nucleus as physics books draw them: an atom's energy
 * levels with the photons its electron gives off falling between them (or
 * takes in rising), E = |Eₖ − Eₙ|; a half-life curve, N = N₀·2^(−t/T), the
 * halvings marked; a decay chain, α taking 4 from A and 2 from Z, β adding 1
 * to Z. nucleusFacts gives the numbers, as the backend checks answers
 * (App\Support\Nucleus).
 */

const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);
export const HYDROGEN = [-13.6, -3.4, -1.51, -0.85];

export type NucleusFacts = {
  setup: "levels" | "decay" | "chain";
  levels: number[];
  transitions: { from: number; to: number; energy: number }[];
  n0: number;
  half: number;
  left: number;
  chain: { z: number; a: number; symbol: string }[];
  value: number | null;
};

export function nucleusFacts(fig: NucleusFigure): NucleusFacts {
  const levels = (Array.isArray(fig.levels) && fig.levels.length >= 2 ? fig.levels : HYDROGEN).slice(0, 6).map(Number).sort((a, b) => a - b);
  const transitions = (Array.isArray(fig.transitions) ? fig.transitions : [{ from: 3, to: 2 }])
    .filter((t) => t.from >= 1 && t.to >= 1 && t.from <= levels.length && t.to <= levels.length && t.from !== t.to)
    .slice(0, 4)
    .map((t) => ({ ...t, energy: Math.abs(levels[t.from - 1] - levels[t.to - 1]) }));
  const n0 = typeof fig.n0 === "number" && fig.n0 > 0 ? fig.n0 : 1000;
  const half = typeof fig.half === "number" && fig.half > 0 ? fig.half : 2;
  const at = typeof fig.at === "number" && fig.at >= 0 ? fig.at : half * 2;
  const left = n0 / 2 ** (at / half);
  let z = Math.round(fig.z ?? 92), a = Math.round(fig.a ?? 238);
  const chain = [{ z, a, symbol: element(z)?.symbol ?? "X" }];
  for (const s of (fig.steps ?? ["alpha", "beta"]).slice(0, 5)) {
    if (s === "alpha") [z, a] = [z - 2, a - 4];
    else z += 1;
    chain.push({ z, a, symbol: element(z)?.symbol ?? "X" });
  }
  const last = chain[chain.length - 1];
  const u = fig.unknown ?? "";
  const value = u === "E" ? transitions[0]?.energy ?? null : u === "N" ? left : u === "T" ? half : u === "Z" ? last.z : u === "A" ? last.a : null;
  return { setup: fig.setup === "decay" || fig.setup === "chain" ? fig.setup : "levels", levels, transitions, n0, half, left, chain, value };
}

export function renderNucleus(fig: NucleusFigure): Rendered {
  const f = nucleusFacts(fig);
  const U = unitsFor(fig.lang);
  const values = !!fig.show?.values, unknown = fig.unknown ?? "";
  const parts: string[] = [];
  const W = 460;
  let H = 300;

  if (f.setup === "levels") {
    // Levels spaced by their energy, n counted from the lowest; each transition an arrow, the first one's photon named.
    const top = 40, bottom = 260, lo = f.levels[0], hi = Math.max(0, f.levels[f.levels.length - 1]);
    const Y = (e: number) => bottom - ((e - lo) / (hi - lo || 1)) * (bottom - top);
    parts.push(`<path d="M80 ${r2(Y(hi))}H380" stroke="${MUTED}" stroke-dasharray="5 4"/>`, label(388, Y(hi) + 4, hi === 0 ? `n = ∞, 0 ${U.ev}` : "", { size: 11, fill: MUTED }));
    f.levels.forEach((e, i) => {
      parts.push(`<path d="M80 ${r2(Y(e))}H380" stroke="${INK}" stroke-width="2"/>`);
      parts.push(label(72, Y(e) + 4, `n = ${i + 1}`, { anchor: "end", size: 12, fill: INK }));
      if (values) parts.push(label(388, Y(e) + 4, `${num(e)} ${U.ev}`, { size: 12, fill: INK }));
    });
    f.transitions.forEach((t, i) => {
      const x = 130 + i * 60, from = Y(f.levels[t.from - 1]), to = Y(f.levels[t.to - 1]);
      parts.push(arrow(x, from, x, to, CURVES[i % 2 ? 0 : 1], 2.2));
      if (i === 0) parts.push(label(x + 8, (from + to) / 2 + 4, unknown === "E" ? "E = ?" : values ? `${num(t.energy)} ${U.ev}` : "hν", { size: 13, fill: CURVES[1], italic: !values && unknown !== "E" }));
    });
  } else if (f.setup === "decay") {
    // N against t over four half-lives, each halving marked.
    const padL = 64, padT = 30, gw = 360, gh = 210, tEnd = f.half * 4;
    const X = (t: number) => padL + (t / tEnd) * gw, Y = (n: number) => padT + gh - (n / f.n0) * gh;
    const unit = { s: U.s, min: U.min, h: U.h, d: U.d, y: U.y }[fig.unit ?? "s"] ?? U.s;
    const tStep = niceStep(tEnd, 8);
    for (let t = tStep; t <= tEnd + 1e-9; t += tStep) parts.push(`<path d="M${r2(X(t))} ${padT}V${padT + gh}" stroke="${GRID}"/>`, label(X(t), padT + gh + 16, formatNumber(r2(t)), { anchor: "middle", size: 11, fill: MUTED }));
    for (const k of [1, 2, 4, 8, 16]) parts.push(label(padL - 7, Y(f.n0 / k) + 4, formatNumber(r2(f.n0 / k)), { anchor: "end", size: 11, fill: MUTED }));
    parts.push(`<path d="M${padL} ${padT + gh}V${padT - 12}M${padL} ${padT + gh}H${padL + gw + 14}" stroke="${INK}" stroke-width="1.5"/>`);
    parts.push(label(padL + gw + 14, padT + gh + 32, `t, ${unit}`, { anchor: "end", size: 12, fill: INK, italic: true }), label(padL + 8, padT - 2, "N", { size: 12, fill: INK, italic: true }));
    let d = "";
    for (let i = 0; i <= 200; i++) {
      const t = (i / 200) * tEnd;
      d += `${i ? "L" : "M"}${r2(X(t))} ${r2(Y(f.n0 / 2 ** (t / f.half)))}`;
    }
    parts.push(`<path d="${d}" fill="none" stroke="${CURVES[1]}" stroke-width="2.4"/>`);
    if (unknown !== "T") for (const k of [1, 2, 3]) parts.push(`<path d="M${r2(X(k * f.half))} ${r2(Y(0))}V${r2(Y(f.n0 / 2 ** k))}H${padL}" fill="none" stroke="${MUTED}" stroke-dasharray="3 3"/>`);
    if (unknown === "N") {
      const at = typeof fig.at === "number" ? fig.at : f.half * 2;
      parts.push(`<circle cx="${r2(X(at))}" cy="${r2(Y(f.left))}" r="4" fill="${CURVES[0]}"/>`, label(X(at) + 8, Y(f.left) - 8, "N = ?", { size: 13, fill: CURVES[0] }));
    }
    if (unknown === "T") parts.push(label(padL + gw, padT + 14, "T = ?", { anchor: "end", size: 13, fill: INK }));
    H = padT + gh + 46;
  } else {
    // A ᴬ_Z X → α → … chain, the last one "?" when it is asked.
    const step = Math.min(110, 400 / f.chain.length), cy = 90;
    f.chain.forEach((n, i) => {
      const x = 40 + i * step, asked = i === f.chain.length - 1 && (unknown === "Z" || unknown === "A");
      parts.push(label(x, cy - 12, asked && unknown === "A" ? "?" : String(n.a), { anchor: "end", size: 11, fill: INK }), label(x, cy + 14, asked && unknown === "Z" ? "?" : String(n.z), { anchor: "end", size: 11, fill: INK }));
      parts.push(label(x + 2, cy + 6, asked ? "X" : n.symbol, { size: 20, fill: INK }));
      if (i < f.chain.length - 1) {
        const kind = (fig.steps ?? ["alpha", "beta"])[i];
        parts.push(arrow(x + 30, cy, x + step - 22, cy, CURVES[kind === "alpha" ? 1 : 0], 2));
        parts.push(label(x + step / 2 + 4, cy - 10, kind === "alpha" ? "α" : "β", { anchor: "middle", size: 15, fill: CURVES[kind === "alpha" ? 1 : 0] }));
      }
    });
    H = 150;
  }
  const alt = fig.alt ?? ({ levels: "An atom's energy levels and transitions", decay: "A radioactive decay curve", chain: "A radioactive decay chain" } as const)[f.setup];
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
