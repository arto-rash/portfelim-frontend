import type { Rendered, VectorsFigure } from "./types";
import { CURVES, FONT, GRID, INK, MUTED, esc, formatNumber, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { unitsFor } from "./units";

/**
 * Vectors as physics books draw them: two forces (or velocities) from one
 * point and their resultant by the parallelogram rule, or the second drawn
 * from the first one's tip (the triangle rule); one vector split into its x
 * and y components; a boat crossing a river, its own velocity across and
 * the current's along, the resultant between. vectorFacts gives the
 * resultant's size and angle, as the backend checks answers
 * (App\Support\Vectors).
 */

const num = (n: number) => formatNumber(Math.round(n * 100) / 100);
const rad = (d: number) => (d * Math.PI) / 180;

export function vectorFacts(fig: VectorsFigure) {
  const raw = (fig.vectors && fig.vectors.length ? fig.vectors : fig.setup === "components" ? [{ size: 10, angle: 30 }] : fig.setup === "river" ? [{ size: 4, angle: 90 }, { size: 3, angle: 0 }] : [{ size: 3, angle: 0 }, { size: 4, angle: 90 }]).slice(0, fig.setup === "components" ? 1 : 2);
  const vs = raw.map((v) => ({ size: Math.abs(v.size) || 1, angle: v.angle ?? 0 }));
  const x = vs.reduce((s, v) => s + v.size * Math.cos(rad(v.angle)), 0), y = vs.reduce((s, v) => s + v.size * Math.sin(rad(v.angle)), 0);
  const size = Math.hypot(x, y), angle = (Math.atan2(y, x) * 180) / Math.PI;
  const all: Record<string, number> = { R: size, angle, x, y };
  return { vectors: vs, x, y, size, angle, value: all[fig.unknown ?? ""] ?? null };
}

export function renderVectors(fig: VectorsFigure): Rendered {
  const f = vectorFacts(fig);
  const U = unitsFor(fig.lang);
  const values = !!fig.show?.values, unknown = fig.unknown ?? "";
  const q = fig.quantity === "v" || fig.setup === "river" ? "v" : "F";
  const unit = q === "v" ? U.ms : U.N;
  const say = (key: string, book: string, v: number, u = unit) => (unknown === key ? `${book} = ?` : values ? `${book} = ${num(v)} ${u}` : book);
  const W = 440, H = 320, parts: string[] = [];
  // Scale so the biggest tip fits.
  const tips = [[f.x, f.y], ...f.vectors.map((v) => [v.size * Math.cos(rad(v.angle)), v.size * Math.sin(rad(v.angle))])];
  const span = Math.max(...tips.map(([a, b]) => Math.hypot(a, b)), 1e-9);
  const k = 200 / span, ox = fig.setup === "river" ? 120 : 140, oy = 240;
  const P = (x: number, y: number): [number, number] => [ox + x * k, oy - y * k];
  if (fig.show?.grid !== false && fig.setup !== "river") {
    for (let gx = ox % 40; gx < W; gx += 40) parts.push(`<path d="M${r2(gx)} 10V${H - 10}" stroke="${GRID}"/>`);
    for (let gy = oy % 40; gy < H; gy += 40) parts.push(`<path d="M10 ${r2(gy)}H${W - 10}" stroke="${GRID}"/>`);
  }
  if (fig.setup === "river") {
    // The river's banks, the current along it, the boat's own velocity across, the resultant between.
    parts.push(`<rect x="20" y="${oy - 220}" width="${W - 40}" height="220" fill="#dbeafe"/><path d="M20 ${oy}H${W - 20}M20 ${oy - 220}H${W - 20}" stroke="#78716c" stroke-width="3"/>`);
  }
  const [b0, b1] = f.vectors;
  const at = (v: { size: number; angle: number }, from: [number, number] = [0, 0]): [number, number] => [from[0] + v.size * Math.cos(rad(v.angle)), from[1] + v.size * Math.sin(rad(v.angle))];
  // A point the names keep away from: the middle of everything drawn, so each name sits on its arrow's outer side.
  const centre = P(f.x / 2, f.y / 2);
  const draw = (from: [number, number], to: [number, number], color: string, text: string, dash = "", w = 2.6, away: [number, number] = centre) => {
    const [x1, y1] = P(...from), [x2, y2] = P(...to);
    parts.push(arrow(x1, y1, x2, y2, color, w, dash));
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    let nx = -(y2 - y1) / len, ny = (x2 - x1) / len;
    if (nx * ((x1 + x2) / 2 - away[0]) + ny * ((y1 + y2) / 2 - away[1]) < 0) [nx, ny] = [-nx, -ny];
    parts.push(label((x1 + x2) / 2 + nx * 14, (y1 + y2) / 2 + ny * 14 + 4, text, { anchor: nx > 0.3 ? "start" : nx < -0.3 ? "end" : "middle", size: 13, fill: color, italic: !values }));
  };
  const book = (i: number) => (q === "v" && fig.setup === "river" ? (i ? "v_c" : "v_b") : `${q}_${i + 1}`);
  if (fig.setup === "components") {
    const tip = at(b0);
    parts.push(`<path d="M${r2(P(tip[0], 0)[0])} ${r2(P(tip[0], 0)[1])}V${r2(P(...tip)[1])}H${r2(P(0, tip[1])[0])}" fill="none" stroke="${MUTED}" stroke-dasharray="4 4"/>`);
    draw([0, 0], [tip[0], 0], CURVES[0], say("x", `${q}_x`, f.x), "", 2);
    draw([0, 0], [0, tip[1]], CURVES[2], say("y", `${q}_y`, f.y), "", 2);
    draw([0, 0], tip, CURVES[1], values ? `${q} = ${num(b0.size)} ${unit}` : q);
    parts.push(label(P(0, 0)[0] + 34, P(0, 0)[1] - 8, `${num(b0.angle)}°`, { size: 12, fill: INK }));
  } else {
    const t0 = at(b0), t1 = fig.rule === "triangle" || fig.setup === "river" ? at(b1, fig.setup === "river" ? [0, 0] : t0) : at(b1);
    draw([0, 0], t0, CURVES[0], values ? `${book(0)} = ${num(b0.size)} ${unit}` : book(0));
    draw(fig.rule === "triangle" ? t0 : [0, 0], fig.rule === "triangle" ? t1 : at(b1), CURVES[2], values ? `${book(1)} = ${num(b1.size)} ${unit}` : book(1));
    if (fig.rule !== "triangle") {
      // The parallelogram's other two sides, dashed.
      const s = at(b1), r: [number, number] = [f.x, f.y];
      parts.push(`<path d="M${r2(P(...t0)[0])} ${r2(P(...t0)[1])}L${r2(P(...r)[0])} ${r2(P(...r)[1])}L${r2(P(...s)[0])} ${r2(P(...s)[1])}" fill="none" stroke="${MUTED}" stroke-dasharray="5 4"/>`);
    }
    // The resultant's name away from the second vector, toward the first.
    draw([0, 0], [f.x, f.y], CURVES[1], say("R", fig.setup === "river" ? "v" : "R", f.size), "", 3, P(...at(b1)));
    if (unknown === "angle") parts.push(label(P(0, 0)[0] + 40, P(0, 0)[1] - 14, "α = ?", { size: 13, fill: INK }));
  }
  parts.push(`<circle cx="${ox}" cy="${oy}" r="4" fill="${INK}"/>`);
  const alt = fig.alt ?? `Vectors: ${f.vectors.map((v) => `${num(v.size)} at ${num(v.angle)}°`).join(", ")}`;
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
