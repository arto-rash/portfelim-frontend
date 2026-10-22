import type { EmForceFigure, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { helix } from "./coil";
import { gloss } from "./art";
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
  // Places the field's marks keep clear of: the wire, the arrows, every label.
  const clear: { x0: number; y0: number; x1: number; y1: number }[] = [];
  const keep = (x0: number, y0: number, x1: number, y1: number) => clear.push({ x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1) });
  /** A label with room kept round it (the field's marks stay out). */
  const tag = (x: number, y: number, text: string, opts: { anchor?: "start" | "middle" | "end"; size?: number; fill?: string; italic?: boolean } = {}) => {
    const w = [...text].length * (opts.size ?? 13) * 0.6, a = opts.anchor ?? "start";
    const x0 = a === "start" ? x : a === "end" ? x - w : x - w / 2;
    keep(x0 - 6, y - (opts.size ?? 13) - 4, x0 + w + 6, y + 6);
    return label(x, y, text, opts);
  };
  const labels: string[] = [];
  // The field: rows of ⊙ or × over the region, none under the drawing's own lines and words; B named in its corner.
  const field = (x0: number, y0: number, x1: number, y1: number) => {
    labels.push(tag(x1 - 6, y0 + 14, say("B", "B", `${num(fig.b ?? 0.5)} ${U.T}`), { anchor: "end", size: 13, fill: INK, italic: it("B") }));
    const marks: string[] = [];
    for (let x = x0 + 20; x < x1; x += 40) for (let y = y0 + 20; y < y1; y += 40) {
      if (clear.some((b) => x > b.x0 - 8 && x < b.x1 + 8 && y > b.y0 - 8 && y < b.y1 + 8)) continue;
      if (fig.field === "in") marks.push(`<path d="M${x - 5} ${y - 5}l10 10M${x + 5} ${y - 5}l-10 10" stroke="${MUTED}" stroke-width="1.4"/>`);
      else marks.push(`<circle cx="${x}" cy="${y}" r="6" fill="none" stroke="${MUTED}" stroke-width="1.2"/><circle cx="${x}" cy="${y}" r="1.8" fill="${MUTED}"/>`);
    }
    parts.unshift(...marks);
  };
  const forceArrow = (x: number, y: number) => {
    const [fx, fy] = VEC[e.force];
    if (unknown === "dir") return labels.push(tag(x + 18, y - 18, "F — ?", { size: 13, fill: CURVES[1] }));
    keep(x, y, x + fx * 70, y - fy * 70);
    parts.push(arrow(x, y, x + fx * 70, y - fy * 70, CURVES[1], 2.6));
    labels.push(tag(x + fx * 70 + (fx ? fx * 8 : 8), y - fy * 70 + (fy ? -fy * 14 : -8) + (fy < 0 ? 6 : 0), say("F", "F", `${num(e.f)} ${U.N}`), { size: 13, fill: CURVES[1], italic: it("F"), anchor: fx < 0 ? "end" : "start" }));
  };

  if (e.setup === "current" || e.setup === "charge") {
    const [dx, dy] = VEC[fig.dir ?? "right"] ?? VEC.right;
    if (e.setup === "current") {
      // The conductor through the field, the current along it; the length beside it.
      const cx = 220, cy = 150;
      const ax = cx - dx * 150, ay = cy + dy * 150, bx = cx + dx * 150, by = cy - dy * 150;
      keep(ax, ay - 6, bx, by + 6);
      parts.push(`<path d="M${ax} ${ay}L${bx} ${by}" stroke="#b45309" stroke-width="6" stroke-linecap="round"/>`);
      parts.push(arrow(cx - dx * 110, cy + dy * 110, cx - dx * 40, cy - dy * -40, CURVES[0], 2.4));
      // I on the wire's far side from the force, so the two never meet.
      const [fx, fy] = VEC[e.force];
      const side = dx ? (fy > 0 ? 1 : -1) : fx > 0 ? -1 : 1;
      const ix = cx - dx * 75 + (dy ? side * -14 : 0), iy = cy + dy * 75 + (dx ? side * 18 + (side > 0 ? 4 : 0) : 0);
      labels.push(tag(ix, iy, say("I", "I", `${num(fig.i ?? 2)} ${U.A}`), { anchor: dy ? (side > 0 ? "end" : "start") : "middle", size: 13, fill: CURVES[0], italic: it("I") }));
      if (values || unknown === "L") labels.push(tag(cx + dx * 110 + (dy ? side * -14 : 0), cy - dy * 110 + (dx ? side * 18 + (side > 0 ? 4 : 0) : 0), say("L", "l", `${num(fig.l ?? 0.4)} ${U.m}`), { anchor: dy ? (side > 0 ? "end" : "start") : "middle", size: 12, fill: INK, italic: it("L") }));
      forceArrow(cx, cy);
    } else {
      // The charge on its circle (the force toward the centre), its velocity along it; the whole circle in the field.
      const [fx, fy] = VEC[e.force], r = 80, ox = 220, oy = 150;
      const cx = ox - fx * r, cy = oy + fy * r;
      parts.push(`<circle cx="${ox}" cy="${oy}" r="${r}" fill="none" stroke="${MUTED}" stroke-width="1.2" stroke-dasharray="5 4"/>`);
      keep(cx - 16, cy - 16, cx + 16, cy + 16);
      keep(cx, cy, cx + dx * 80, cy - dy * 80);
      parts.push(arrow(cx + dx * 14, cy - dy * 14, cx + dx * 80, cy - dy * 80, CURVES[2], 2.4));
      labels.push(tag(cx + dx * 86 + (dy ? 10 : 0), cy - dy * 86 + (dx ? -8 : 4), say("v", "v", `${num(fig.speed ?? 1e6)} ${U.ms}`), { anchor: dx < 0 ? "end" : "start", size: 13, fill: CURVES[2], italic: it("v") }));
      if (values || unknown === "q") labels.push(tag(cx - 16, cy - 18, say("q", "q", `${num(fig.q ?? 1)} ${U.uC}`), { anchor: "end", size: 12, fill: INK, italic: it("q") }));
      forceArrow(cx, cy);
      parts.push(`<circle cx="${r2(cx)}" cy="${r2(cy)}" r="12" fill="${(fig.q ?? 1) > 0 ? CURVES[1] : CURVES[0]}"/>`, label(cx, cy + 5, (fig.q ?? 1) > 0 ? "+" : "−", { anchor: "middle", size: 15, fill: "#ffffff" }));
    }
    field(20, 20, 420, 280);
  } else if (e.setup === "induction") {
    // A bar magnet moving at a coil (one wire wound round, not rings); the coil wired to a galvanometer below.
    const coil0 = 236, coil1 = 380, cy = 110, R = 36;
    const c = helix(coil0, coil1, cy, R, 7);
    parts.push(`<path d="${c.back}" fill="none" stroke="#d6a77a" stroke-width="1.5"/>`, `<path d="${c.front}" fill="none" stroke="#b45309" stroke-width="2.6" stroke-linecap="round"/>`);
    const toward = fig.motion !== "out", near = fig.pole !== "S" ? "N" : "S", far = near === "N" ? "S" : "N";
    const mx = 60, w = 120;
    parts.push(`<rect x="${mx}" y="${cy - 18}" width="${w / 2}" height="36" fill="${far === "N" ? CURVES[1] : CURVES[0]}"/><rect x="${mx + w / 2}" y="${cy - 18}" width="${w / 2}" height="36" fill="${near === "N" ? CURVES[1] : CURVES[0]}"/>`);
    parts.push(gloss(mx, cy - 18, w, 36));
    parts.push(label(mx + w / 4, cy + 6, far, { anchor: "middle", size: 16, fill: "#ffffff" }), label(mx + (3 * w) / 4, cy + 6, near, { anchor: "middle", size: 16, fill: "#ffffff" }));
    parts.push(arrow(mx + w / 2 + (toward ? -24 : 24), cy - 34, mx + w / 2 + (toward ? 28 : -28), cy - 34, INK, 2.4), label(mx + w / 2 + (toward ? 36 : -36), cy - 29, "v", { anchor: toward ? "start" : "end", size: 13, fill: INK, italic: true }));
    // The coil's near end: the pole Lenz's law gives it (or "?").
    parts.push(label(coil0 - 10, cy - R - 12, unknown === "dir" ? "?" : e.nearPole, { anchor: "middle", size: 16, fill: unknown === "dir" ? INK : e.nearPole === "N" ? CURVES[1] : CURVES[0] }));
    // The leads from the wire's two ends down to the galvanometer: a dial with its zero in the middle.
    const gx = 308, gy = 236, gr = 30;
    const [sx, sy] = c.start, [ex, ey] = c.end;
    parts.push(`<path d="M${r2(sx)} ${r2(sy)}H${coil0 - 16}V${gy}H${gx - gr}M${r2(ex)} ${r2(ey)}H${coil1 + 16}V${gy}H${gx + gr}" fill="none" stroke="#b45309" stroke-width="1.8"/>`);
    parts.push(`<circle cx="${gx}" cy="${gy}" r="${gr}" fill="#ffffff" stroke="${INK}" stroke-width="2"/>`);
    for (let k = -3; k <= 3; k++) {
      const a = -Math.PI / 2 + k * 0.28;
      parts.push(`<path d="M${r2(gx + 20 * Math.cos(a))} ${r2(gy + 6 + 20 * Math.sin(a))}L${r2(gx + (k ? 24 : 26) * Math.cos(a))} ${r2(gy + 6 + (k ? 24 : 26) * Math.sin(a))}" stroke="${INK}" stroke-width="${k ? 1 : 1.6}"/>`);
    }
    const a = unknown === "dir" ? -Math.PI / 2 : -Math.PI / 2 + e.swing * 0.62;
    parts.push(`<path d="M${gx} ${gy + 6}L${r2(gx + 22 * Math.cos(a))} ${r2(gy + 6 + 22 * Math.sin(a))}" stroke="${CURVES[1]}" stroke-width="2"/><circle cx="${gx}" cy="${gy + 6}" r="2.5" fill="${INK}"/>`);
    parts.push(label(gx, gy + 24, "G", { anchor: "middle", size: 11, fill: MUTED }));
    H = 286;
  } else {
    // A transformer: an iron frame, each winding wound round a limb (one wire, turn after turn).
    const x0 = 150, x1 = 290, y0 = 50, y1 = 230;
    parts.push(`<path d="M${x0} ${y0}H${x1}V${y1}H${x0}Z" fill="none" stroke="#6b7280" stroke-width="22"/>`);
    for (const [x, n, key, book] of [[x0, fig.n1 ?? 100, "N1", "N_1"], [x1, fig.n2 ?? 500, "N2", "N_2"]] as const) {
      const turns = Math.max(3, Math.min(10, Math.round((n as number) / 100) + 3));
      const c = helix(y0 + 36, y1 - 36, x, 20, turns, true, 0.12);
      parts.push(`<path d="${c.back}" fill="none" stroke="#d6a77a" stroke-width="1.3"/>`, `<rect x="${x - 11}" y="${y0 + 30}" width="22" height="${y1 - y0 - 60}" fill="#6b7280"/>`, `<path d="${c.front}" fill="none" stroke="#b45309" stroke-width="2.4" stroke-linecap="round"/>`);
      // The leads out to the side: the source on the left, the load on the right.
      const out = x === x0 ? -1 : 1;
      const [sx, sy] = c.start, [ex, ey] = c.end;
      parts.push(`<path d="M${r2(sx)} ${r2(sy)}H${x + out * 60}M${r2(ex)} ${r2(ey)}H${x + out * 60}" stroke="#b45309" stroke-width="1.6"/>`, `<circle cx="${x + out * 62}" cy="${r2(sy)}" r="3" fill="#ffffff" stroke="${INK}"/><circle cx="${x + out * 62}" cy="${r2(ey)}" r="3" fill="#ffffff" stroke="${INK}"/>`);
      parts.push(label(x + out * 34, (y0 + y1) / 2 + 4, say(key, book, num(n)), { anchor: out < 0 ? "end" : "start", size: 13, fill: INK, italic: it(key) }));
    }
    parts.push(label(x0 - 34, y0 + 10, say("U1", "U_1", `${num(fig.u1 ?? 220)} ${U.V}`), { anchor: "end", size: 13, fill: INK, italic: it("U1") }));
    parts.push(label(x1 + 34, y0 + 10, say("U2", "U_2", `${num(e.u2)} ${U.V}`), { size: 13, fill: INK, italic: it("U2") }));
    H = 270;
  }
  parts.push(...labels);
  const alt = fig.alt ?? ({ current: "A current in a magnetic field", charge: "A charge moving in a magnetic field", induction: "A magnet and a coil with a galvanometer", transformer: "A transformer" } as const)[e.setup];
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
