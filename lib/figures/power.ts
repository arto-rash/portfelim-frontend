import type { PowerFigure, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, formatNumber, label, svgDocument } from "./svg";
import { unitsFor } from "./units";

/**
 * Electric power as physics books draw it: a lamp on a source, P = UI and
 * the energy W = Pt it takes in a time; or an energy meter's readings before
 * and after (kW·h), the energy used and what it costs. powerFacts gives the
 * numbers, as the backend checks answers (App\Support\Power).
 */

const pos = (n: unknown, fallback: number) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? n : fallback);
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);

export type PowerFacts = { setup: "lamp" | "meter"; u: number; i: number; p: number; r: number; t: number; w: number; used: number; cost: number; value: number | null };

export function powerFacts(fig: PowerFigure): PowerFacts {
  const [u, i, t] = [pos(fig.u, 220), pos(fig.i, 0.5), pos(fig.t, 3600)];
  const [before, after, price] = [pos(fig.before, 1250.4), pos(fig.after, 1310.9), pos(fig.price, 0.08)];
  const used = Math.max(0, after - before);
  const all: Record<string, number> = { P: u * i, I: i, U: u, R: u / i, W: u * i * t, used, cost: used * price };
  return { setup: fig.setup === "meter" ? "meter" : "lamp", u, i, p: u * i, r: u / i, t, w: u * i * t, used, cost: used * price, value: all[fig.unknown ?? ""] ?? null };
}

export function renderPower(fig: PowerFigure): Rendered {
  const f = powerFacts(fig);
  const U = unitsFor(fig.lang);
  const values = !!fig.show?.values, unknown = fig.unknown ?? "";
  const say = (key: string, book: string, text: string) => (unknown === key ? `${book} = ?` : values ? `${book} = ${text}` : book);
  const it = (key: string) => !values && unknown !== key;
  const parts: string[] = [];
  const W = 420, H = 260;
  if (f.setup === "lamp") {
    // The loop: the source below, the lamp above (a circle with a cross), the ammeter on the side.
    const x0 = 80, x1 = 340, y0 = 70, y1 = 200;
    parts.push(`<path d="M${x0} ${y0}H${x1}V${y1}H${x0}Z" fill="none" stroke="${INK}" stroke-width="2"/>`);
    parts.push(`<circle cx="210" cy="${y0}" r="22" fill="#fef9c3" stroke="${INK}" stroke-width="2"/><path d="M194 ${y0 - 16}l32 32M226 ${y0 - 16}l-32 32" stroke="${INK}" stroke-width="1.8"/>`);
    parts.push(label(210, y0 - 32, say("P", "P", `${num(f.p)} ${U.W}`), { anchor: "middle", size: 13, fill: CURVES[1], italic: it("P") }));
    parts.push(`<rect x="200" y="${y1 - 16}" width="20" height="32" fill="#ffffff"/><path d="M204 ${y1 - 16}V${y1 + 16}M214 ${y1 - 8}V${y1 + 8}" stroke="${INK}" stroke-width="2.4"/>`);
    parts.push(label(210, y1 + 36, say("U", "U", `${num(f.u)} ${U.V}`), { anchor: "middle", size: 13, fill: INK, italic: it("U") }));
    parts.push(`<circle cx="${x0}" cy="${(y0 + y1) / 2}" r="14" fill="#ffffff" stroke="${INK}" stroke-width="2"/>`, label(x0, (y0 + y1) / 2 + 5, "A", { anchor: "middle", size: 14, fill: INK }));
    parts.push(label(x0 - 20, (y0 + y1) / 2 + 5, say("I", "I", `${num(f.i)} ${U.A}`), { anchor: "end", size: 13, fill: INK, italic: it("I") }));
    // The time only where the energy is asked; R only when it is.
    if (unknown === "W" || unknown === "R") parts.push(label(W - 10, 22, unknown === "W" ? `t = ${num(f.t)} ${U.s}, W = ?` : "R = ?", { anchor: "end", size: 13, fill: INK }));
  } else {
    // An energy meter twice: before and after, its digits in windows, the last one tenths (red).
    const draw = (x: number, reading: number, title: string, asked: boolean) => {
      parts.push(`<rect x="${x}" y="50" width="170" height="130" rx="10" fill="#f8fafc" stroke="${INK}" stroke-width="2"/>`, label(x + 85, 40, title, { anchor: "middle", size: 12, fill: MUTED }));
      const digits = asked ? "?????" : reading.toFixed(1).replace(".", "").padStart(5, "0").slice(-5);
      [...digits].forEach((d, k) => {
        parts.push(`<rect x="${x + 18 + k * 27}" y="80" width="24" height="34" rx="3" fill="${k === 4 ? "#fee2e2" : "#1f2937"}"/>`, label(x + 30 + k * 27, 104, d, { anchor: "middle", size: 18, fill: k === 4 ? "#b91c1c" : "#ffffff" }));
      });
      parts.push(label(x + 85, 150, U.kwh, { anchor: "middle", size: 12, fill: INK }));
    };
    draw(30, fig.before ?? 1250.4, U.before, false);
    draw(220, fig.after ?? 1310.9, U.after, false);
    parts.push(label(W / 2, 220, unknown === "used" ? `W = ?` : unknown === "cost" ? `${values ? `1 ${U.kwh} — ${num(fig.price ?? 0.08)} ${U.azn}; ` : ""}? ${U.azn}` : values ? `W = ${num(f.used)} ${U.kwh}` : "", { anchor: "middle", size: 13, fill: INK }));
  }
  const alt = fig.alt ?? (f.setup === "lamp" ? "A lamp on a source with an ammeter" : "An energy meter's readings before and after");
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
