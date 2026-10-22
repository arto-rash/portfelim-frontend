import type { EmForceFigure, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { num } from "./charges";
import { unitsFor } from "./units";

/**
 * Magnetic forces and induction as physics books draw them: a current in a
 * field marked ⊙ (out of the page) or × (into it), the force on it by the
 * left-hand rule (F = BIL); a charge moving in such a field, the force
 * turning it on a circle (F = qvB, reversed for a negative charge); a magnet
 * pushed into or pulled out of a coil, the galvanometer's needle swinging
 * one way or the other and the coil's near end becoming the pole that
 * opposes the motion (Lenz's law); a transformer (U₂ = U₁·N₂/N₁). emFacts
 * gives the numbers and directions, as the backend checks them
 * (App\Support\EmForce).
 */

type Dir = "left" | "right" | "up" | "down";
const VEC: Record<Dir, [number, number]> = { right: [1, 0], left: [-1, 0], up: [0, 1], down: [0, -1] };
const fromVec = ([x, y]: [number, number]): Dir => (Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : y > 0 ? "up" : "down");
const pos = (n: unknown, fallback: number) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? n : fallback);

export type EmFacts = { setup: EmForceFigure["setup"]; force: Dir; f: number; u2: number; nearPole: "N" | "S"; swing: 1 | -1; value: number | null };

/** The force's direction: d × B̂ for B out of the page (math axes, y up), the other way for B into it or a negative charge. */
export function emFacts(fig: EmForceFigure): EmFacts {
  const setup = fig.setup ?? "current";
  const d = VEC[fig.dir ?? "right"] ?? VEC.right;
  const out = fig.field !== "in";
  const sign = (out ? 1 : -1) * (setup === "charge" && (fig.q ?? 1) < 0 ? -1 : 1);
  const force = fromVec([d[1] * sign, -d[0] * sign]);
  const [b, i, l, q, v] = [pos(fig.b, 0.5), pos(fig.i, 2), pos(fig.l, 0.4), Math.abs(fig.q ?? 1) || 1, pos(fig.speed, 1e6)];
  const f = setup === "charge" ? q * 1e-6 * v * b : b * i * l;
  const [n1, n2, u1] = [pos(fig.n1, 100), pos(fig.n2, 500), pos(fig.u1, 220)];
  const u2 = (u1 * n2) / n1;
  // Lenz: pushed in, the near end takes the magnet's own pole and pushes back; pulled out, the other pole holds on.
  const nearPole = (fig.motion !== "out") === (fig.pole !== "S") ? "N" : "S";
  const swing: 1 | -1 = (fig.motion !== "out") === (fig.pole !== "S") ? 1 : -1;
  const all: Record<string, number> = setup === "transformer" ? { U2: u2, N2: n2, U1: u1, N1: n1 } : setup === "charge" ? { F: f, B: b, v, q } : { F: f, B: b, I: i, L: l };
  return { setup, force, f, u2, nearPole, swing, value: all[fig.unknown ?? ""] ?? null };
}

export function renderEmForce(fig: EmForceFigure): Rendered {
  const e = emFacts(fig);
  const U = unitsFor(fig.lang);
  const values = !!fig.show?.values, unknown = fig.unknown ?? "";
  const say = (key: string, book: string, text: string) => (unknown === key ? `${book} = ?` : values ? `${book} = ${text}` : book);
  const it = (key: string) => !values && unknown !== key;
  const parts: string[] = [];
  const W = 440;
  let H = 300;
  // The field: rows of ⊙ or × over the region, B named in its corner.
  const field = (x0: number, y0: number, x1: number, y1: number) => {
    for (let x = x0 + 20; x < x1; x += 40) for (let y = y0 + 20; y < y1; y += 40) {
      if (fig.field === "in") parts.push(`<path d="M${x - 5} ${y - 5}l10 10M${x + 5} ${y - 5}l-10 10" stroke="${MUTED}" stroke-width="1.4"/>`);
      else parts.push(`<circle cx="${x}" cy="${y}" r="6" fill="none" stroke="${MUTED}" stroke-width="1.2"/><circle cx="${x}" cy="${y}" r="1.8" fill="${MUTED}"/>`);
    }
    parts.push(label(x1 - 6, y0 + 14, say("B", "B", `${num(fig.b ?? 0.5)} ${U.T}`), { anchor: "end", size: 13, fill: INK, italic: it("B") }));
  };
  const forceArrow = (x: number, y: number) => {
    const [fx, fy] = VEC[e.force];
    if (unknown === "dir") return parts.push(label(x + 24, y - 20, "F — ?", { size: 13, fill: CURVES[1] }));
    parts.push(arrow(x, y, x + fx * 70, y - fy * 70, CURVES[1], 2.6), label(x + fx * 70 + (fx ? fx * 8 : 8), y - fy * 70 + (fy ? -fy * 12 : -8), say("F", "F", `${num(e.f)} ${U.N}`), { size: 13, fill: CURVES[1], italic: it("F"), anchor: fx < 0 ? "end" : "start" }));
  };

  if (e.setup === "current" || e.setup === "charge") {
    field(20, 20, 420, 280);
    const [dx, dy] = VEC[fig.dir ?? "right"] ?? VEC.right, cx = 220, cy = 150;
    if (e.setup === "current") {
      // The conductor through the field, the current along it.
      parts.push(`<path d="M${cx - dx * 150 - (dy ? 0 : 0)} ${cy + dy * 150}L${cx + dx * 150} ${cy - dy * 150}" stroke="#b45309" stroke-width="6" stroke-linecap="round"/>`);
      parts.push(arrow(cx - dx * 60, cy + dy * 60, cx + dx * 20, cy - dy * 20, CURVES[0], 2.4), label(cx - dx * 40 + 10, cy + dy * 40 - 10, say("I", "I", `${num(fig.i ?? 2)} ${U.A}`), { size: 13, fill: CURVES[0], italic: it("I") }));
      if (values || unknown === "L") parts.push(label(cx + dx * 110 + 8, cy - dy * 110 + 18, say("L", "l", `${num(fig.l ?? 0.4)} ${U.m}`), { size: 12, fill: INK, italic: it("L") }));
      forceArrow(cx, cy);
    } else {
      // The charge, its velocity, the force toward the centre of its circle, the circle dashed.
      const [fx, fy] = VEC[e.force], r = 90;
      parts.push(`<circle cx="${r2(cx + fx * r)}" cy="${r2(cy - fy * r)}" r="${r}" fill="none" stroke="${MUTED}" stroke-width="1.2" stroke-dasharray="5 4"/>`);
      parts.push(`<circle cx="${cx}" cy="${cy}" r="12" fill="${(fig.q ?? 1) > 0 ? CURVES[1] : CURVES[0]}"/>`, label(cx, cy + 5, (fig.q ?? 1) > 0 ? "+" : "−", { anchor: "middle", size: 15, fill: "#ffffff" }));
      parts.push(arrow(cx + dx * 14, cy - dy * 14, cx + dx * 80, cy - dy * 80, CURVES[2], 2.4), label(cx + dx * 86, cy - dy * 86 - 6, say("v", "v", `${num(fig.speed ?? 1e6)} ${U.ms}`), { size: 13, fill: CURVES[2], italic: it("v") }));
      if (values || unknown === "q") parts.push(label(cx - 16, cy - 18, say("q", "q", `${num(fig.q ?? 1)} ${U.uC}`), { anchor: "end", size: 12, fill: INK, italic: it("q") }));
      forceArrow(cx, cy);
    }
  } else if (e.setup === "induction") {
    // A bar magnet moving at the coil; the coil wired to a galvanometer below.
    const coil0 = 230, coil1 = 380, cy = 110;
    for (let k = 0; k < 7; k++) {
      const x = coil0 + 10 + k * 20;
      parts.push(`<ellipse cx="${x}" cy="${cy}" rx="8" ry="40" fill="none" stroke="#b45309" stroke-width="2.2"/>`);
    }
    const toward = fig.motion !== "out", near = fig.pole !== "S" ? "N" : "S", far = near === "N" ? "S" : "N";
    const mx = 60, w = 120;
    parts.push(`<rect x="${mx}" y="${cy - 18}" width="${w / 2}" height="36" fill="${far === "N" ? CURVES[1] : CURVES[0]}"/><rect x="${mx + w / 2}" y="${cy - 18}" width="${w / 2}" height="36" fill="${near === "N" ? CURVES[1] : CURVES[0]}"/>`);
    parts.push(label(mx + w / 4, cy + 6, far, { anchor: "middle", size: 16, fill: "#ffffff" }), label(mx + (3 * w) / 4, cy + 6, near, { anchor: "middle", size: 16, fill: "#ffffff" }));
    parts.push(arrow(mx + w / 2 + (toward ? -20 : 20), cy - 36, mx + w / 2 + (toward ? 30 : -30), cy - 36, INK, 2.4), label(mx + w / 2, cy - 48, toward ? "v →" : "← v", { anchor: "middle", size: 12, fill: INK }));
    // The coil's near end: the pole Lenz's law gives it (or "?").
    parts.push(label(coil0 - 8, cy - 48, unknown === "dir" ? "?" : e.nearPole, { anchor: "middle", size: 16, fill: unknown === "dir" ? INK : e.nearPole === "N" ? CURVES[1] : CURVES[0] }));
    const gx = 300, gy = 230;
    parts.push(`<path d="M${coil0 + 10} ${cy + 40}V${gy}H${gx - 26}M${coil1 - 10} ${cy + 40}V${gy}H${gx + 26}" fill="none" stroke="${INK}" stroke-width="1.8"/>`);
    parts.push(`<circle cx="${gx}" cy="${gy}" r="26" fill="#ffffff" stroke="${INK}" stroke-width="2"/>`, label(gx, gy + 18, "G", { anchor: "middle", size: 11, fill: MUTED }));
    const a = unknown === "dir" ? -Math.PI / 2 : -Math.PI / 2 + e.swing * 0.6;
    parts.push(`<path d="M${gx} ${gy + 6}L${r2(gx + 20 * Math.cos(a))} ${r2(gy + 6 + 20 * Math.sin(a))}" stroke="${CURVES[1]}" stroke-width="2"/>`);
    H = 280;
  } else {
    // A transformer: an iron frame, the primary on the left, the secondary on the right.
    const x0 = 140, x1 = 300, y0 = 50, y1 = 230;
    parts.push(`<path d="M${x0} ${y0}H${x1}V${y1}H${x0}Z" fill="none" stroke="#6b7280" stroke-width="20"/>`);
    for (const [x, n, key, book] of [[x0, fig.n1 ?? 100, "N1", "N_1"], [x1, fig.n2 ?? 500, "N2", "N_2"]] as const) {
      const turns = Math.max(3, Math.min(10, Math.round((n as number) / 100) + 3));
      for (let k = 0; k < turns; k++) parts.push(`<ellipse cx="${x}" cy="${r2(y0 + 40 + (k * (y1 - y0 - 80)) / (turns - 1))}" rx="18" ry="5" fill="none" stroke="#b45309" stroke-width="2"/>`);
      parts.push(label(x + (x === x0 ? -30 : 30), (y0 + y1) / 2 + 4, say(key, book, num(n)), { anchor: x === x0 ? "end" : "start", size: 13, fill: INK, italic: it(key) }));
    }
    parts.push(label(x0 - 30, y0 + 20, say("U1", "U_1", `${num(fig.u1 ?? 220)} ${U.V}`), { anchor: "end", size: 13, fill: INK, italic: it("U1") }));
    parts.push(label(x1 + 30, y0 + 20, say("U2", "U_2", `${num(e.u2)} ${U.V}`), { size: 13, fill: INK, italic: it("U2") }));
    H = 270;
  }
  const alt = fig.alt ?? ({ current: "A current in a magnetic field", charge: "A charge moving in a magnetic field", induction: "A magnet and a coil with a galvanometer", transformer: "A transformer" } as const)[e.setup];
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
