import type { InstrumentFigure, InstrumentType, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, formatNumber, label, r2, svgDocument } from "./svg";
import { unitsFor, type Units } from "./units";
import { artDefs, hangingWeight, hook, shine } from "./art";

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
    const top = 40, bottom = f.kind === "thermometer" ? 270 : 290, cx = 120;
    const Y = (v: number) => bottom - ((v - f.min) / (f.max - f.min)) * (bottom - top);
    if (f.kind === "cylinder") {
      // A glass measuring cylinder: its foot, thick bottom, walls and rim with a spout; the scale printed on the
      // glass; the water inside, its surface seen a little from above, read at the meniscus's lowest point.
      const rx = 32, y0 = top - 16, yb = bottom - 6;
      parts.push(artDefs("glass", "liquid", "surface"));
      parts.push(`<path d="M${cx - 60} ${bottom + 16}L${cx - 46} ${bottom + 2}H${cx + 46}L${cx + 60} ${bottom + 16}Z" fill="url(#art-glass)" stroke="#5b7a8c" stroke-width="1.4"/><path d="M${cx - 60} ${bottom + 16}H${cx + 60}" stroke="#5b7a8c" stroke-width="2"/>`);
      parts.push(`<rect x="${cx - rx}" y="${y0}" width="${2 * rx}" height="${bottom + 2 - y0}" fill="url(#art-glass)"/>`);
      const y = Y(f.value), men = `M${cx - rx + 2} ${r2(y - 5)}Q${cx} ${r2(y + 5)} ${cx + rx - 2} ${r2(y - 5)}`;
      if (y < yb) {
        parts.push(`<path d="${men}V${yb}H${cx - rx + 2}Z" fill="url(#art-liquid)" opacity="0.9"/>`);
        // The surface seen a little from above, its front edge the meniscus: a soft darker edge, not a drawn line.
        parts.push(`<ellipse cx="${cx}" cy="${r2(y - 3)}" rx="${rx - 2}" ry="4" fill="url(#art-surface)" opacity="0.9"/>`, `<path d="${men}" fill="none" stroke="#3b74c4" stroke-width="1" stroke-opacity="0.55"/>`);
      }
      parts.push(`<rect x="${cx - rx}" y="${yb}" width="${2 * rx}" height="8" fill="#b9d3e2" opacity="0.8"/>`);
      // The walls (outer and inner face), the rim and its spout.
      parts.push(`<path d="M${cx - rx} ${y0}V${bottom + 2}M${cx + rx} ${y0}V${bottom + 2}" stroke="#5b7a8c" stroke-width="1.6"/><path d="M${cx - rx + 2.5} ${y0 + 4}V${yb}M${cx + rx - 2.5} ${y0 + 4}V${yb}" stroke="#a9c3d3" stroke-width="1"/>`);
      parts.push(`<path d="M${cx - rx - 2} ${y0}Q${cx - rx - 10} ${y0 - 4} ${cx - rx - 8} ${y0 - 8}" fill="none" stroke="#5b7a8c" stroke-width="1.6"/><ellipse cx="${cx}" cy="${y0}" rx="${rx + 2}" ry="5" fill="#eef6fb" fill-opacity="0.6" stroke="#5b7a8c" stroke-width="1.6"/>`);
      parts.push(shine(cx + rx - 12, y0 + 10, bottom - 14, 4));
      ticks(f, (v, major) => {
        const half = !major && f.minor % 2 === 0 && Math.round((v - f.min) / f.division) % (f.minor / 2) === 0;
        parts.push(`<path d="M${cx - rx + 3} ${r2(Y(v))}h${major ? 22 : half ? 15 : 10}" stroke="${INK}" stroke-width="${major ? 1.3 : 0.9}"/>`);
        // Numbered outside the glass, beside its ticks: never over the water's surface.
        if (major && v > f.min) parts.push(label(cx - rx - 7, Y(v) + 4, num(v), { anchor: "end", size: 11, fill: INK }));
      });
      parts.push(label(cx + rx - 8, bottom - 14, unit, { anchor: "end", size: 11, fill: INK }));
      H = bottom + 30;
    } else if (f.kind === "thermometer") {
      // A glass thermometer on its scale card: one piece of glass, its bulb flowing into the tube; the liquid in
      // the bulb and up a thin capillary to the reading.
      const tw = 7, br = 14, by = bottom + 30, neck = by - Math.sqrt(br * br - tw * tw);
      parts.push(artDefs("glass", "card", "red", "bulb"));
      parts.push(`<rect x="${cx - 26}" y="${top - 34}" width="86" height="${by + br + 14 - (top - 34)}" rx="8" fill="url(#art-card)" stroke="#a8a29e" stroke-width="1.2"/>`);
      parts.push(`<path d="M${cx - tw} ${r2(neck)}V${top - 16}A${tw} ${tw} 0 0 1 ${cx + tw} ${top - 16}V${r2(neck)}A${br} ${br} 0 1 1 ${cx - tw} ${r2(neck)}Z" fill="url(#art-glass)" stroke="#5b7a8c" stroke-width="1.5"/>`);
      parts.push(`<rect x="${cx - 1.6}" y="${top - 14}" width="3.2" height="${r2(neck - top + 16)}" fill="#e7e5e4"/>`);
      parts.push(`<rect x="${cx - 1.8}" y="${r2(Y(f.value))}" width="3.6" height="${r2(by - Y(f.value))}" fill="url(#art-red)"/><circle cx="${cx}" cy="${by}" r="${br - 3.5}" fill="url(#art-bulb)"/>`);
      parts.push(shine(cx - tw + 2, top - 10, neck - 6, 2.5), `<ellipse cx="${cx - 5}" cy="${by - 5}" rx="3" ry="4.5" fill="#ffffff" opacity="0.55"/>`);
      ticks(f, (v, major) => {
        parts.push(`<path d="M${cx + 11} ${r2(Y(v))}h${major ? 13 : 7}" stroke="${INK}" stroke-width="${major ? 1.3 : 0.9}"/>`);
        if (major) parts.push(label(cx + 28, Y(v) + 4, num(v), { size: 11, fill: INK }));
      });
      parts.push(label(cx + 30, top - 18, unit, { size: 12, fill: INK }));
      H = by + br + 26;
    } else {
      // A spring balance: its ring above, a casing with a slot, the spring inside it down to the pointer, the
      // scale beside the slot, the hook and its load below.
      parts.push(artDefs("case", "metal", "metalv"));
      parts.push(`<path d="M${cx - 44} 12H${cx + 44}" stroke="#57534e" stroke-width="5" stroke-linecap="round"/><circle cx="${cx}" cy="${top - 18}" r="7" fill="none" stroke="#4b5563" stroke-width="2.4"/>`);
      parts.push(`<path d="M${cx} 14V${top - 25}" stroke="#4b5563" stroke-width="2"/>`);
      parts.push(`<rect x="${cx - 30}" y="${top - 12}" width="60" height="${bottom - top + 28}" rx="10" fill="url(#art-case)" stroke="#475569" stroke-width="1.6"/>`);
      parts.push(`<rect x="${cx - 7}" y="${top - 4}" width="14" height="${bottom - top + 12}" rx="3" fill="#e2e8f0" stroke="#64748b" stroke-width="1"/>`);
      const yp = Y(f.value), coils = 9, seg = (yp - top) / (coils * 2);
      let d = `M${cx} ${top - 2}`;
      for (let i = 0; i < coils * 2; i++) d += `L${cx + (i % 2 ? -5 : 5)} ${r2(top + seg * (i + 0.5))}`;
      parts.push(`<path d="${d}L${cx} ${r2(yp)}" fill="none" stroke="#64748b" stroke-width="1.4" stroke-linejoin="round"/>`);
      ticks(f, (v, major) => {
        parts.push(`<path d="M${cx - 9} ${r2(Y(v))}h${major ? -12 : -7}" stroke="${INK}" stroke-width="${major ? 1.3 : 0.9}"/>`);
        if (major) parts.push(label(cx - 24, Y(v) + 4, num(v), { anchor: "end", size: 11, fill: INK }));
      });
      parts.push(`<path d="M${cx - 12} ${r2(yp)}H${cx + 12}" stroke="${CURVES[1]}" stroke-width="3" stroke-linecap="round"/>`);
      parts.push(`<path d="M${cx} ${r2(yp)}V${bottom + 22}" stroke="#4b5563" stroke-width="1.6"/>`, hook(cx, bottom + 22));
      const wt = hangingWeight(cx, bottom + 39, 40, 30);
      parts.push(wt.svg);
      parts.push(label(cx + 14, top + 6, unit, { size: 12, fill: INK }));
      H = bottom + 100;
    }
  } else if (f.kind === "ammeter" || f.kind === "voltmeter") {
    // A dial meter: its case and glass face, the scale on an arc, the needle with its tail, two terminals.
    W = 300; H = 240;
    const cx = 150, cy = 172, R = 108, a0 = (-140 * Math.PI) / 180, a1 = (-40 * Math.PI) / 180;
    const A = (v: number) => a0 + ((v - f.min) / (f.max - f.min)) * (a1 - a0);
    parts.push(artDefs("case", "face", "chrome"));
    parts.push(`<rect x="18" y="18" width="264" height="196" rx="16" fill="url(#art-case)" stroke="#475569" stroke-width="1.8"/><rect x="34" y="30" width="232" height="164" rx="10" fill="url(#art-face)" stroke="#94a3b8" stroke-width="1.2"/>`);
    parts.push(`<path d="M${r2(cx + R * Math.cos(a0))} ${r2(cy + R * Math.sin(a0))}A${R} ${R} 0 0 1 ${r2(cx + R * Math.cos(a1))} ${r2(cy + R * Math.sin(a1))}" fill="none" stroke="${INK}" stroke-width="1.4"/>`);
    ticks(f, (v, major) => {
      const a = A(v), l = major ? 13 : 7;
      parts.push(`<path d="M${r2(cx + R * Math.cos(a))} ${r2(cy + R * Math.sin(a))}L${r2(cx + (R - l) * Math.cos(a))} ${r2(cy + (R - l) * Math.sin(a))}" stroke="${INK}" stroke-width="${major ? 1.4 : 0.9}"/>`);
      if (major) parts.push(label(cx + (R + 14) * Math.cos(a), cy + (R + 14) * Math.sin(a) + 4, num(v), { anchor: "middle", size: 11, fill: INK }));
    });
    const a = A(f.value);
    parts.push(`<path d="M${r2(cx - 16 * Math.cos(a))} ${r2(cy - 16 * Math.sin(a))}L${r2(cx + (R - 6) * Math.cos(a))} ${r2(cy + (R - 6) * Math.sin(a))}" stroke="${CURVES[1]}" stroke-width="2.2" stroke-linecap="round"/>`, `<circle cx="${cx}" cy="${cy}" r="8" fill="url(#art-chrome)" stroke="#374151" stroke-width="1"/>`);
    // The meter's letter in a circle, in the face's corner, clear of the needle.
    parts.push(`<circle cx="62" cy="170" r="14" fill="none" stroke="${INK}" stroke-width="1.6"/>`, label(62, 176, f.kind === "ammeter" ? "A" : "V", { anchor: "middle", size: 16, fill: INK }));
    for (const [x, sign, color] of [[70, "−", "#1f2937"], [230, "+", "#dc2626"]] as const) {
      parts.push(`<circle cx="${x}" cy="214" r="9" fill="${color}" stroke="#111827" stroke-width="1"/><circle cx="${x}" cy="214" r="3" fill="#e5e7eb"/>`, label(x + (x < cx ? -16 : 16), 219, sign, { anchor: "middle", size: 14, fill: INK }));
    }
    H = 232;
  } else if (f.kind === "ruler") {
    // A ruler, and a pencil lying along it from `start` to the reading (its point at the end).
    W = 460; H = 170;
    const x0 = 30, x1 = 430, y = 96;
    const X = (v: number) => x0 + ((v - f.min) / (f.max - f.min)) * (x1 - x0);
    parts.push(artDefs("wood", "metalv"));
    const a = X(f.start), b = X(f.value), py = y - 24, ph = 18, tip = Math.min(30, (b - a) * 0.3);
    parts.push(`<rect x="${r2(a)}" y="${py - ph / 2}" width="${r2(Math.min(14, (b - a) * 0.15))}" height="${ph}" fill="#f9a8d4" stroke="${INK}" stroke-width="1"/>`);
    parts.push(`<rect x="${r2(a + Math.min(14, (b - a) * 0.15))}" y="${py - ph / 2}" width="${r2(Math.min(10, (b - a) * 0.1))}" height="${ph}" fill="url(#art-metalv)" stroke="${INK}" stroke-width="1"/>`);
    const bodyA = a + Math.min(24, (b - a) * 0.25);
    parts.push(`<rect x="${r2(bodyA)}" y="${py - ph / 2}" width="${r2(b - tip - bodyA)}" height="${ph}" fill="#facc15" stroke="${INK}" stroke-width="1"/><path d="M${r2(bodyA)} ${py - 3}H${r2(b - tip)}M${r2(bodyA)} ${py + 3}H${r2(b - tip)}" stroke="#ca8a04" stroke-width="1"/>`);
    parts.push(`<path d="M${r2(b - tip)} ${py - ph / 2}L${r2(b)} ${py}L${r2(b - tip)} ${py + ph / 2}Z" fill="#f5d0a9" stroke="${INK}" stroke-width="1"/><path d="M${r2(b - tip * 0.3)} ${r2(py - ph * 0.15)}L${r2(b)} ${py}L${r2(b - tip * 0.3)} ${r2(py + ph * 0.15)}Z" fill="#374151"/>`);
    parts.push(`<path d="M${r2(a)} ${py + ph / 2}V${y}M${r2(b)} ${py}V${y}" stroke="${MUTED}" stroke-width="0.8" stroke-dasharray="2 2"/>`);
    parts.push(`<rect x="${x0 - 14}" y="${y}" width="${x1 - x0 + 28}" height="50" rx="3" fill="url(#art-wood)" stroke="#a87b3f" stroke-width="1.4"/>`);
    ticks(f, (v, major) => {
      const half = !major && f.minor % 2 === 0 && Math.round((v - f.min) / f.division) % (f.minor / 2) === 0;
      parts.push(`<path d="M${r2(X(v))} ${y}v${major ? 17 : half ? 12 : 7}" stroke="${INK}" stroke-width="${major ? 1.2 : 0.8}"/>`);
      if (major) parts.push(label(X(v), y + 32, num(v), { anchor: "middle", size: 12, fill: INK }));
    });
    parts.push(label(x1 + 8, y + 45, unit, { anchor: "end", size: 11, fill: "#78350f" }));
  } else {
    // A stopwatch: a chrome case with its crown and buttons, a white face of 60 s, the hand with its tail.
    W = 260; H = 290;
    const cx = 130, cy = 160, R = 96, A = (v: number) => -Math.PI / 2 + (2 * Math.PI * (v - f.min)) / (f.max - f.min);
    parts.push(artDefs("chrome", "face"));
    parts.push(`<rect x="${cx - 8}" y="${cy - R - 36}" width="16" height="22" rx="3" fill="url(#art-chrome)" stroke="#4b5563"/><rect x="${cx - 14}" y="${cy - R - 44}" width="28" height="10" rx="4" fill="url(#art-chrome)" stroke="#4b5563"/>`);
    for (const s of [-1, 1]) parts.push(`<rect x="-6" y="-7" width="12" height="14" rx="3" fill="url(#art-chrome)" stroke="#4b5563" transform="translate(${r2(cx + s * (R + 12) * Math.sin(0.72))} ${r2(cy - (R + 12) * Math.cos(0.72))}) rotate(${s * 41})"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${R + 14}" fill="url(#art-chrome)" stroke="#374151" stroke-width="1.4"/><circle cx="${cx}" cy="${cy}" r="${R + 4}" fill="url(#art-face)" stroke="#6b7280" stroke-width="1"/>`);
    ticks(f, (v, major) => {
      if (v >= f.max - 1e-9) return;
      const a = A(v), l = major ? 12 : 6;
      parts.push(`<path d="M${r2(cx + R * Math.cos(a))} ${r2(cy + R * Math.sin(a))}L${r2(cx + (R - l) * Math.cos(a))} ${r2(cy + (R - l) * Math.sin(a))}" stroke="${INK}" stroke-width="${major ? 1.6 : 0.9}"/>`);
      if (major) parts.push(label(cx + (R - 24) * Math.cos(a), cy + (R - 24) * Math.sin(a) + 4, num(v), { anchor: "middle", size: 11, fill: INK }));
    });
    const a = A(f.value);
    parts.push(`<path d="M${r2(cx - 18 * Math.cos(a))} ${r2(cy - 18 * Math.sin(a))}L${r2(cx + (R - 8) * Math.cos(a))} ${r2(cy + (R - 8) * Math.sin(a))}" stroke="${CURVES[1]}" stroke-width="2.4" stroke-linecap="round"/>`, `<circle cx="${cx}" cy="${cy}" r="6" fill="url(#art-chrome)" stroke="#374151"/>`);
    parts.push(label(cx, cy + 40, unit, { anchor: "middle", size: 12, fill: MUTED }));
  }
  const alt = fig.alt ?? `A ${f.kind} showing ${num(f.length)} ${unit}`;
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
