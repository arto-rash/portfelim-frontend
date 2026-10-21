import type { OhmFigure, Rendered } from "./types";
import { FONT, INK, esc, formatNumber, label, r2, svgDocument } from "./svg";
import { unitsFor } from "./units";

/**
 * A circuit with its numbers, as physics books draw it: a source, one to
 * three resistors in series or in parallel, an ammeter in the main line and
 * a voltmeter across R₁ (in series) or across the source (in parallel). The
 * readings follow Ohm's law (I = U/R) and the rules of series and parallel
 * wiring; what the student finds is written "?". ohmFacts gives every
 * current and voltage, as the backend checks answers (App\Support\Ohm).
 */

export const OHM_LIMITS = { resistors: 3, r: [0.01, 1e7], u: [0.001, 1e6] } as const;

const clamp = (n: unknown, lo: number, hi: number, fallback: number) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? Math.max(lo, Math.min(hi, n)) : fallback);
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);

export type OhmFacts = { wiring: "series" | "parallel"; resistors: number[]; voltage: number; total: number; current: number; currents: number[]; voltages: number[]; value: number | null };

export function ohmFacts(fig: OhmFigure): OhmFacts {
  const resistors = (Array.isArray(fig.resistors) ? fig.resistors : []).slice(0, OHM_LIMITS.resistors).map((r) => clamp(r, OHM_LIMITS.r[0], OHM_LIMITS.r[1], 10));
  const rs = resistors.length ? resistors : [4, 6];
  const voltage = clamp(fig.voltage, OHM_LIMITS.u[0], OHM_LIMITS.u[1], 12);
  const parallel = fig.wiring === "parallel";
  const total = parallel ? 1 / rs.reduce((s, r) => s + 1 / r, 0) : rs.reduce((s, r) => s + r, 0);
  const current = voltage / total;
  const currents = rs.map((r) => (parallel ? voltage / r : current));
  const voltages = rs.map((r, i) => currents[i] * r);
  const all: Record<string, number> = { I: current, U: voltage, R: total, U1: voltages[0] };
  rs.forEach((r, i) => {
    all[`R${i + 1}`] = r;
    all[`I${i + 1}`] = currents[i];
  });
  return { wiring: parallel ? "parallel" : "series", resistors: rs, voltage, total, current, currents, voltages, value: all[fig.unknown ?? ""] ?? null };
}

export function renderOhm(fig: OhmFigure): Rendered {
  const f = ohmFacts(fig);
  const U = unitsFor(fig.lang);
  const values = !!fig.show?.values, unknown = fig.unknown ?? "", names = fig.labels ?? {};
  const say = (key: string, book: string, text: string) => {
    const name = names[key]?.trim() || book;
    return unknown === key ? `${name} = ?` : values ? `${name} = ${text}` : name;
  };
  const it = (key: string) => !values && unknown !== key;
  const parts: string[] = [];
  const wire = (d: string) => parts.push(`<path d="${d}" fill="none" stroke="${INK}" stroke-width="2"/>`);
  const resistor = (cx: number, cy: number, text: string, italic: boolean) => {
    parts.push(`<rect x="${r2(cx - 26)}" y="${r2(cy - 10)}" width="52" height="20" fill="#ffffff" stroke="${INK}" stroke-width="2"/>`);
    parts.push(label(cx, cy - 16, text, { anchor: "middle", size: 13, fill: INK, italic }));
  };
  const meter = (cx: number, cy: number, letter: string, text: string, italic: boolean, below = false) => {
    parts.push(`<circle cx="${r2(cx)}" cy="${r2(cy)}" r="14" fill="#ffffff" stroke="${INK}" stroke-width="2"/>`);
    parts.push(label(cx, cy + 5, letter, { anchor: "middle", size: 14, fill: INK }));
    parts.push(label(cx, cy + (below ? 32 : -22), text, { anchor: "middle", size: 13, fill: INK, italic }));
  };
  // A source: a long plate (+) and a short one (−).
  const source = (cx: number, cy: number) => {
    parts.push(`<rect x="${r2(cx - 8)}" y="${r2(cy - 16)}" width="16" height="32" fill="#ffffff"/>`);
    parts.push(`<path d="M${r2(cx - 4)} ${r2(cy - 16)}V${r2(cy + 16)}M${r2(cx + 4)} ${r2(cy - 8)}V${r2(cy + 8)}" stroke="${INK}" stroke-width="2.4"/>`);
    parts.push(label(cx - 12, cy - 16, "+", { anchor: "middle", size: 12, fill: INK }), label(cx + 13, cy - 10, "−", { anchor: "middle", size: 12, fill: INK }));
    parts.push(label(cx, cy + 34, say("U", "U", `${num(f.voltage)} ${U.V}`), { anchor: "middle", size: 13, fill: INK, italic: it("U") }));
  };
  const showA = fig.show?.ammeter !== false, showV = fig.show?.voltmeter !== false;
  const n = f.resistors.length;
  const W = 460;
  let H = 260;

  if (f.wiring === "series") {
    // A loop: the resistors along the top, the source along the bottom, the ammeter on the left side.
    const x0 = 60, x1 = 400, yT = 90, yB = 210;
    wire(`M${x0} ${yT}H${x1}V${yB}H${x0}Z`);
    const step = (x1 - x0) / (n + 1);
    f.resistors.forEach((r, i) => resistor(x0 + step * (i + 1), yT, say(`R${i + 1}`, `R_${i + 1}`, `${num(r)} ${U.ohm}`), it(`R${i + 1}`)));
    source((x0 + x1) / 2, yB);
    if (showA) meter(x0, (yT + yB) / 2, "A", say("I", "I", `${num(f.current)} ${U.A}`), it("I"));
    // The voltmeter across R₁, on a bridge above it.
    if (showV) {
      const cx = x0 + step, a = cx - 40, b = cx + 40, yV = yT - 50;
      wire(`M${a} ${yT}V${yV}H${b}V${yT}`);
      parts.push(`<circle cx="${a}" cy="${yT}" r="3" fill="${INK}"/><circle cx="${b}" cy="${yT}" r="3" fill="${INK}"/>`);
      meter(cx, yV, "V", say("U1", "U_1", `${num(f.voltages[0])} ${U.V}`), it("U1"));
    }
  } else {
    // Rails left and right, a resistor on each rung, the source and the ammeter on the bottom wire, the voltmeter across the source.
    const x0 = 110, x1 = 350, yT = 60, gap = 56, yB = yT + gap * (n - 1) + 90;
    wire(`M${x0} ${yT}V${yB}M${x1} ${yT}V${yB}`);
    f.resistors.forEach((r, i) => {
      const y = yT + gap * i;
      wire(`M${x0} ${y}H${x1}`);
      parts.push(`<circle cx="${x0}" cy="${y}" r="3" fill="${INK}"/><circle cx="${x1}" cy="${y}" r="3" fill="${INK}"/>`);
      resistor((x0 + x1) / 2, y, say(`R${i + 1}`, `R_${i + 1}`, `${num(r)} ${U.ohm}`), it(`R${i + 1}`));
    });
    wire(`M${x0} ${yB}H${x1}`);
    source((x0 + x1) / 2 + 40, yB);
    if (showA) meter((x0 + x1) / 2 - 50, yB, "A", say("I", "I", `${num(f.current)} ${U.A}`), it("I"), true);
    if (showV) {
      const y = yB + 70, a = (x0 + x1) / 2 + 40 - 36, b = (x0 + x1) / 2 + 40 + 36;
      wire(`M${a} ${yB}V${y}H${b}V${yB}`);
      parts.push(`<circle cx="${a}" cy="${yB}" r="3" fill="${INK}"/><circle cx="${b}" cy="${yB}" r="3" fill="${INK}"/>`);
      parts.push(`<circle cx="${(a + b) / 2}" cy="${y}" r="14" fill="#ffffff" stroke="${INK}" stroke-width="2"/>`, label((a + b) / 2, y + 5, "V", { anchor: "middle", size: 14, fill: INK }));
    }
    H = yB + (showV ? 100 : 56);
  }
  // The total resistance only when it is asked: written out, it would do half of every other question.
  if (unknown === "R") parts.push(label(W - 16, 22, say("R", "R", `${num(f.total)} ${U.ohm}`), { anchor: "end", size: 13, fill: INK, italic: it("R") }));
  const alt = fig.alt ?? `A circuit: ${num(f.voltage)} V, resistors ${f.resistors.map(num).join(", ")} Ω in ${f.wiring}`;
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
