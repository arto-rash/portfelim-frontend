import type { ChargesFigure, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, formatNumber, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { unitsFor } from "./units";

/**
 * Electric charges as physics books draw them: one to three point charges
 * and their field lines — traced along the field itself, out of the positive
 * charges and into the negative — with the Coulomb force between the first
 * two (F = k·|q₁q₂|/r²); or a uniform field between two charged plates
 * (E = U/d) and the force on a charge in it (F = qE). chargesFacts gives
 * the numbers, as the backend checks answers (App\Support\Charges).
 */

const K = 9e9;
const clamp = (n: unknown, lo: number, hi: number, fallback: number) => (typeof n === "number" && Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback);
const SUP: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
/** A number as books write it: plainly, or with a power of ten when very small or large (4·10⁻⁵). */
export const num = (n: number) => {
  if (n === 0 || (Math.abs(n) >= 0.01 && Math.abs(n) < 1e6)) return formatNumber(Number(n.toPrecision(3)));
  const exp = Math.floor(Math.log10(Math.abs(n))), mant = Number((n / 10 ** exp).toPrecision(3));
  return `${formatNumber(mant)}·10${String(exp).split("").map((c) => SUP[c]).join("")}`;
};

export type ChargesFacts = { setup: "points" | "plates"; charges: { x: number; y: number; q: number }[]; r: number | null; force: number | null; field: number | null; value: number | null };

/** Charges in nC and places in cm; plates' voltage in V and gap in cm. Forces in N, the field in V/m. */
export function chargesFacts(fig: ChargesFigure): ChargesFacts {
  const u = fig.unknown ?? "";
  if (fig.setup === "plates") {
    const U = clamp(fig.voltage, 0.001, 1e7, 100), d = clamp(fig.gap, 0.01, 1000, 2), q = clamp(fig.charge, -1e6, 1e6, 2) || 2;
    const field = U / (d / 100), force = Math.abs(q) * 1e-9 * field;
    return { setup: "plates", charges: [{ x: 0, y: 0, q }], r: null, force, field, value: u === "E" ? field : u === "F" ? force : null };
  }
  const raw = (Array.isArray(fig.charges) ? fig.charges : []).slice(0, 3).map((c) => ({ x: clamp(c?.x, -1000, 1000, 0), y: clamp(c?.y, -1000, 1000, 0), q: clamp(c?.q, -1e6, 1e6, 1) || 1 }));
  const charges = raw.length ? raw : [{ x: 0, y: 0, q: 2 }, { x: 3, y: 0, q: -2 }];
  const [a, b] = charges;
  const r = b ? Math.hypot(b.x - a.x, b.y - a.y) : null;
  const force = b && r ? (K * Math.abs(a.q * b.q) * 1e-18) / (r / 100) ** 2 : null;
  return { setup: "points", charges, r, force, field: null, value: u === "F" ? force : u === "r" ? r : null };
}

export function renderCharges(fig: ChargesFigure): Rendered {
  const f = chargesFacts(fig);
  const U = unitsFor(fig.lang);
  const values = !!fig.show?.values, unknown = fig.unknown ?? "";
  const say = (key: string, book: string, text: string) => (unknown === key ? `${book} = ?` : values ? `${book} = ${text}` : book);
  const it = (key: string) => !values && unknown !== key;
  const parts: string[] = [];
  const W = 460;
  // A charge in nC, or in μC from a thousand nC up, as problems give it.
  const charge = (q: number) => (Math.abs(q) >= 1000 ? `${num(q / 1000)} ${U.uC}` : `${num(q)} ${U.nC}`);

  if (f.setup === "plates") {
    // The plates, + above and − below; the field's arrows down between them; the charge and the force on it.
    const H = 280, x0 = 80, x1 = 380, top = 60, bottom = 220;
    parts.push(`<rect x="${x0}" y="${top - 10}" width="${x1 - x0}" height="10" fill="${CURVES[1]}"/><rect x="${x0}" y="${bottom}" width="${x1 - x0}" height="10" fill="${CURVES[0]}"/>`);
    for (let x = x0 + 20; x < x1; x += 30) parts.push(label(x, top - 16, "+", { anchor: "middle", size: 14, fill: CURVES[1] }), label(x, bottom + 26, "−", { anchor: "middle", size: 14, fill: CURVES[0] }));
    for (let x = x0 + 30; x < x1 - 10; x += 60) if (Math.abs(x - 230) > 40) parts.push(arrow(x, top + 6, x, bottom - 6, MUTED, 1.4));
    const q = f.charges[0].q, cy = (top + bottom) / 2;
    parts.push(`<circle cx="230" cy="${cy}" r="13" fill="${q > 0 ? CURVES[1] : CURVES[0]}"/>`, label(230, cy + 5, q > 0 ? "+" : "−", { anchor: "middle", size: 16, fill: "#ffffff" }));
    parts.push(arrow(230, cy + (q > 0 ? 14 : -14), 230, cy + (q > 0 ? 62 : -62), CURVES[2], 2.6));
    parts.push(label(240, cy + (q > 0 ? 50 : -44), say("F", "F", `${num(f.force ?? 0)} ${U.N}`), { size: 13, fill: CURVES[2], italic: it("F") }));
    parts.push(label(250, cy - 16, values ? `q = ${charge(q)}` : "q", { size: 13, fill: INK, italic: !values }));
    // U and d at the side, E above.
    const dx = x1 + 22;
    parts.push(`<path d="M${dx - 4} ${top}H${dx + 4}M${dx - 4} ${bottom}H${dx + 4}M${dx} ${top}V${bottom}" stroke="${INK}" stroke-width="1.3"/>`);
    parts.push(label(dx + 6, cy + 5, values ? `d = ${num(fig.gap ?? 2)} ${U.cm}` : "d", { size: 13, fill: INK, italic: !values }));
    parts.push(label(x0 - 10, cy + 5, values ? `U = ${num(fig.voltage ?? 100)} ${U.V}` : "U", { anchor: "end", size: 13, fill: INK, italic: !values }));
    parts.push(label(x0, 24, say("E", "E", `${num(f.field ?? 0)} ${U.vm}`), { size: 13, fill: INK, italic: it("E") }));
    return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, fig.alt ?? "A uniform field between two plates"), width: W, height: H };
  }

  // Points: fitted to the page, the field traced from each charge.
  const H = 320, pad = 70;
  const cx = f.charges.map((c) => c.x), cy = f.charges.map((c) => c.y);
  const spanX = Math.max(...cx) - Math.min(...cx), spanY = Math.max(...cy) - Math.min(...cy);
  const scale = Math.min((W - 2 * pad) / (spanX || 1), (H - 2 * pad) / (spanY || 1), 60);
  const mx = (Math.max(...cx) + Math.min(...cx)) / 2, my = (Math.max(...cy) + Math.min(...cy)) / 2;
  const X = (x: number) => W / 2 + (x - mx) * scale, Y = (y: number) => H / 2 - (y - my) * scale;
  const pos = f.charges.map((c) => ({ px: X(c.x), py: Y(c.y), q: c.q }));
  const fieldAt = (x: number, y: number): [number, number] => {
    let ex = 0, ey = 0;
    for (const c of pos) {
      const dx = x - c.px, dy = y - c.py, d2 = dx * dx + dy * dy, d = Math.sqrt(d2) || 1e-9;
      ex += (c.q * dx) / (d2 * d);
      ey += (c.q * dy) / (d2 * d);
    }
    return [ex, ey];
  };
  if (fig.show?.lines !== false) {
    const anyPositive = pos.some((c) => c.q > 0);
    const sources = pos.filter((c) => (anyPositive ? c.q > 0 : c.q < 0));
    const dir = anyPositive ? 1 : -1;
    for (const s of sources) {
      const n = Math.max(8, Math.min(16, Math.round(8 * Math.abs(s.q) / Math.max(...pos.map((c) => Math.abs(c.q))) + 4)));
      for (let k = 0; k < n; k++) {
        const a = (2 * Math.PI * (k + 0.5)) / n;
        let x = s.px + 16 * Math.cos(a), y = s.py + 16 * Math.sin(a);
        const pts: [number, number][] = [[x, y]];
        for (let step = 0; step < 900; step++) {
          const [ex, ey] = fieldAt(x, y), e = Math.hypot(ex, ey) || 1;
          x += (dir * 2.2 * ex) / e;
          y += (dir * 2.2 * ey) / e;
          pts.push([x, y]);
          if (x < -40 || x > W + 40 || y < -40 || y > H + 40) break;
          if (pos.some((c) => c !== s && Math.hypot(x - c.px, y - c.py) < 15 && Math.sign(c.q) !== Math.sign(s.q))) break;
        }
        parts.push(`<path d="${pts.map(([px, py], i) => `${i ? "L" : "M"}${r2(px)} ${r2(py)}`).join("")}" fill="none" stroke="${MUTED}" stroke-width="1.2"/>`);
        // An arrowhead a third of the way along, pointing the field's way.
        const m = Math.min(pts.length - 2, Math.max(1, Math.round(pts.length * (pts.length > 60 ? 0.35 : 0.5))));
        if (pts.length > 12) {
          const [x1, y1] = pts[m - 1], [x2, y2] = pts[m + 1];
          const ang = Math.atan2((y2 - y1) * dir, (x2 - x1) * dir), [hx, hy] = pts[m];
          parts.push(`<path d="M${r2(hx + 6 * Math.cos(ang))} ${r2(hy + 6 * Math.sin(ang))}L${r2(hx - 4 * Math.cos(ang) - 4 * Math.sin(ang))} ${r2(hy - 4 * Math.sin(ang) + 4 * Math.cos(ang))}L${r2(hx - 4 * Math.cos(ang) + 4 * Math.sin(ang))} ${r2(hy - 4 * Math.sin(ang) - 4 * Math.cos(ang))}Z" fill="${MUTED}"/>`);
        }
      }
    }
  }
  // The distance between the first two, and the forces they feel (equal and opposite).
  if (pos.length >= 2) {
    const [a, b] = pos, d = Math.hypot(b.px - a.px, b.py - a.py) || 1, ux = (b.px - a.px) / d, uy = (b.py - a.py) / d;
    const attract = a.q * b.q < 0;
    const s = attract ? 1 : -1;
    parts.push(arrow(a.px + ux * 16 * s, a.py + uy * 16 * s, a.px + ux * 58 * s, a.py + uy * 58 * s, CURVES[2], 2.4));
    parts.push(arrow(b.px - ux * 16 * s, b.py - uy * 16 * s, b.px - ux * 58 * s, b.py - uy * 58 * s, CURVES[2], 2.4));
    parts.push(label((a.px + b.px) / 2, (a.py + b.py) / 2 - 12, say("F", "F", `${num(f.force ?? 0)} ${U.N}`), { anchor: "middle", size: 13, fill: CURVES[2], italic: it("F") }));
    const off = 34, nx = -uy * off, ny = ux * off;
    parts.push(`<path d="M${r2(a.px + nx)} ${r2(a.py + ny)}L${r2(b.px + nx)} ${r2(b.py + ny)}M${r2(a.px + nx * 0.8)} ${r2(a.py + ny * 0.8)}L${r2(a.px + nx * 1.2)} ${r2(a.py + ny * 1.2)}M${r2(b.px + nx * 0.8)} ${r2(b.py + ny * 0.8)}L${r2(b.px + nx * 1.2)} ${r2(b.py + ny * 1.2)}" stroke="${INK}" stroke-width="1.2"/>`);
    parts.push(label((a.px + b.px) / 2 + nx, (a.py + b.py) / 2 + ny + 16, say("r", "r", `${num(f.r ?? 0)} ${U.cm}`), { anchor: "middle", size: 13, fill: INK, italic: it("r") }));
  }
  pos.forEach((c, i) => {
    parts.push(`<circle cx="${r2(c.px)}" cy="${r2(c.py)}" r="13" fill="${c.q > 0 ? CURVES[1] : CURVES[0]}"/>`, label(c.px, c.py + 5, c.q > 0 ? "+" : "−", { anchor: "middle", size: 16, fill: "#ffffff" }));
    parts.push(label(c.px, c.py - 20, values ? `q_${i + 1} = ${charge(c.q)}` : `q_${i + 1}`, { anchor: "middle", size: 12, fill: INK, italic: !values }));
  });
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}"><defs><clipPath id="ch-page"><rect width="${W}" height="${H}"/></clipPath></defs><g clip-path="url(#ch-page)">${parts.join("")}</g></g>`, fig.alt ?? "Electric charges and their field lines"), width: W, height: H };
}
