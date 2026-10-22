import type { KeplerFigure, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { astroName, astroUnits, num, pos } from "./astro";

/**
 * Kepler's laws as the books draw them. The first: an ellipse with the Sun
 * at a focus, the perihelion and aphelion distances, a = (r_p + r_a)/2 and
 * e = (r_a − r_p)/(r_a + r_p). The second: two shaded sectors swept in the
 * same time, a wide short one at perihelion and a long thin one at aphelion
 * (worked out with Kepler's equation, so their areas are truly equal), the
 * speeds there in the ratio (1 + e)/(1 − e). The third: two bodies round one
 * star, T²/a³ the same for both. keplerFacts gives the numbers, as the
 * backend checks them (App\Support\Astro).
 */

export function keplerFacts(fig: KeplerFigure) {
  if (fig.setup === "third") {
    const a1 = pos(fig.a1, 1), t1 = pos(fig.t1, 1);
    const k = (t1 * t1) / (a1 * a1 * a1);
    const a2 = fig.unknown === "a2" ? Math.cbrt((pos(fig.t2, 11.86) ** 2) / k) : pos(fig.a2, 5.2);
    const t2 = fig.unknown === "a2" ? pos(fig.t2, 11.86) : Math.sqrt(k * a2 ** 3);
    const all: Record<string, number> = { T2: t2, a2 };
    return { a1, t1, a2, t2, value: all[fig.unknown ?? ""] ?? null };
  }
  if (fig.setup === "areas") {
    const e = Math.min(0.9, Math.max(0, typeof fig.e === "number" && Number.isFinite(fig.e) ? fig.e : 0.6));
    const ratio = (1 + e) / (1 - e);
    return { e, ratio, value: fig.unknown === "ratio" ? ratio : null };
  }
  let rp = pos(fig.rp, 0.983), ra = pos(fig.ra, 1.017);
  if (rp > ra) [rp, ra] = [ra, rp];
  const a = (rp + ra) / 2, e = (ra - rp) / (ra + rp);
  const all: Record<string, number> = { a, e, rp, ra };
  return { rp, ra, a, e, value: all[fig.unknown ?? ""] ?? null };
}

/** The eccentric anomaly E for a mean anomaly M (radians): Kepler's equation M = E − e·sin E. */
export function eccentricAnomaly(M: number, e: number): number {
  let E = e < 0.8 ? M : Math.PI;
  for (let i = 0; i < 30; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  return E;
}

export function renderKepler(fig: KeplerFigure): Rendered {
  const lang = fig.lang ?? "az";
  const U = astroUnits(lang);
  const values = !!fig.show?.values, unknown = fig.unknown ?? "";
  const say = (key: string, book: string, text: string) => (unknown === key ? `${book} = ?` : values ? `${book} = ${text}` : book);
  const parts: string[] = [];
  const sun = (x: number, y: number, r = 10) => `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r}" fill="#fcd34d" stroke="#f59e0b" stroke-width="1.2"/>`;
  let W = 480, H = 280;
  if (fig.setup === "third") {
    const f = keplerFacts(fig) as { a1: number; t1: number; a2: number; t2: number };
    W = 460;
    H = 320;
    // Not to scale (a square root of a), so a near orbit is not lost inside a far one; the numbers go in a key.
    const cx = 230, cy = 170, rad = (a: number) => 135 * Math.sqrt(a / Math.max(f.a1, f.a2));
    parts.push(sun(cx, cy, 11), label(cx, cy + 26, astroName("sun", lang), { anchor: "middle", size: 11, fill: INK }));
    const names = fig.names ?? [];
    [[f.a1, f.t1, 32, "1", "a1", "T1"], [f.a2, f.t2, 205, "2", "a2", "T2"]].forEach(([a, t, deg, n, ka, kt], i) => {
      const r = Math.max(26, rad(a as number)), th = ((deg as number) * Math.PI) / 180;
      const x = cx + r * Math.cos(th), y = cy - r * Math.sin(th);
      parts.push(`<circle cx="${cx}" cy="${cy}" r="${r2(r)}" fill="none" stroke="${CURVES[i]}" stroke-width="1.3" stroke-dasharray="${i ? "6 4" : ""}"/>`);
      parts.push(`<path d="M${cx} ${cy}L${r2(x)} ${r2(y)}" stroke="${CURVES[i]}" stroke-width="1"/>`, `<circle cx="${r2(x)}" cy="${r2(y)}" r="6" fill="${CURVES[i]}" stroke="${INK}" stroke-width="0.8"/>`);
      const name = names[i]?.trim() || (n as string);
      const out = th > Math.PI / 2 && th < (3 * Math.PI) / 2 ? -1 : 1;
      parts.push(label(x + out * 10, y - 10, name, { anchor: out > 0 ? "start" : "end", size: 13, fill: INK }));
      const sub = i ? "_2" : "_1";
      // The key: each body's a and T, the unknown "?", numbers when the values are shown.
      const ta = say(ka as string, `a${sub}`, `${num(a as number)} ${U.au}`), tt = say(kt as string, `T${sub}`, `${num(t as number)} ${U.y}`);
      parts.push(label(12, 22 + i * 20, `${name}:  ${ta};  ${tt}`, { size: 13, fill: CURVES[i] }));
    });
  } else {
    const isAreas = fig.setup === "areas";
    const f = keplerFacts(fig) as { e: number; a?: number; rp?: number; ra?: number; ratio?: number };
    const e = f.e;
    const k = Math.sqrt(1 - e * e);
    const A = Math.min(190, 112 / Math.max(k, 1e-6)), B = A * k;
    const cx = 240, cy = 140;
    const fx = cx + A * e;
    parts.push(`<ellipse cx="${cx}" cy="${cy}" rx="${r2(A)}" ry="${r2(B)}" fill="none" stroke="${INK}" stroke-width="1.6"/>`);
    parts.push(`<path d="M${r2(cx - A)} ${cy}H${r2(cx + A)}" stroke="${MUTED}" stroke-width="0.8" stroke-dasharray="3 3"/>`);
    const P = (E: number) => [cx + A * Math.cos(E), cy - B * Math.sin(E)];
    if (isAreas) {
      // Two sectors in the same time: mean anomaly ±20° round perihelion and round aphelion.
      const dM = (20 * Math.PI) / 180;
      for (const [M0, n] of [[0, 1], [Math.PI, 2]] as const) {
        const E1 = eccentricAnomaly(M0 - dM, e), E2 = eccentricAnomaly(M0 + dM, e);
        const [x1, y1] = P(E1), [x2, y2] = P(E2);
        parts.push(`<path d="M${r2(fx)} ${cy}L${r2(x1)} ${r2(y1)}A${r2(A)} ${r2(B)} 0 0 0 ${r2(x2)} ${r2(y2)}Z" fill="${CURVES[n - 1]}" fill-opacity="0.22" stroke="${CURVES[n - 1]}" stroke-width="1"/>`);
        const [mx, my] = P(eccentricAnomaly(M0, e));
        parts.push(label(fx + (mx - fx) * 0.62, cy + (my - cy) * 0.62 + 4, `S_${n}`, { anchor: "middle", size: 13, fill: CURVES[n - 1] }));
        parts.push(label(mx + (n === 1 ? 10 : -10), my - 14, "Δt", { anchor: n === 1 ? "start" : "end", size: 12, fill: INK }));
      }
      // The speeds at the two ends, in their true ratio.
      const v1 = 64, v2 = Math.max(8, v1 / (f.ratio ?? 1));
      parts.push(arrow(cx + A, cy, cx + A, cy - v1, CURVES[0], 2.2), label(cx + A + 8, cy - v1 + 6, unknown === "ratio" ? "v_1 / v_2 = ?" : "v_1", { size: 13, fill: CURVES[0] }));
      parts.push(arrow(cx - A, cy, cx - A, cy + v2, CURVES[1], 2.2), label(cx - A - 8, cy + v2 + 6, "v_2", { anchor: "end", size: 13, fill: CURVES[1] }));
      if (values) parts.push(label(12, 22, `e = ${num(e)}`, { size: 13, fill: INK }));
    } else {
      // The planet somewhere on its way, the distances to the Sun at both ends measured below the axis.
      const [px, py] = P(2.1);
      parts.push(`<circle cx="${r2(px)}" cy="${r2(py)}" r="6" fill="${CURVES[0]}" stroke="${INK}" stroke-width="0.8"/>`);
      const unit = fig.unit === "mkm" ? U.mkm : U.au;
      const dim = (x0: number, x1: number, y: number, text: string, color: string) => {
        parts.push(`<path d="M${r2(x0)} ${y - 5}V${y + 5}M${r2(x1)} ${y - 5}V${y + 5}M${r2(x0)} ${y}H${r2(x1)}" stroke="${color}" stroke-width="1.2"/>`);
        parts.push(label((x0 + x1) / 2, y + 17, text, { anchor: "middle", size: 12, fill: color }));
      };
      const g = f as { rp: number; ra: number; a: number; e: number };
      // The distance asked for is "?"; with the other two the student works it out.
      const showA = values || unknown === "a" || unknown === "rp" || unknown === "ra";
      dim(fx, cx + A, cy + B + 18, say("rp", "r_p", `${num(g.rp)} ${unit}`), CURVES[1]);
      dim(cx - A, fx, cy + B + 46, say("ra", "r_a", `${num(g.ra)} ${unit}`), CURVES[2]);
      if (showA) {
        // a: half the long axis, from the aphelion end to the centre, measured above the axis.
        const y = cy - 22;
        parts.push(`<path d="M${r2(cx - A)} ${y - 5}V${y + 5}M${cx} ${y - 5}V${y + 5}M${r2(cx - A)} ${y}H${cx}" stroke="${CURVES[3]}" stroke-width="1.2"/>`);
        parts.push(label(cx - A / 2, y - 8, say("a", "a", `${num(g.a)} ${unit}`), { anchor: "middle", size: 12, fill: CURVES[3] }));
      }
      if (unknown === "e" || values) parts.push(label(12, 22, unknown === "e" ? "e = ?" : `e = ${num(g.e)}`, { size: 13, fill: INK }));
      parts.push(label(cx + A + 6, cy - 8, astroName("perihelion", lang), { size: 11, fill: MUTED }), label(cx - A - 6, cy - 8, astroName("aphelion", lang), { anchor: "end", size: 11, fill: MUTED }));
      H = Math.ceil(cy + B + 80);
    }
    parts.push(sun(fx, cy), `<circle cx="${r2(cx - A * e)}" cy="${cy}" r="2" fill="${MUTED}"/>`);
    if (isAreas) H = Math.ceil(cy + Math.max(B, 64) + 30);
  }
  const alt = fig.alt ?? ({ orbit: "An elliptical orbit with the Sun at a focus", areas: "Equal areas swept in equal times", third: "Two orbits round one star: Kepler's third law" } as const)[fig.setup];
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
