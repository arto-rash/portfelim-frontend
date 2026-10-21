import type { InstrumentFigure, InstrumentType, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, formatNumber, label, r2, svgDocument } from "./svg";
import { unitsFor, type Units } from "./units";

/**
 * Measuring instruments as physics books draw them, each with a real scale —
 * numbered every `step`, `minor` divisions between — and what it shows: a
 * measuring cylinder's liquid (read at the meniscus), a dynamometer's
 * pointer, a thermometer's column, an ammeter's or voltmeter's needle, an
 * object against a ruler, a stopwatch's hand. "What does it show" and "what
 * is its scale division" (step / minor) are its questions; instrumentFacts
 * gives both, as the backend checks them (App\Support\Instruments).
 */

/** Each instrument's usual scale: from, to, numbered every, divisions between. */
export const INSTRUMENT_SCALES: Record<InstrumentType, [number, number, number, number]> = {
  cylinder: [0, 100, 20, 4],
  dynamometer: [0, 5, 1, 5],
  thermometer: [-20, 50, 10, 5],
  ammeter: [0, 3, 1, 5],
  voltmeter: [0, 6, 2, 4],
  ruler: [0, 10, 1, 10],
  stopwatch: [0, 60, 5, 5],
};

export const instrumentUnit = (kind: InstrumentType, U: Units) =>
  ({ cylinder: U.ml, dynamometer: U.N, thermometer: "°C", ammeter: U.A, voltmeter: U.V, ruler: U.cm, stopwatch: U.s })[kind];

const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);

export type InstrumentFacts = { kind: InstrumentType; min: number; max: number; step: number; minor: number; division: number; value: number; start: number; length: number; answer: number | null };

export function instrumentFacts(fig: InstrumentFigure): InstrumentFacts {
  const kind: InstrumentType = fig.instrument in INSTRUMENT_SCALES ? fig.instrument : "cylinder";
  const [dMin, dMax, dStep, dMinor] = INSTRUMENT_SCALES[kind];
  const min = Number.isFinite(fig.min) ? fig.min! : dMin;
  const max = Number.isFinite(fig.max) && fig.max! > min ? fig.max! : Math.max(dMax, min + dStep);
  const step = Number.isFinite(fig.step) && fig.step! > 0 && fig.step! <= max - min ? fig.step! : dStep;
  const minor = Math.max(1, Math.min(10, Math.round(fig.minor ?? dMinor)));
  const division = step / minor;
  // A ruler measures from where the object starts.
  const start = kind === "ruler" ? Math.max(min, Math.min(max, fig.start ?? 0)) : 0;
  const value = Math.max(min, Math.min(max, Number.isFinite(fig.value) ? fig.value : (min + max) / 2));
  const length = kind === "ruler" ? value - start : value;
  const answer = fig.unknown === "division" ? division : fig.unknown === "reading" ? length : null;
  return { kind, min, max, step, minor, division, value, start, length, answer };
}

/** Ticks along a scale: every division, the numbered ones longer. */
function ticks(f: InstrumentFacts, place: (v: number, major: boolean) => void) {
  const n = Math.round((f.max - f.min) / f.division);
  for (let i = 0; i <= n; i++) place(f.min + i * f.division, i % f.minor === 0);
}

export function renderInstrument(fig: InstrumentFigure): Rendered {
  const f = instrumentFacts(fig);
  const U = unitsFor(fig.lang);
  const unit = instrumentUnit(f.kind, U);
  const parts: string[] = [];
  let W = 260, H = 340;

  if (f.kind === "cylinder" || f.kind === "thermometer" || f.kind === "dynamometer") {
    // An upright scale: the cylinder's glass, the thermometer's tube and bulb, the dynamometer's body and pointer.
    const top = 40, bottom = f.kind === "thermometer" ? 270 : 290, cx = 120;
    const Y = (v: number) => bottom - ((v - f.min) / (f.max - f.min)) * (bottom - top);
    if (f.kind === "cylinder") {
      // The meniscus: the liquid curves down in the middle, its lowest point at the reading.
      const y = Y(f.value), men = `M${cx - 34} ${r2(y - 4)}Q${cx} ${r2(y + 4)} ${cx + 34} ${r2(y - 4)}`;
      parts.push(`<path d="${men}V${bottom}H${cx - 34}Z" fill="#bfdbfe"/>`, `<path d="${men}" fill="none" stroke="${CURVES[0]}" stroke-width="1.6"/>`);
      parts.push(`<path d="M${cx - 34} ${top - 14}V${bottom}H${cx + 34}V${top - 14}M${cx - 50} ${bottom}H${cx + 50}" fill="none" stroke="${INK}" stroke-width="2.2"/>`);
      ticks(f, (v, major) => {
        parts.push(`<path d="M${cx - 34} ${r2(Y(v))}h${major ? 16 : 9}" stroke="${INK}" stroke-width="1"/>`);
        if (major && v > f.min) parts.push(label(cx - 40, Y(v) + 4, num(v), { anchor: "end", size: 11, fill: INK }));
      });
    } else if (f.kind === "thermometer") {
      parts.push(`<rect x="${cx - 9}" y="${top - 14}" width="18" height="${bottom - top + 30}" rx="9" fill="#ffffff" stroke="${INK}" stroke-width="1.8"/>`);
      parts.push(`<circle cx="${cx}" cy="${bottom + 28}" r="16" fill="${CURVES[1]}" stroke="${INK}" stroke-width="1.8"/>`);
      parts.push(`<rect x="${cx - 4}" y="${r2(Y(f.value))}" width="8" height="${r2(bottom + 20 - Y(f.value))}" fill="${CURVES[1]}"/>`);
      ticks(f, (v, major) => {
        parts.push(`<path d="M${cx + 12} ${r2(Y(v))}h${major ? 14 : 8}" stroke="${INK}" stroke-width="1"/>`);
        if (major) parts.push(label(cx + 30, Y(v) + 4, num(v), { size: 11, fill: INK }));
      });
      H = bottom + 60;
    } else {
      parts.push(`<path d="M${cx - 40} 16H${cx + 40}" stroke="${INK}" stroke-width="2"/><path d="M${cx} 16V${top - 10}" stroke="${INK}" stroke-width="1.6"/>`);
      parts.push(`<rect x="${cx - 26}" y="${top - 10}" width="52" height="${bottom - top + 24}" rx="5" fill="#f8fafc" stroke="${INK}" stroke-width="1.8"/>`);
      ticks(f, (v, major) => {
        parts.push(`<path d="M${cx - 26} ${r2(Y(v))}h${major ? 14 : 8}" stroke="${INK}" stroke-width="1"/>`);
        if (major) parts.push(label(cx + 4, Y(v) + 4, num(v), { size: 11, fill: INK }));
      });
      // The pointer at the reading, the spring above it, the hook and its load below.
      parts.push(`<path d="M${cx - 22} ${r2(Y(f.value))}H${cx + 22}" stroke="${CURVES[1]}" stroke-width="2.6"/>`);
      parts.push(`<path d="M${cx} ${bottom + 14}V${bottom + 30}" stroke="${INK}" stroke-width="1.6"/><rect x="${cx - 20}" y="${bottom + 30}" width="40" height="28" fill="#9ca3af" stroke="${INK}" stroke-width="1.4"/>`);
      H = bottom + 70;
    }
    // The scale's unit on the instrument, as it is printed there.
    parts.push(label(f.kind === "dynamometer" ? cx + 34 : cx, f.kind === "dynamometer" ? top + 4 : top - 22, unit, { anchor: f.kind === "dynamometer" ? "start" : "middle", size: 12, fill: MUTED }));
  } else if (f.kind === "ammeter" || f.kind === "voltmeter") {
    // A dial: the scale on an arc of 100°, the needle at the reading, the letter under it.
    W = 300; H = 220;
    const cx = 150, cy = 170, R = 110, a0 = (-140 * Math.PI) / 180, a1 = (-40 * Math.PI) / 180;
    const A = (v: number) => a0 + ((v - f.min) / (f.max - f.min)) * (a1 - a0);
    parts.push(`<rect x="20" y="20" width="260" height="190" rx="14" fill="#f8fafc" stroke="${INK}" stroke-width="1.8"/>`);
    parts.push(`<path d="M${r2(cx + R * Math.cos(a0))} ${r2(cy + R * Math.sin(a0))}A${R} ${R} 0 0 1 ${r2(cx + R * Math.cos(a1))} ${r2(cy + R * Math.sin(a1))}" fill="none" stroke="${INK}" stroke-width="1.4"/>`);
    ticks(f, (v, major) => {
      const a = A(v), l = major ? 12 : 7;
      parts.push(`<path d="M${r2(cx + R * Math.cos(a))} ${r2(cy + R * Math.sin(a))}L${r2(cx + (R - l) * Math.cos(a))} ${r2(cy + (R - l) * Math.sin(a))}" stroke="${INK}" stroke-width="1"/>`);
      if (major) parts.push(label(cx + (R + 14) * Math.cos(a), cy + (R + 14) * Math.sin(a) + 4, num(v), { anchor: "middle", size: 11, fill: INK }));
    });
    const a = A(f.value);
    parts.push(`<path d="M${cx} ${cy}L${r2(cx + (R - 6) * Math.cos(a))} ${r2(cy + (R - 6) * Math.sin(a))}" stroke="${CURVES[1]}" stroke-width="2.2"/>`, `<circle cx="${cx}" cy="${cy}" r="6" fill="${INK}"/>`);
    parts.push(label(cx, cy + 32, f.kind === "ammeter" ? "A" : "V", { anchor: "middle", size: 20, fill: INK }));
  } else if (f.kind === "ruler") {
    // A ruler along the bottom, an object lying on it from `start`.
    W = 460; H = 160;
    const x0 = 30, x1 = 430, y = 90;
    const X = (v: number) => x0 + ((v - f.min) / (f.max - f.min)) * (x1 - x0);
    parts.push(`<rect x="${r2(X(f.start))}" y="${y - 40}" width="${r2(X(f.value) - X(f.start))}" height="34" rx="4" fill="#fcd34d" stroke="${INK}" stroke-width="1.6"/>`);
    parts.push(`<rect x="${x0 - 12}" y="${y}" width="${x1 - x0 + 24}" height="46" fill="#fef9c3" stroke="${INK}" stroke-width="1.6"/>`);
    ticks(f, (v, major) => {
      const half = !major && f.minor % 2 === 0 && Math.round((v - f.min) / f.division) % (f.minor / 2) === 0;
      parts.push(`<path d="M${r2(X(v))} ${y}v${major ? 16 : half ? 11 : 7}" stroke="${INK}" stroke-width="1"/>`);
      if (major) parts.push(label(X(v), y + 30, num(v), { anchor: "middle", size: 11, fill: INK }));
    });
    parts.push(label(x1 + 6, y + 42, unit, { anchor: "end", size: 11, fill: MUTED }));
  } else {
    // A stopwatch: a dial of 60 s, the hand at the reading.
    W = 260; H = 280;
    const cx = 130, cy = 150, R = 100, A = (v: number) => -Math.PI / 2 + (2 * Math.PI * (v - f.min)) / (f.max - f.min);
    parts.push(`<rect x="${cx - 10}" y="${cy - R - 30}" width="20" height="16" rx="3" fill="${INK}"/><circle cx="${cx}" cy="${cy}" r="${R + 10}" fill="#ffffff" stroke="${INK}" stroke-width="3"/>`);
    ticks(f, (v, major) => {
      if (v >= f.max - 1e-9) return;
      const a = A(v), l = major ? 12 : 6;
      parts.push(`<path d="M${r2(cx + R * Math.cos(a))} ${r2(cy + R * Math.sin(a))}L${r2(cx + (R - l) * Math.cos(a))} ${r2(cy + (R - l) * Math.sin(a))}" stroke="${INK}" stroke-width="${major ? 1.6 : 1}"/>`);
      if (major) parts.push(label(cx + (R - 24) * Math.cos(a), cy + (R - 24) * Math.sin(a) + 4, num(v), { anchor: "middle", size: 11, fill: INK }));
    });
    const a = A(f.value);
    parts.push(`<path d="M${cx} ${cy}L${r2(cx + (R - 8) * Math.cos(a))} ${r2(cy + (R - 8) * Math.sin(a))}" stroke="${CURVES[1]}" stroke-width="2.4"/>`, `<circle cx="${cx}" cy="${cy}" r="5" fill="${INK}"/>`);
    parts.push(label(cx, cy + 40, unit, { anchor: "middle", size: 12, fill: MUTED }));
  }
  const alt = fig.alt ?? `A ${f.kind} showing ${num(f.length)} ${unit}`;
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
