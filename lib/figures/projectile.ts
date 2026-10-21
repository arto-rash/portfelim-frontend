import type { ProjectileFigure, Rendered } from "./types";
import { CURVES, FONT, GRID, INK, MUTED, esc, formatNumber, label, niceStep, r2, svgDocument } from "./svg";
import { unitsFor } from "./units";

/**
 * A body thrown at speed v₀ and angle α from a height h₀, as physics books
 * draw it: the path over a grid in metres (each axis its own scale), the launch speed with its
 * angle, the highest point H and the range L, and the velocity with its
 * components at a moment the teacher picks. Values are written only when the
 * teacher says so ("H = 20 m"); otherwise the drawing names them (H, L) and
 * the student works them out. The numbers come from projectileMotion, the
 * same formulas the backend checks answers with (App\Support\Kinematics).
 */

export const PROJECTILE_LIMITS = { v0: [1, 100], angle: [-80, 90], h0: [0, 500] } as const;

export type ProjectileMotion = {
  vx: number;
  vy: number;
  g: number;
  h0: number;
  /** Time of flight to the ground. */
  time: number;
  /** Highest point above the ground, and when it is reached (0 for a throw that never rises). */
  height: number;
  apexTime: number;
  /** Horizontal distance to where it lands. */
  range: number;
  /** Speed on landing. */
  landingSpeed: number;
};

const clamp = (n: unknown, lo: number, hi: number, fallback: number) => (typeof n === "number" && Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback);

/** The throw's numbers, kept in range: v₀ 1–100 m/s, α −80°–90°, h₀ 0–500 m, g 9.8 or 10. */
export function projectileMotion(fig: Pick<ProjectileFigure, "v0" | "angle" | "h0" | "g">): ProjectileMotion {
  const v0 = clamp(fig.v0, PROJECTILE_LIMITS.v0[0], PROJECTILE_LIMITS.v0[1], 20);
  const angle = clamp(fig.angle, PROJECTILE_LIMITS.angle[0], PROJECTILE_LIMITS.angle[1], 45);
  const h0 = clamp(fig.h0, PROJECTILE_LIMITS.h0[0], PROJECTILE_LIMITS.h0[1], 0);
  const g = fig.g === 9.8 ? 9.8 : 10;
  const a = (angle * Math.PI) / 180;
  const vx = Math.abs(v0 * Math.cos(a)) < 1e-9 ? 0 : v0 * Math.cos(a);
  const vy = v0 * Math.sin(a);
  const time = (vy + Math.sqrt(vy * vy + 2 * g * h0)) / g;
  const apexTime = vy > 0 ? vy / g : 0;
  const height = h0 + (vy > 0 ? (vy * vy) / (2 * g) : 0);
  const vyLand = vy - g * time;
  return { vx, vy, g, h0, time, height, apexTime, range: vx * time, landingSpeed: Math.hypot(vx, vyLand) };
}

/** Where the body is, and how fast it moves, t seconds after the throw. */
export function projectileAt(m: ProjectileMotion, t: number) {
  const tt = Math.max(0, Math.min(m.time, t));
  return { t: tt, x: m.vx * tt, y: m.h0 + m.vy * tt - (m.g * tt * tt) / 2, vx: m.vx, vy: m.vy - m.g * tt };
}

/** A value written the way the book does: at most two decimals, a comma kept out of it. */
const num = (n: number) => formatNumber(Math.round(n * 100) / 100);

/** A label that is a quantity's symbol (H, v₀, α) is set in italics, as books do; "?" or a value is not. */
const symbolic = (s: string) => /^[A-Za-zα-ω](?:[₀-₉]|_\w)?$/.test(s);

/** About how wide a label is drawn (an index counts smaller), to leave room for it. */
const textWidth = (s: string, size: number) => s.replace(/_\{?(\w+)\}?/g, (_, i) => i.slice(0, Math.ceil(i.length * 0.7))).length * size * 0.56;

export function arrow(x1: number, y1: number, x2: number, y2: number, color: string, width = 2.4, dash = ""): string {
  const len = Math.hypot(x2 - x1, y2 - y1);
  if (len < 3) return "";
  const ux = (x2 - x1) / len, uy = (y2 - y1) / len;
  const head = Math.min(11, len * 0.45);
  const bx = x2 - ux * head, by = y2 - uy * head;
  const nx = -uy * head * 0.42, ny = ux * head * 0.42;
  return `<path d="M${r2(x1)} ${r2(y1)}L${r2(bx)} ${r2(by)}" stroke="${color}" stroke-width="${width}" fill="none"${dash ? ` stroke-dasharray="${dash}"` : ""}/>` +
    `<path d="M${r2(x2)} ${r2(y2)}L${r2(bx + nx)} ${r2(by + ny)}L${r2(bx - nx)} ${r2(by - ny)}Z" fill="${color}"/>`;
}

export function renderProjectile(fig: ProjectileFigure): Rendered {
  const m = projectileMotion(fig);
  const show = fig.show ?? {};
  const values = !!show.values;
  const L = fig.labels ?? {};
  const U = unitsFor(fig.lang);
  const v0 = Math.hypot(m.vx, m.vy);
  const angle = (Math.atan2(m.vy, m.vx) * 180) / Math.PI;

  // The world box: from the launch point to past the landing, ground to above the top.
  const worldW = Math.max(m.range, 1);
  const worldH = Math.max(m.height, 1);
  // A launch from a height stands on a tower at the left, measured by h₀ beside it as books draw it; its
  // height needs no axis numbers then (the tower would sit between them and the axis).
  const tower = m.h0 > 0;
  const h0Text = L.h0 ?? (values ? `h_0 = ${num(m.h0)} ${U.m}` : "h_0");
  const W = 520, padL = tower ? 24 + 16 + textWidth(h0Text, 13) + 14 : 60, padR = 40, padT = 40, padB = 58;
  const plotW = W - padL - padR, plotH = 240;
  const H = padT + plotH + padB;
  // Each axis its own scale, as books draw a throw: a low, long path stays readable; the numbered axes keep it honest.
  const sx = plotW / (worldW * 1.08), sy = plotH / (worldH * 1.18);
  const X = (x: number) => padL + x * sx;
  const Y = (y: number) => padT + plotH - y * sy;

  const parts: string[] = [];
  // Grid and axes in metres.
  const maxX = worldW * 1.08, maxY = worldH * 1.18;
  const stepX = niceStep(maxX, 7), stepY = niceStep(maxY, 5);
  if (show.grid !== false) {
    for (let x = stepX; x <= maxX + 1e-9; x += stepX) parts.push(`<path d="M${r2(X(x))} ${r2(Y(0))}V${r2(Y(maxY))}" stroke="${GRID}" stroke-width="1"/>`);
    for (let y = stepY; y <= maxY + 1e-9; y += stepY) parts.push(`<path d="M${r2(X(0))} ${r2(Y(y))}H${r2(X(maxX))}" stroke="${GRID}" stroke-width="1"/>`);
  }
  // Numbers short of the arrowheads, so the last one never sits on an arrow.
  for (let x = stepX; x <= maxX - stepX * 0.3; x += stepX) parts.push(label(X(x), Y(0) + 17, formatNumber(r2(x)), { anchor: "middle", size: 11, fill: MUTED }));
  if (!tower) for (let y = stepY; y <= maxY - stepY * 0.3; y += stepY) parts.push(label(X(0) - 7, Y(y) + 4, formatNumber(r2(y)), { anchor: "end", size: 11, fill: MUTED }));

  // The axes with arrows and their names beside the arrowheads; the x axis is the ground.
  const xEnd = X(maxX) + 16, yEnd = Y(maxY) - 16;
  parts.push(`<path d="M${r2(X(0) - (tower ? 24 : 0))} ${r2(Y(0))}H${r2(xEnd - 6)}" stroke="${INK}" stroke-width="2"/><path d="M${r2(xEnd)} ${r2(Y(0))}l-9 -4.5v9z" fill="${INK}"/>`);
  parts.push(`<path d="M${r2(X(0))} ${r2(Y(0))}V${r2(yEnd + 6)}" stroke="${INK}" stroke-width="1.4"/><path d="M${r2(X(0))} ${r2(yEnd)}l-4.5 9h9z" fill="${INK}"/>`);
  parts.push(label(xEnd, Y(0) - 9, `x, ${U.m}`, { anchor: "end", size: 12, fill: MUTED, italic: true }));
  parts.push(label(X(0) + 9, yEnd + 8, `y, ${U.m}`, { size: 12, fill: MUTED, italic: true }));

  // A tower under a launch from a height, its height measured at its left.
  if (tower) {
    parts.push(`<rect x="${r2(X(0) - 24)}" y="${r2(Y(m.h0))}" width="24" height="${r2(m.h0 * sy)}" fill="#e9ecef" stroke="${INK}" stroke-width="1.5"/>`);
    const dx = X(0) - 24 - 12;
    parts.push(`<path d="M${r2(dx - 4)} ${r2(Y(0))}H${r2(dx + 4)}M${r2(dx - 4)} ${r2(Y(m.h0))}H${r2(dx + 4)}M${r2(dx)} ${r2(Y(0))}V${r2(Y(m.h0))}" stroke="${INK}" stroke-width="1.2"/>`);
    parts.push(label(dx - 7, Y(m.h0 / 2) + 4, h0Text, { anchor: "end", size: 13, fill: INK, italic: L.h0 !== undefined ? symbolic(L.h0) : !values }));
  }

  // The path.
  if (show.path !== false) {
    const pts: string[] = [];
    const n = 60;
    for (let i = 0; i <= n; i++) {
      const p = projectileAt(m, (m.time * i) / n);
      pts.push(`${i ? "L" : "M"}${r2(X(p.x))} ${r2(Y(p.y))}`);
    }
    parts.push(`<path d="${pts.join("")}" fill="none" stroke="${CURVES[0]}" stroke-width="2.2" stroke-dasharray="6 5"/>`);
  }

  // The highest point and its height.
  if (show.apex !== false && m.vy > 0) {
    const a = projectileAt(m, m.apexTime);
    parts.push(`<path d="M${r2(X(a.x))} ${r2(Y(a.y))}V${r2(Y(0))}" stroke="${MUTED}" stroke-width="1.4" stroke-dasharray="4 4"/>`);
    parts.push(`<circle cx="${r2(X(a.x))}" cy="${r2(Y(a.y))}" r="3.5" fill="${CURVES[0]}"/>`);
    parts.push(label(X(a.x) + 8, Y(a.y / 2) + 4, L.H ?? (values ? `H = ${num(m.height)} ${U.m}` : "H"), { size: 13, fill: INK, italic: L.H !== undefined ? symbolic(L.H) : !values }));
  }

  // The range along the ground.
  if (show.range !== false && m.range > 0.01) {
    const y = Y(0) + 38;
    parts.push(`<path d="M${r2(X(0))} ${r2(y - 5)}V${r2(y + 5)}M${r2(X(m.range))} ${r2(y - 5)}V${r2(y + 5)}M${r2(X(0))} ${r2(y)}H${r2(X(m.range))}" stroke="${INK}" stroke-width="1.3"/>`);
    const text = L.L ?? (values ? `L = ${num(m.range)} ${U.m}` : "L");
    const gap = textWidth(text, 13) + 14;
    parts.push(`<rect x="${r2(X(m.range / 2) - gap / 2)}" y="${r2(y - 9)}" width="${r2(gap)}" height="18" fill="#ffffff"/>`);
    parts.push(label(X(m.range / 2), y + 5, text, { anchor: "middle", size: 13, fill: INK, italic: L.L !== undefined ? symbolic(L.L) : !values }));
  }

  // The launch: the ball, its speed and the angle.
  // Velocities drawn along the drawn path (each axis has its own scale), their length by speed.
  const vLen = Math.min(70, plotW * 0.18) / Math.max(v0, 1);
  const drawn = (vx: number, vy: number): [number, number] => {
    const dx = vx * sx, dy = vy * sy, d = Math.hypot(dx, dy) || 1, len = Math.hypot(vx, vy) * vLen;
    return [(dx / d) * len, (dy / d) * len];
  };
  const ox = X(0), oy = Y(m.h0);
  const [l0x, l0y] = drawn(m.vx, m.vy);
  parts.push(arrow(ox, oy, ox + l0x, oy - l0y, CURVES[1], 2.6));
  parts.push(label(ox + l0x + 6, oy - l0y - 6, L.v0 ?? (values ? `v_0 = ${num(v0)} ${U.ms}` : "v_0"), { size: 13, fill: CURVES[1], italic: L.v0 !== undefined ? symbolic(L.v0) : !values }));
  if (Math.abs(angle) > 0.5) {
    const r = 30, a = Math.atan2(l0y, l0x);
    parts.push(`<path d="M${r2(ox + r)} ${r2(oy)}A${r} ${r} 0 0 ${angle > 0 ? 0 : 1} ${r2(ox + r * Math.cos(a))} ${r2(oy - r * Math.sin(a))}" fill="none" stroke="${INK}" stroke-width="1.3"/>`);
    parts.push(`<path d="M${r2(ox)} ${r2(oy)}H${r2(ox + r + 14)}" stroke="${MUTED}" stroke-width="1" stroke-dasharray="3 3"/>`);
    // A narrow angle has no room inside its arc: its name goes just past the arc's end, on the dashed line's side.
    const mid = a / 2, narrow = Math.abs(angle) < 28;
    const [lx, ly] = narrow ? [ox + r + 5, oy + (angle > 0 ? 14 : -6)] : [ox + (r + 10) * Math.cos(mid), oy - (r + 10) * Math.sin(mid) + 4];
    parts.push(label(lx, ly, L.angle ?? (values ? `${num(angle)}°` : "α"), { size: 12, fill: INK, italic: L.angle !== undefined ? symbolic(L.angle) : !values }));
  }
  parts.push(`<circle cx="${r2(ox)}" cy="${r2(oy)}" r="6" fill="#ffffff" stroke="${INK}" stroke-width="2"/>`);

  // The velocity at a chosen moment, with its components.
  if (typeof fig.at === "number" && fig.at > 0 && fig.at < m.time) {
    const p = projectileAt(m, fig.at);
    const px = X(p.x), py = Y(p.y);
    parts.push(`<circle cx="${r2(px)}" cy="${r2(py)}" r="5" fill="${CURVES[2]}"/>`);
    const [lx, ly] = drawn(p.vx, p.vy);
    if (show.components) {
      parts.push(arrow(px, py, px + lx, py, CURVES[2], 1.8, "5 4"));
      parts.push(arrow(px, py, px, py - ly, CURVES[2], 1.8, "5 4"));
      parts.push(label(px + lx + 5, py + 4, "v_x", { size: 12, fill: CURVES[2], italic: true }));
      parts.push(label(px + 6, py - ly + (p.vy > 0 ? -4 : 14), "v_y", { size: 12, fill: CURVES[2], italic: true }));
    }
    parts.push(arrow(px, py, px + lx, py - ly, CURVES[2], 2.4));
    parts.push(label(px + lx + 6, py - ly + (p.vy > 0 ? -6 : 16), L.v ?? (values ? `v = ${num(Math.hypot(p.vx, p.vy))} ${U.ms}` : "v"), { size: 13, fill: CURVES[2], italic: L.v !== undefined ? symbolic(L.v) : !values }));
    if (values) parts.push(label(px - 9, py - 9, `t = ${num(p.t)} ${U.s}`, { anchor: "end", size: 12, fill: MUTED }));
  }

  const alt = fig.alt ?? `A body thrown at ${num(v0)} m/s and ${num(angle)}°${m.h0 ? ` from ${num(m.h0)} m` : ""}`;
  return { svg: svgDocument(W, Math.round(H), `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: Math.round(H) };
}
