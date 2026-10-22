import type { CollisionFigure, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, formatNumber, label, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { artDefs } from "./art";
import { unitsFor } from "./units";

/**
 * Two bodies colliding along a line, before and after, as physics books
 * draw it: each a ball as big as its mass, its velocity an arrow (+ to the
 * right). After, they part (an elastic collision) or move on stuck
 * together; the total momentum m₁v₁ + m₂v₂ is the same. collisionFacts gives
 * the velocities after, as the backend checks answers (App\Support\Collision).
 */

const clamp = (n: unknown, lo: number, hi: number, fallback: number) => (typeof n === "number" && Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback);
const num = (n: number) => formatNumber(Math.round(n * 100) / 100);

export type CollisionFacts = { m: [number, number]; v: [number, number]; u: [number, number]; stick: boolean; p: number; value: number | null };

export function collisionFacts(fig: CollisionFigure): CollisionFacts {
  const m: [number, number] = [clamp(fig.masses?.[0], 0.001, 1e6, 2), clamp(fig.masses?.[1], 0.001, 1e6, 1)];
  const v: [number, number] = [clamp(fig.before?.[0], -1e4, 1e4, 3), clamp(fig.before?.[1], -1e4, 1e4, 0)];
  const p = m[0] * v[0] + m[1] * v[1];
  const stick = !!fig.stick;
  const joined = p / (m[0] + m[1]);
  // Elastic: momentum and kinetic energy both kept.
  const u: [number, number] = stick ? [joined, joined] : [((m[0] - m[1]) * v[0] + 2 * m[1] * v[1]) / (m[0] + m[1]), ((m[1] - m[0]) * v[1] + 2 * m[0] * v[0]) / (m[0] + m[1])];
  const all: Record<string, number> = { u: joined, u1: u[0], u2: u[1], p, v1: v[0], v2: v[1], m1: m[0], m2: m[1] };
  return { m, v, u, stick, p, value: all[fig.unknown ?? ""] ?? null };
}

export function renderCollision(fig: CollisionFigure): Rendered {
  const f = collisionFacts(fig);
  const U = unitsFor(fig.lang);
  const values = !!fig.show?.values, unknown = fig.unknown ?? "";
  const say = (key: string, book: string, value: number, unit: string) => (unknown === key ? `${book} = ?` : values ? `${book} = ${num(value)} ${unit}` : book);
  const W = 480, H = 280, parts: string[] = [];
  const r = (mass: number) => 14 + 16 * Math.sqrt(mass / Math.max(...f.m));
  const vMax = Math.max(1e-9, ...f.v.map(Math.abs), ...f.u.map(Math.abs));
  const speedArrow = (x: number, y: number, v: number, text: string, color: string) => {
    if (Math.abs(v) < 1e-9 && !text.includes("?")) return parts.push(label(x, y - 12, `${text.split(" =")[0]} = 0`, { anchor: "middle", size: 12, fill: MUTED }));
    const len = 26 + 60 * (Math.abs(v) / vMax), dir = v >= 0 ? 1 : -1;
    parts.push(arrow(x - (dir * len) / 2, y, x + (dir * len) / 2, y, color, 2.4));
    parts.push(label(x, y - 10, text, { anchor: "middle", size: 13, fill: color, italic: !values && !text.includes("=") }));
  };
  const ground = (y: number) => parts.push(`<path d="M20 ${y}H${W - 20}" stroke="${INK}" stroke-width="1.6"/>`);
  // Before: the two apart, moving toward each other (or one at rest).
  const y1 = 100, y2 = 220;
  ground(y1);
  const ax = 130, bx = 330;
  for (const [i, x] of [[0, ax], [1, bx]] as const) {
    const rr = r(f.m[i]);
    parts.push(`<circle cx="${x}" cy="${y1 - rr}" r="${rr}" fill="${i ? "url(#art-ballBlue)" : "url(#art-ballRed)"}" stroke="${INK}" stroke-width="1.4"/>`);
    // Its mass under the ground line, where it stays readable.
    parts.push(label(x, y1 + 18, say(`m${i + 1}`, `m_${i + 1}`, f.m[i], U.kg), { anchor: "middle", size: 12, fill: INK, italic: !values && unknown !== `m${i + 1}` }));
    speedArrow(x, y1 - 2 * rr - 18, f.v[i], say(`v${i + 1}`, `v_${i + 1}`, f.v[i], U.ms), i ? CURVES[0] : CURVES[1]);
  }
  // After: apart again, or as one. Each row named at its left, as books mark them.
  parts.push(label(20, y1 - 70, U.before, { size: 12, fill: MUTED }), label(20, y2 - 70, U.after, { size: 12, fill: MUTED }));
  ground(y2);
  if (f.stick) {
    // Stuck together: the same two bodies, each its own size, resting on the ground and touching.
    const [r1, r2] = [r(f.m[0]), r(f.m[1])], x = 240;
    parts.push(`<circle cx="${x - r1}" cy="${y2 - r1}" r="${r1}" fill="url(#art-ballRed)" stroke="${INK}" stroke-width="1.4"/><circle cx="${x + r2}" cy="${y2 - r2}" r="${r2}" fill="url(#art-ballBlue)" stroke="${INK}" stroke-width="1.4"/>`);
    parts.push(label(x, y2 + 18, values ? `m_1 + m_2 = ${num(f.m[0] + f.m[1])} ${U.kg}` : "m_1 + m_2", { anchor: "middle", size: 12, fill: INK, italic: !values }));
    speedArrow(x, y2 - 2 * Math.max(r1, r2) - 18, f.u[0], say("u", "u", f.u[0], U.ms), CURVES[2]);
  } else {
    for (const [i, x] of [[0, 170], [1, 330]] as const) {
      const rr = r(f.m[i]);
      parts.push(`<circle cx="${x}" cy="${y2 - rr}" r="${rr}" fill="${i ? "url(#art-ballBlue)" : "url(#art-ballRed)"}" stroke="${INK}" stroke-width="1.4"/>`);
      speedArrow(x, y2 - 2 * rr - 18, f.u[i], say(`u${i + 1}`, `u_${i + 1}`, f.u[i], U.ms), CURVES[2]);
    }
  }
  if (unknown === "p") parts.push(label(W - 20, 24, "p = ?", { anchor: "end", size: 13, fill: INK }));
  const alt = fig.alt ?? `Two bodies colliding: ${num(f.m[0])} kg at ${num(f.v[0])} m/s and ${num(f.m[1])} kg at ${num(f.v[1])} m/s`;
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${artDefs("ballBlue", "ballRed")}${parts.join("")}</g>`, alt), width: W, height: H };
}
