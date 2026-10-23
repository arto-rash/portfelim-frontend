import type { AtomModelFigure, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";

/**
 * Models of the atom as physics books tell their story: Thomson's — a sphere
 * of positive charge with electrons sitting in it; Rutherford's experiment —
 * α-particles through a gold foil, most straight on, a few turned aside near
 * a nucleus, one now and then thrown back; Bohr's — electrons on fixed
 * orbits, one jumping between two of them, a photon leaving (falling) or
 * coming in (rising).
 */

/** A wavy photon from one point to another, an arrowhead at its end. */
function photon(parts: string[], x1: number, y1: number, x2: number, y2: number, color: string) {
  const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len, nx = -uy, ny = ux;
  let d = `M${r2(x1)} ${r2(y1)}`;
  for (let i = 1; i <= 60; i++) {
    const t = (i / 60) * (len - 12), w = 5 * Math.sin((t / len) * Math.PI * 8);
    d += `L${r2(x1 + ux * t + nx * w)} ${r2(y1 + uy * t + ny * w)}`;
  }
  parts.push(`<path d="${d}" fill="none" stroke="${color}" stroke-width="1.8"/>`, arrow(x1 + ux * (len - 14), y1 + uy * (len - 14), x2, y2, color, 1.8));
}

export function renderAtomModel(fig: AtomModelFigure): Rendered {
  const parts: string[] = [];
  const W = 440, H = 300;
  const model = fig.model === "rutherford" || fig.model === "bohr" ? fig.model : "thomson";

  if (model === "thomson") {
    // The "plum pudding": positive charge spread through the sphere, electrons in it.
    const cx = 220, cy = 150, R = 110;
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="#fde2e2" stroke="${CURVES[1]}" stroke-width="2"/>`);
    for (const [x, y] of [[-60, -40], [10, -70], [60, -20], [-20, 10], [40, 50], [-70, 40], [-10, 75], [75, 25]] as const) parts.push(label(cx + x, cy + y + 6, "+", { anchor: "middle", size: 16, fill: CURVES[1] }));
    for (const [x, y] of [[-30, -50], [40, -45], [-60, 0], [20, 0], [70, -5], [-40, 60], [30, 70], [0, -90]] as const) {
      parts.push(`<circle cx="${cx + x}" cy="${cy + y}" r="9" fill="${CURVES[0]}"/>`, label(cx + x, cy + y + 4, "−", { anchor: "middle", size: 12, fill: "#ffffff" }));
    }
  } else if (model === "rutherford") {
    // A narrow beam from the source onto the foil. Most α-particles go straight through, each on its own
    // line; a few passing near a nucleus are turned aside, now and then one is thrown back. The zinc
    // sulphide screen goes all the way round the foil (the microscope could be moved round it), with
    // only a gap where the beam comes in, so even a particle thrown back lands on it.
    const fx = 240, fy = 150, R = 122, gap = 12;
    const on = (deg: number, r = R) => [fx + r * Math.cos((deg * Math.PI) / 180), fy - r * Math.sin((deg * Math.PI) / 180)] as const;
    const [g1x, g1y] = on(180 - gap), [g2x, g2y] = on(180 + gap);
    parts.push(`<path d="M${r2(g2x)} ${r2(g2y)}A${R} ${R} 0 1 0 ${r2(g1x)} ${r2(g1y)}" fill="none" stroke="#86efac" stroke-width="9" stroke-opacity="0.55"/>`);
    parts.push(`<rect x="10" y="${fy - 22}" width="44" height="44" rx="4" fill="#4b5563" stroke="${INK}" stroke-width="1.6"/><rect x="48" y="${fy - 6}" width="8" height="12" fill="#1f2937"/>`, label(30, fy + 40, "α", { anchor: "middle", size: 15, fill: INK }));
    for (const dy of [-5, 0, 5]) parts.push(`<path d="M50 ${fy + dy}H${fx - 4}" stroke="${CURVES[0]}" stroke-width="1.4"/>`);
    parts.push(`<rect x="${fx - 4}" y="${fy - 60}" width="8" height="120" fill="#fde68a" stroke="#b45309" stroke-width="1.2"/>`);
    for (const dy of [-45, -22, 0, 22, 45]) parts.push(`<circle cx="${fx}" cy="${fy + dy}" r="2.5" fill="${CURVES[1]}"/>`);
    const flash = (x: number, y: number) => parts.push(`<circle cx="${r2(x)}" cy="${r2(y)}" r="3.5" fill="#fef08a" stroke="#16a34a" stroke-width="1"/>`);
    // Straight on, each on its own line.
    for (const dy of [-5, 5]) {
      const ex = fx + Math.sqrt(R * R - dy * dy);
      parts.push(arrow(fx + 4, fy + dy, ex - 8, fy + dy, CURVES[0], 1.6));
      flash(ex, fy + dy);
    }
    // Turned aside near the middle nucleus: a little, a lot, and once thrown back.
    for (const [deg, color] of [[8, CURVES[0]], [-30, CURVES[2]], [55, CURVES[2]], [155, CURVES[3]]] as const) {
      const [sx, sy] = on(deg, 4), [ex, ey] = on(deg, R - 8), [hx, hy] = on(deg);
      parts.push(arrow(sx, sy, ex, ey, color, 1.6));
      flash(hx, hy);
    }
    parts.push(label(fx, fy + 78, "Au", { anchor: "middle", size: 13, fill: "#b45309" }));
  } else {
    // Orbits n = 1, 2, 3… round the nucleus; an electron jumping between two, its photon on the way out or in.
    const cx = 170, cy = 150, n = Math.max(2, Math.min(5, Math.round(fig.orbits ?? 4)));
    const from = Math.max(1, Math.min(n, Math.round(fig.from ?? 3))), to = Math.max(1, Math.min(n, Math.round(fig.to ?? 2)));
    const R = (k: number) => 22 + k * 26;
    parts.push(`<circle cx="${cx}" cy="${cy}" r="12" fill="${CURVES[1]}"/>`, label(cx, cy + 5, "+", { anchor: "middle", size: 14, fill: "#ffffff" }));
    for (let k = 1; k <= n; k++) {
      parts.push(`<circle cx="${cx}" cy="${cy}" r="${R(k)}" fill="none" stroke="${MUTED}" stroke-width="1.2"/>`, label(cx + R(k) * 0.71 + 4, cy - R(k) * 0.71 - 2, `n = ${k}`, { size: 10, fill: MUTED }));
    }
    if (from !== to) {
      const a = -0.35, [x1, y1] = [cx + R(from) * Math.cos(a), cy + R(from) * Math.sin(a)], [x2, y2] = [cx + R(to) * Math.cos(a), cy + R(to) * Math.sin(a)];
      parts.push(`<circle cx="${r2(x1)}" cy="${r2(y1)}" r="6" fill="#ffffff" stroke="${CURVES[0]}" stroke-width="1.6" stroke-dasharray="2 2"/>`, `<circle cx="${r2(x2)}" cy="${r2(y2)}" r="6" fill="${CURVES[0]}"/>`);
      parts.push(arrow(x1 + (x2 - x1) * 0.15, y1 + (y2 - y1) * 0.15, x1 + (x2 - x1) * 0.8, y1 + (y2 - y1) * 0.8, CURVES[0], 1.8));
      // Falling inward gives off a photon; rising outward takes one in.
      const out = to < from, px = cx + R(n) + 40, py = y2 - 30;
      if (out) photon(parts, x2 + 8, y2, px + 60, py, CURVES[3]);
      else photon(parts, px + 60, py, x1 + 10, y1 - 4, CURVES[3]);
      parts.push(label(px + 66, py - 8, "hν", { size: 14, fill: CURVES[3], italic: true }));
    }
  }
  const alt = fig.alt ?? ({ thomson: "Thomson's model of the atom", rutherford: "Rutherford's scattering experiment", bohr: "Bohr's model of the atom" } as const)[model];
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
