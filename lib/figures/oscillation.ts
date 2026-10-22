import type { OscillationFigure, Rendered } from "./types";
import { CURVES, FONT, GRID, INK, MUTED, esc, formatNumber, label, niceStep, r2, svgDocument } from "./svg";
import { artDefs } from "./art";
import { unitsFor } from "./units";

/**
 * An oscillator as physics books draw it: a pendulum swinging between its
 * two extremes, or a mass on a spring sliding between −A and +A, with its
 * x–t graph beside it (a cosine, the period T marked crest to crest). Its
 * period is 2π√(l/g), or 2π√(m/k). oscillationFacts gives it, as the
 * backend checks answers (App\Support\Oscillation).
 */

const clamp = (n: unknown, lo: number, hi: number, fallback: number) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.max(lo, Math.min(hi, n)) : fallback);
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);

export type OscillationFacts = { setup: "pendulum" | "spring"; length: number; mass: number; k: number; amplitude: number; g: number; T: number; f: number; value: number | null };

export function oscillationFacts(fig: OscillationFigure): OscillationFacts {
  const g = fig.g === 9.8 ? 9.8 : 10;
  const length = clamp(fig.length, 0.001, 1000, 1), mass = clamp(fig.mass, 0.001, 1e5, 0.4), k = clamp(fig.k, 0.01, 1e7, 40);
  const amplitude = clamp(fig.amplitude, 0.0001, 100, 0.05);
  const setup = fig.setup === "spring" ? "spring" : "pendulum";
  const T = setup === "pendulum" ? 2 * Math.PI * Math.sqrt(length / g) : 2 * Math.PI * Math.sqrt(mass / k);
  const all: Record<string, number> = { T, f: 1 / T, l: length, m: mass, k, A: amplitude };
  return { setup, length, mass, k, amplitude, g, T, f: 1 / T, value: all[fig.unknown ?? ""] ?? null };
}

export function renderOscillation(fig: OscillationFigure): Rendered {
  const f = oscillationFacts(fig);
  const U = unitsFor(fig.lang);
  const values = !!fig.show?.values, unknown = fig.unknown ?? "";
  const say = (key: string, book: string, text: string) => (unknown === key ? `${book} = ?` : values ? `${book} = ${text}` : book);
  const it = (key: string) => !values && unknown !== key;
  const len = (v: number) => (fig.cm ? `${num(v * 100)} ${U.cm}` : `${num(v)} ${U.m}`);
  const graph = fig.show?.graph !== false;
  const W = graph ? 540 : 240, H = 260, parts: string[] = [];

  if (f.setup === "pendulum") {
    // The thread from its hook, the bob at one extreme, the other extreme and the middle faint.
    const px = 120, py = 30, L = 170, a = (22 * Math.PI) / 180;
    let hatch = `M${px - 50} ${py}H${px + 50}`;
    for (let x = px - 46; x <= px + 50; x += 10) hatch += `M${x} ${py}l-7 -7`;
    parts.push(`<path d="${hatch}" stroke="${INK}" stroke-width="1.6"/>`);
    parts.push(`<path d="M${px} ${py}V${py + L + 16}" stroke="${MUTED}" stroke-dasharray="4 4"/>`);
    for (const [s, faint] of [[-1, true], [0, true], [1, false]] as const) {
      const bx = px + s * L * Math.sin(a), by = py + L * Math.cos(s * a);
      parts.push(`<path d="M${px} ${py}L${r2(bx)} ${r2(by)}" stroke="${faint ? "#cbd5e1" : INK}" stroke-width="1.6"/>`);
      parts.push(`<circle cx="${r2(bx)}" cy="${r2(by)}" r="11" fill="${faint ? "#ffffff" : "url(#art-ballBlue)"}" stroke="${faint ? "#cbd5e1" : INK}" stroke-width="1.6"${faint ? ' stroke-dasharray="3 2"' : ""}/>`);
    }
    parts.push(label(px + (L / 2) * Math.sin(a) + 10, py + (L / 2) * Math.cos(a), say("l", "l", len(f.length)), { size: 13, fill: INK, italic: it("l") }));
    parts.push(`<path d="M${r2(px - L * Math.sin(a))} ${r2(py + L * Math.cos(a) + 22)}H${r2(px)}" stroke="${INK}" stroke-width="1.2"/>`);
    parts.push(label(px - (L * Math.sin(a)) / 2, py + L * Math.cos(a) + 38, say("A", "A", len(f.amplitude)), { anchor: "middle", size: 12, fill: INK, italic: it("A") }));
  } else {
    // A wall, the spring, the block at +A; its middle and both extremes marked on the floor.
    const wall = 20, floor = 160, eq = 140, A = 50;
    let hatch = `M${wall} 90V${floor}H220`;
    for (let y = 94; y <= floor; y += 10) hatch += `M${wall} ${y}l-7 7`;
    parts.push(`<path d="${hatch}" fill="none" stroke="${INK}" stroke-width="1.6"/>`);
    const bx = eq + A, coilEnd = bx - 22;
    let d = `M${wall} 130H${wall + 10}`;
    const turns = 9, step = (coilEnd - wall - 20) / (turns * 2);
    for (let i = 0; i < turns * 2; i++) d += `L${r2(wall + 10 + step * (i + 0.5))} ${i % 2 ? 140 : 120}`;
    d += `L${r2(coilEnd - 10)} 130H${coilEnd}`;
    parts.push(`<path d="${d}" fill="none" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`);
    parts.push(`<rect x="${coilEnd}" y="110" width="44" height="40" fill="${CURVES[0]}" stroke="${INK}" stroke-width="1.6"/>`);
    parts.push(label(coilEnd + 22, 102, say("m", "m", `${num(f.mass)} ${U.kg}`), { anchor: "middle", size: 12, fill: INK, italic: it("m") }));
    for (const [x, t] of [[eq - A, "−A"], [eq, "0"], [eq + A, "A"]] as const) parts.push(`<path d="M${x} ${floor}v8" stroke="${INK}"/>`, label(x, floor + 22, t, { anchor: "middle", size: 12, fill: INK, italic: t !== "0" }));
    parts.push(label(75, 108, say("k", "k", `${num(f.k)} ${U.k}`), { anchor: "middle", size: 13, fill: INK, italic: it("k") }));
    if (unknown === "A" || values) parts.push(label(eq + A / 2, floor + 42, say("A", "A", len(f.amplitude)), { anchor: "middle", size: 12, fill: INK, italic: it("A") }));
  }

  // The x–t graph: a cosine from +A, T marked crest to crest.
  if (graph) {
    const gx = 260, gy = 40, gw = 250, gh = 170, mid = gy + gh / 2, cycles = Math.max(1, Math.min(3, Math.round(fig.cycles ?? 2)));
    const X = (t: number) => gx + (t / (f.T * cycles)) * gw, Y = (x: number) => mid - (x / f.amplitude) * (gh / 2 - 14);
    // The time axis in round numbers (0.5, 1, 1.5 s…), so the period can be read off it where it is given;
    // where the period (or the frequency) is asked, no numbers on it: they would give the answer away.
    const span = f.T * cycles, step = niceStep(span, 6);
    const hide = (unknown === "T" || unknown === "f") && !values;
    for (let t = step; t < span - 1e-9; t += step) {
      parts.push(`<path d="M${r2(X(t))} ${gy}V${gy + gh}" stroke="${GRID}"/>`);
      if (!hide) parts.push(label(X(t), gy + gh + 14, num(t), { anchor: "middle", size: 10, fill: MUTED }));
    }
    parts.push(`<path d="M${gx} ${gy + gh}V${gy - 8}M${gx} ${mid}H${gx + gw + 14}" stroke="${INK}" stroke-width="1.5"/>`, `<path d="M${gx + gw + 20} ${mid}l-8 -4v8z" fill="${INK}"/><path d="M${gx} ${gy - 14}l-4 8h8z" fill="${INK}"/>`);
    parts.push(label(gx + gw + 20, mid + 18, `t, ${U.s}`, { anchor: "end", size: 12, fill: INK, italic: true }), label(gx + 8, gy - 4, `x, ${fig.cm ? U.cm : U.m}`, { size: 12, fill: INK, italic: true }));
    let d = "";
    for (let i = 0; i <= 160 * cycles; i++) {
      const t = (i / (160 * cycles)) * f.T * cycles;
      d += `${i ? "L" : "M"}${r2(X(t))} ${r2(Y(f.amplitude * Math.cos((2 * Math.PI * t) / f.T)))}`;
    }
    parts.push(`<path d="${d}" fill="none" stroke="${CURVES[1]}" stroke-width="2.4"/>`);
    const y = Y(f.amplitude) - 10;
    parts.push(`<path d="M${X(0)} ${r2(y - 4)}v8M${r2(X(f.T))} ${r2(y - 4)}v8M${X(0)} ${r2(y)}H${r2(X(f.T))}" stroke="${INK}" stroke-width="1.2"/>`);
    parts.push(label((X(0) + X(f.T)) / 2, y - 6, say("T", "T", `${num(f.T)} ${U.s}`), { anchor: "middle", size: 13, fill: INK, italic: it("T") }));
    parts.push(label(gx - 6, Y(f.amplitude) + 4, values ? num(fig.cm ? f.amplitude * 100 : f.amplitude) : "A", { anchor: "end", size: 11, fill: MUTED, italic: !values }));
    if (unknown === "f") parts.push(label(gx + gw, gy + gh + 22, "ν = ?", { anchor: "end", size: 13, fill: INK }));
  } else if (unknown === "T" || unknown === "f") {
    parts.push(label(W - 10, 24, unknown === "T" ? "T = ?" : "ν = ?", { anchor: "end", size: 13, fill: INK }));
  }
  const alt = fig.alt ?? (f.setup === "pendulum" ? `A pendulum ${num(f.length)} m long` : `A ${num(f.mass)} kg mass on a ${num(f.k)} N/m spring`);
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${artDefs("ballBlue", "metalv")}${parts.join("")}</g>`, alt), width: W, height: H };
}
