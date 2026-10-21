import type { Rendered, WaveFigure } from "./types";
import { CURVES, FONT, GRID, INK, MUTED, esc, formatNumber, label, r2, svgDocument } from "./svg";
import { unitsFor } from "./units";

/**
 * A wave as physics books draw it: a transverse wave as a sine curve over a
 * grid, against distance (its wavelength λ, crest to crest) or against time
 * (its period T), the amplitude A from the axis to a crest; a longitudinal
 * wave as a row of coils bunched into compressions and spread into
 * rarefactions, λ from one compression to the next. What the student finds
 * (`unknown`) is written "?"; waveFacts gives it, as the backend checks it
 * (App\Support\Waves).
 */

export const WAVE_LIMITS = { length: [0.001, 10000], period: [0.0001, 10000], amplitude: [0.0001, 1000], cycles: [1, 4] } as const;

const clamp = (n: unknown, lo: number, hi: number, fallback: number) => (typeof n === "number" && Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback);
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);

export type WaveFacts = { length: number; period: number | null; amplitude: number; frequency: number | null; speed: number | null; value: number | null };

/** The wave's numbers: λ, T (when given), A, and what follows, f = 1/T and v = λ/T; the unknown's value. */
export function waveFacts(fig: WaveFigure): WaveFacts {
  const length = clamp(fig.length, WAVE_LIMITS.length[0], WAVE_LIMITS.length[1], 2);
  const period = typeof fig.period === "number" && fig.period > 0 ? clamp(fig.period, WAVE_LIMITS.period[0], WAVE_LIMITS.period[1], 1) : null;
  const amplitude = clamp(fig.amplitude, WAVE_LIMITS.amplitude[0], WAVE_LIMITS.amplitude[1], 0.5);
  const frequency = period ? 1 / period : null;
  const speed = period ? length / period : null;
  const all: Record<string, number | null> = { lambda: length, T: period, A: amplitude, f: frequency, v: speed };
  return { length, period, amplitude, frequency, speed, value: all[fig.unknown ?? ""] ?? null };
}

export function renderWave(fig: WaveFigure): Rendered {
  const w = waveFacts(fig);
  const U = unitsFor(fig.lang);
  const values = !!fig.show?.values;
  const unknown = fig.unknown ?? "";
  const names = fig.labels ?? {};
  const cm = fig.cm ?? false;
  const len = (v: number) => (cm ? `${num(v * 100)} ${U.cm}` : `${num(v)} ${U.m}`);
  const say = (key: string, book: string, text: string) => {
    const name = names[key]?.trim() || book;
    return unknown === key ? `${name} = ?` : values ? `${name} = ${text}` : name;
  };
  const italic = (key: string) => !values && unknown !== key;
  const shown = (key: string) => fig.show?.dims !== false || unknown === key;
  const cycles = Math.round(clamp(fig.cycles, WAVE_LIMITS.cycles[0], WAVE_LIMITS.cycles[1], 2));
  const byTime = fig.axis === "t" && fig.wave !== "longitudinal";
  // Along the axis: λ against distance, T against time.
  const span = byTime ? (w.period ?? 1) : w.length;
  const axisName = byTime ? `t, ${U.s}` : `x, ${cm ? U.cm : U.m}`;
  const tick = (v: number) => formatNumber(Math.round((byTime ? v : cm ? v * 100 : v) * 1000) / 1000);

  // Room at the right for A's measure, beside the wave's end.
  const W = 480, padL = 54, padR = fig.wave !== "longitudinal" && shown("A") ? 104 : 44, padT = 46, plotW = W - padL - padR;
  const parts: string[] = [];
  const X = (u: number) => padL + (u / (span * cycles)) * plotW;
  // The quantities a question gives with the wave, written above it: T and v when not drawn on the axis.
  const notes: string[] = [];
  if (!byTime && (w.period !== null || unknown === "T")) notes.push(say("T", "T", `${num(w.period ?? 0)} ${U.s}`));
  if (unknown === "f" || (values && w.frequency !== null && unknown !== "T")) notes.push(say("f", "f", `${num(w.frequency ?? 0)} ${U.hz}`));
  if (unknown === "v" || (values && w.speed !== null)) notes.push(say("v", "v", `${num(w.speed ?? 0)} ${U.ms}`));
  notes.forEach((n, i) => parts.push(label(W - padR, 18 + i * 18, n, { anchor: "end", size: 13, fill: INK, italic: false })));
  const top = padT + Math.max(0, notes.length - 1) * 18;

  if (fig.wave === "longitudinal") {
    // Coils bunched where the medium is squeezed, spread where it is stretched: x + a·sin moves each coil.
    const H = top + 150, mid = top + 50;
    // Each coil moved by up to 0.12 λ: bunched clearly, never crossing its neighbours (that needs under λ/2π).
    const n = 18 * cycles, squeeze = span * 0.12;
    for (let i = 0; i <= n; i++) {
      const u0 = (i / n) * span * cycles;
      const u = u0 - squeeze * Math.sin((2 * Math.PI * u0) / span);
      parts.push(`<path d="M${r2(X(u))} ${mid - 34}V${mid + 34}" stroke="${CURVES[0]}" stroke-width="2"/>`);
    }
    parts.push(`<path d="M${padL - 6} ${mid - 40}H${W - padR + 6}M${padL - 6} ${mid + 40}H${W - padR + 6}" stroke="${MUTED}" stroke-width="1" stroke-dasharray="4 4"/>`);
    // λ from one compression's middle to the next.
    if (shown("lambda")) {
      const y = mid + 58, a = X(0), b = X(span);
      parts.push(`<path d="M${r2(a)} ${y - 5}V${y + 5}M${r2(b)} ${y - 5}V${y + 5}M${r2(a)} ${y}H${r2(b)}" stroke="${INK}" stroke-width="1.3"/>`);
      parts.push(label((a + b) / 2, y + 18, say("lambda", "λ", len(w.length)), { anchor: "middle", size: 13, fill: INK, italic: italic("lambda") }));
    }
    const alt = fig.alt ?? `A longitudinal wave, wavelength ${num(w.length)} m`;
    return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
  }

  // A transverse wave: the curve over a grid of quarter waves, its axis through the middle.
  const plotH = 180, H = top + plotH + 70;
  const Y = (v: number) => top + plotH / 2 - (v / (w.amplitude * 1.35)) * (plotH / 2);
  const quarters = cycles * 4;
  if (fig.show?.grid !== false) {
    for (let i = 1; i <= quarters; i++) parts.push(`<path d="M${r2(X((i * span) / 4))} ${r2(Y(w.amplitude * 1.35))}V${r2(Y(-w.amplitude * 1.35))}" stroke="${GRID}"/>`);
    for (const v of [w.amplitude, -w.amplitude]) parts.push(`<path d="M${padL} ${r2(Y(v))}H${r2(X(span * cycles))}" stroke="${GRID}"/>`);
  }
  const yMid = Y(0);
  parts.push(`<path d="M${padL} ${r2(Y(w.amplitude * 1.35))}V${r2(Y(-w.amplitude * 1.35))}M${padL} ${r2(yMid)}H${r2(X(span * cycles) + 16)}" stroke="${INK}" stroke-width="1.5"/>`);
  parts.push(`<path d="M${r2(X(span * cycles) + 22)} ${r2(yMid)}l-8 -4v8z" fill="${INK}"/><path d="M${padL} ${r2(Y(w.amplitude * 1.35) - 6)}l-4 8h8z" fill="${INK}"/>`);
  parts.push(label(X(span * cycles) + 22, yMid - 8, axisName, { anchor: "end", size: 12, fill: INK, italic: true }));
  parts.push(label(padL + 8, Y(w.amplitude * 1.35) - 4, cm ? `y, ${U.cm}` : `y, ${U.m}`, { size: 12, fill: INK, italic: true }));
  // Numbers on the axis every half wave, and ±A on the upright one.
  // Under the plot, where the curve never reaches.
  for (let i = 1; i <= cycles * 2; i++) parts.push(label(X((i * span) / 2), Y(-w.amplitude * 1.35) + 14, tick((i * span) / 2), { anchor: "middle", size: 11, fill: MUTED }));
  for (const v of [w.amplitude, -w.amplitude]) parts.push(label(padL - 6, Y(v) + 4, formatNumber(Math.round((cm ? v * 100 : v) * 1000) / 1000), { anchor: "end", size: 11, fill: MUTED }));
  let d = "";
  for (let i = 0; i <= 120 * cycles; i++) {
    const u = (i / (120 * cycles)) * span * cycles;
    d += `${i ? "L" : "M"}${r2(X(u))} ${r2(Y(w.amplitude * Math.sin((2 * Math.PI * u) / span)))}`;
  }
  parts.push(`<path d="${d}" fill="none" stroke="${CURVES[0]}" stroke-width="2.6"/>`);

  // λ (or T) crest to crest above the wave; A from the axis up to the first crest.
  const key = byTime ? "T" : "lambda";
  if (shown(key)) {
    const a = X(span / 4), b = X(span / 4 + span), y = Y(w.amplitude) - 16;
    parts.push(`<path d="M${r2(a)} ${r2(y - 5)}V${r2(y + 5)}M${r2(b)} ${r2(y - 5)}V${r2(y + 5)}M${r2(a)} ${r2(y)}H${r2(b)}" stroke="${INK}" stroke-width="1.3"/>`);
    parts.push(`<path d="M${r2(a)} ${r2(y + 5)}V${r2(Y(w.amplitude))}M${r2(b)} ${r2(y + 5)}V${r2(Y(w.amplitude))}" stroke="${MUTED}" stroke-dasharray="3 3"/>`);
    parts.push(label((a + b) / 2, y - 6, byTime ? say("T", "T", `${num(w.period ?? 1)} ${U.s}`) : say("lambda", "λ", len(w.length)), { anchor: "middle", size: 13, fill: INK, italic: italic(key) }));
  }
  if (shown("A")) {
    // A beside the wave's end, from the axis up to the last crest's height.
    const ax = X(span * cycles) + 34, crest = X(span * cycles - (span * 3) / 4);
    parts.push(`<path d="M${r2(crest)} ${r2(Y(w.amplitude))}H${r2(ax + 4)}" stroke="${MUTED}" stroke-dasharray="3 3"/>`);
    parts.push(`<path d="M${r2(ax - 4)} ${r2(Y(0))}H${r2(ax + 4)}M${r2(ax - 4)} ${r2(Y(w.amplitude))}H${r2(ax + 4)}M${r2(ax)} ${r2(Y(0))}V${r2(Y(w.amplitude))}" stroke="${INK}" stroke-width="1.3"/>`);
    parts.push(label(ax + 7, (Y(0) + Y(w.amplitude)) / 2 + 5, say("A", "A", len(w.amplitude)), { size: 13, fill: INK, italic: italic("A") }));
  }
  const alt = fig.alt ?? `A transverse wave, ${byTime ? `period ${num(w.period ?? 1)} s` : `wavelength ${num(w.length)} m`}, amplitude ${num(w.amplitude)} m`;
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
