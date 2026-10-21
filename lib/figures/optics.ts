import type { OpticsFigure, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, formatNumber, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { unitsFor } from "./units";

/**
 * Light bending, traced as it really goes: a ray crossing from one medium
 * into another (Snell's law, n₁·sin α = n₂·sin β), reflected back wholly past
 * the critical angle; a ray through a glass prism, bent at both faces; an
 * object before one or two thin lenses, its rays and the image each lens
 * makes (1/f = 1/d + 1/d′). What the student finds is written "?";
 * opticsFacts gives it, as the backend checks it (App\Support\Optics).
 */

export const OPTICS_LIMITS = { n: [1, 3], angle: [0, 89], apex: [10, 90], f: [1, 1000], x: [-2000, 2000], h: [0.1, 500] } as const;

const clamp = (n: unknown, lo: number, hi: number, fallback: number) => (typeof n === "number" && Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback);
const num = (n: number) => formatNumber(Math.round(n * 100) / 100);
const rad = (d: number) => (d * Math.PI) / 180, deg = (r: number) => (r * 180) / Math.PI;

type V = [number, number];
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1];

/** A unit ray direction bent at a surface whose normal faces the incoming light, from index n1 into n2; null past the critical angle. */
function bend(d: V, normal: V, n1: number, n2: number): V | null {
  const eta = n1 / n2, cos = -dot(normal, d), sin2 = eta * eta * (1 - cos * cos);
  if (sin2 > 1) return null;
  return add([d[0] * eta, d[1] * eta], normal, eta * cos - Math.sqrt(1 - sin2));
}
const mirror = (d: V, normal: V): V => add(d, normal, -2 * dot(d, normal));

export type LensImage = { x: number; h: number; real: boolean; atInfinity: boolean };
export type OpticsFacts =
  | { setup: "refraction"; n1: number; n2: number; alpha: number; beta: number | null; critical: number | null; value: number | null }
  | { setup: "prism"; n: number; apex: number; i: number; r1: number; r2: number; exit: number | null; deviation: number | null; value: number | null }
  | { setup: "lenses"; lenses: { x: number; f: number }[]; object: { x: number; h: number }; images: LensImage[]; value: number | null };

/** The image a thin lens of focal length f at lens makes of a point at x (heights by its magnification). */
function image(lens: { x: number; f: number }, from: { x: number; h: number }): LensImage {
  const d = lens.x - from.x;
  if (Math.abs(1 / lens.f - 1 / d) < 1e-9) return { x: Infinity, h: 0, real: false, atInfinity: true };
  const d2 = 1 / (1 / lens.f - 1 / d);
  return { x: lens.x + d2, h: (-d2 / d) * from.h, real: d2 > 0, atInfinity: false };
}

export function opticsFacts(fig: OpticsFigure): OpticsFacts {
  const unknown = fig.unknown ?? "";
  if (fig.setup === "prism") {
    const n = clamp(fig.n, OPTICS_LIMITS.n[0], OPTICS_LIMITS.n[1], 1.5);
    const apex = clamp(fig.apex, OPTICS_LIMITS.apex[0], OPTICS_LIMITS.apex[1], 60);
    const i = clamp(fig.angle, OPTICS_LIMITS.angle[0], OPTICS_LIMITS.angle[1], 40);
    const r1 = deg(Math.asin(Math.sin(rad(i)) / n));
    const r2 = apex - r1;
    const s = n * Math.sin(rad(r2));
    const exit = Math.abs(s) <= 1 ? deg(Math.asin(s)) : null;
    const deviation = exit === null ? null : i + exit - apex;
    const value = unknown === "deviation" ? deviation : null;
    return { setup: "prism", n, apex, i, r1, r2, exit, deviation, value };
  }
  if (fig.setup === "lenses") {
    const raw = (Array.isArray(fig.lenses) ? fig.lenses : []).slice(0, 2).map((l) => ({ x: clamp(l?.x, OPTICS_LIMITS.x[0], OPTICS_LIMITS.x[1], 0), f: clamp(Math.abs(l?.f ?? 10), OPTICS_LIMITS.f[0], OPTICS_LIMITS.f[1], 10) * (l?.f < 0 ? -1 : 1) }));
    const lenses = (raw.length ? raw : [{ x: 0, f: 10 }]).sort((a, b) => a.x - b.x);
    const object = { x: clamp(fig.object?.x, OPTICS_LIMITS.x[0], lenses[0].x - 0.1, lenses[0].x - 30), h: clamp(fig.object?.h, OPTICS_LIMITS.h[0], OPTICS_LIMITS.h[1], 4) };
    const images: LensImage[] = [];
    let from: { x: number; h: number } = object;
    for (const l of lenses) {
      const im = image(l, from);
      images.push(im);
      if (im.atInfinity) break;
      from = im;
    }
    const last = images[images.length - 1];
    const value = unknown === "image" && images.length === lenses.length && !last.atInfinity ? last.x - lenses[lenses.length - 1].x : null;
    return { setup: "lenses", lenses, object, images, value };
  }
  const n1 = clamp(fig.n1, OPTICS_LIMITS.n[0], OPTICS_LIMITS.n[1], 1);
  const n2 = clamp(fig.n2, OPTICS_LIMITS.n[0], OPTICS_LIMITS.n[1], 1.5);
  const alpha = clamp(fig.angle, OPTICS_LIMITS.angle[0], OPTICS_LIMITS.angle[1], 40);
  const critical = n1 > n2 ? deg(Math.asin(n2 / n1)) : null;
  const s = (n1 * Math.sin(rad(alpha))) / n2;
  const beta = s <= 1 ? deg(Math.asin(s)) : null;
  const value = ({ beta, critical } as Record<string, number | null>)[unknown] ?? null;
  return { setup: "refraction", n1, n2, alpha, beta, critical, value };
}

function sayer(fig: OpticsFigure) {
  const values = !!fig.show?.values;
  const unknown = fig.unknown ?? "";
  const names = fig.labels ?? {};
  const name = (key: string, book: string) => names[key]?.trim() || book;
  return {
    say: (key: string, book: string, text: string) => (unknown === key ? `${name(key, book)} = ?` : values ? `${name(key, book)} = ${text}` : name(key, book)),
    italic: (key: string) => !values && unknown !== key,
    values,
    unknown,
  };
}

/** An angle's arc at a point between two directions (page coordinates), and its name past the arc. */
function arc(parts: string[], at: V, from: V, to: V, r: number, text: string, italic: boolean) {
  const a = Math.atan2(from[1], from[0]), b = Math.atan2(to[1], to[0]);
  let delta = b - a;
  while (delta > Math.PI) delta -= 2 * Math.PI;
  while (delta < -Math.PI) delta += 2 * Math.PI;
  const p = add(at, [Math.cos(a), Math.sin(a)], r), q = add(at, [Math.cos(b), Math.sin(b)], r);
  parts.push(`<path d="M${r2(p[0])} ${r2(p[1])}A${r} ${r} 0 0 ${delta > 0 ? 1 : 0} ${r2(q[0])} ${r2(q[1])}" fill="none" stroke="${INK}" stroke-width="1.2"/>`);
  const m = a + delta / 2, t = add(at, [Math.cos(m), Math.sin(m)], r + 14);
  parts.push(label(t[0], t[1] + 4, text, { anchor: "middle", size: 13, fill: INK, italic }));
}

/** A ray drawn as a line with an arrowhead half way along. */
function ray(parts: string[], a: V, b: V, color = CURVES[1], dashed = false) {
  parts.push(`<path d="M${r2(a[0])} ${r2(a[1])}L${r2(b[0])} ${r2(b[1])}" stroke="${color}" stroke-width="2.2"${dashed ? ' stroke-dasharray="5 4"' : ""}/>`);
  if (!dashed) {
    const m = add(a, [b[0] - a[0], b[1] - a[1]], 0.55), d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    parts.push(arrow(m[0] - ((b[0] - a[0]) / d) * 18, m[1] - ((b[1] - a[1]) / d) * 18, m[0], m[1], color, 0.1));
  }
}

function renderRefraction(f: Extract<OpticsFacts, { setup: "refraction" }>, fig: OpticsFigure) {
  const S = sayer(fig);
  const W = 440, H = 300, P: V = [220, 150], L = 130;
  const parts: string[] = [];
  // The denser medium tinted, the boundary, the normal.
  const denseBelow = f.n2 >= f.n1;
  parts.push(`<rect x="20" y="${denseBelow ? 150 : 10}" width="400" height="140" fill="#e7f0ff"/>`);
  parts.push(`<path d="M20 150H420" stroke="${INK}" stroke-width="1.8"/><path d="M220 18V282" stroke="${MUTED}" stroke-width="1.2" stroke-dasharray="5 4"/>`);
  parts.push(label(28, 32, S.say("n1", "n_1", num(f.n1)), { size: 13, fill: INK, italic: S.italic("n1") }));
  parts.push(label(28, 280, S.say("n2", "n_2", num(f.n2)), { size: 13, fill: INK, italic: S.italic("n2") }));
  // At the critical angle when it is asked: the refracted ray grazes the boundary.
  const alpha = S.unknown === "critical" && f.critical !== null ? f.critical : f.alpha;
  const inc: V = [Math.sin(rad(alpha)), Math.cos(rad(alpha))];
  const start = add(P, inc, -L);
  ray(parts, start, P);
  const up: V = [0, -1], down: V = [0, 1];
  arc(parts, P, up, [-inc[0], -inc[1]], 34, S.unknown === "critical" ? S.say("critical", "α_0", `${num(f.critical ?? 0)}°`) : S.say("alpha", "α", `${num(f.alpha)}°`), S.unknown === "critical" ? false : S.italic("alpha"));
  const beta = S.unknown === "critical" ? 90 : f.beta;
  if (beta === null) {
    // Past the critical angle: all the light comes back.
    const back: V = [inc[0], -inc[1]];
    ray(parts, P, add(P, back, L));
    arc(parts, P, up, back, 46, S.say("gamma", "γ", `${num(alpha)}°`), S.italic("gamma"));
  } else {
    const out: V = [Math.sin(rad(beta)), Math.cos(rad(beta))];
    ray(parts, P, add(P, out, L));
    if (beta < 89.5) arc(parts, P, down, out, 34, S.say("beta", "β", `${num(beta)}°`), S.italic("beta"));
    if (fig.show?.reflected) ray(parts, P, add(P, [inc[0], -inc[1]], L * 0.8), CURVES[1], true);
  }
  return { body: parts.join(""), W, H };
}

function renderPrism(f: Extract<OpticsFacts, { setup: "prism" }>, fig: OpticsFigure) {
  const S = sayer(fig);
  const W = 460, top: V = [230, 40], hgt = 210;
  const half = hgt * Math.tan(rad(f.apex / 2));
  const BL: V = [top[0] - half, top[1] + hgt], BR: V = [top[0] + half, top[1] + hgt];
  const parts: string[] = [];
  parts.push(`<path d="M${r2(top[0])} ${top[1]}L${r2(BL[0])} ${r2(BL[1])}L${r2(BR[0])} ${r2(BR[1])}Z" fill="#e7f0ff" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`);
  // The apex angle.
  arc(parts, top, [BL[0] - top[0], BL[1] - top[1]], [BR[0] - top[0], BR[1] - top[1]], 26, S.say("apex", "φ", `${num(f.apex)}°`), S.italic("apex"));
  const a2 = rad(f.apex / 2);
  // Outward normals of the two faces, and where the ray meets the first: a little below its middle.
  const nL: V = [-Math.cos(a2), -Math.sin(a2)], nR: V = [Math.cos(a2), -Math.sin(a2)];
  const M1 = add(top, [BL[0] - top[0], BL[1] - top[1]], 0.58);
  // The incoming ray, i from the normal, rising toward the face.
  const inward: V = [-nL[0], -nL[1]];
  const ci = Math.cos(rad(f.i)), si = Math.sin(rad(f.i));
  const d0: V = [inward[0] * ci + inward[1] * si, -inward[0] * si + inward[1] * ci];
  ray(parts, add(M1, d0, -120), M1);
  parts.push(`<path d="M${r2(M1[0] + nL[0] * 50)} ${r2(M1[1] + nL[1] * 50)}L${r2(M1[0] - nL[0] * 40)} ${r2(M1[1] - nL[1] * 40)}" stroke="${MUTED}" stroke-dasharray="4 4"/>`);
  arc(parts, M1, nL, [-d0[0], -d0[1]], 30, S.say("i", "i", `${num(f.i)}°`), S.italic("i"));
  const d1 = bend(d0, nL, 1, f.n)!;
  // Where it meets the second face (or the base, if it reflects there).
  const hit = (p: V, d: V, a: V, b: V): V | null => {
    const e: V = [b[0] - a[0], b[1] - a[1]], den = d[0] * e[1] - d[1] * e[0];
    if (Math.abs(den) < 1e-9) return null;
    const t = ((a[0] - p[0]) * e[1] - (a[1] - p[1]) * e[0]) / den, u = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / den;
    return t > 1e-6 && u >= 0 && u <= 1 ? add(p, d, t) : null;
  };
  const M2 = hit(M1, d1, top, BR) ?? hit(M1, d1, BL, BR);
  if (M2) {
    ray(parts, M1, M2);
    const onRight = Math.abs((M2[0] - top[0]) * (BR[1] - top[1]) - (M2[1] - top[1]) * (BR[0] - top[0])) < 1;
    const d2 = onRight ? bend(d1, [-nR[0], -nR[1]], f.n, 1) : null;
    if (onRight) parts.push(`<path d="M${r2(M2[0] - nR[0] * 40)} ${r2(M2[1] - nR[1] * 40)}L${r2(M2[0] + nR[0] * 50)} ${r2(M2[1] + nR[1] * 50)}" stroke="${MUTED}" stroke-dasharray="4 4"/>`);
    if (d2) {
      const end = add(M2, d2, 130);
      ray(parts, M2, end);
      // The deviation: the first ray carried on, dashed, against the ray that leaves.
      parts.push(`<path d="M${r2(M1[0])} ${r2(M1[1])}L${r2(M1[0] + d0[0] * 260)} ${r2(M1[1] + d0[1] * 260)}" stroke="${MUTED}" stroke-width="1.2" stroke-dasharray="6 5"/>`);
      parts.push(label(end[0] + 6, end[1] - 6, S.say("deviation", "δ", `${num(f.deviation ?? 0)}°`), { size: 13, fill: INK, italic: S.italic("deviation") }));
    } else if (onRight) {
      // Reflected wholly at the second face.
      const r = mirror(d1, nR);
      const M3 = hit(M2, r, BL, BR) ?? add(M2, r, 60);
      ray(parts, M2, M3);
    }
  }
  return { body: parts.join(""), W, H: top[1] + hgt + 40 };
}

function renderLenses(f: Extract<OpticsFacts, { setup: "lenses" }>, fig: OpticsFigure) {
  const S = sayer(fig);
  const U = unitsFor(fig.lang);
  const W = 520, axisY = 160, H = 330, padX = 30;
  const parts: string[] = [];
  const last = f.images[f.images.length - 1];
  // The page spans the object, the lenses, their foci and the images that lie near enough.
  const xs = [f.object.x, ...f.lenses.flatMap((l) => [l.x, l.x - Math.abs(l.f), l.x + Math.abs(l.f)])];
  const span0 = Math.max(...xs) - Math.min(...xs);
  for (const im of f.images) if (!im.atInfinity && Math.abs(im.x - f.lenses[0].x) < span0 * 2.5) xs.push(im.x);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const sx = (W - 2 * padX) / (x1 - x0 || 1);
  const X = (x: number) => padX + (x - x0) * sx;
  const hMax = Math.max(f.object.h, ...f.images.filter((i) => !i.atInfinity && Math.abs(i.x - f.lenses[0].x) < span0 * 2.5).map((i) => Math.abs(i.h)));
  const sy = 110 / (hMax || 1);
  const Y = (h: number) => axisY - h * sy;
  parts.push(`<path d="M10 ${axisY}H${W - 10}" stroke="${MUTED}" stroke-width="1.2"/>`);

  // The lenses: converging with arrowheads out, diverging with them in; their foci marked F.
  f.lenses.forEach((l, i) => {
    const x = X(l.x), top = axisY - 130, bot = axisY + 130, out = l.f > 0;
    parts.push(`<path d="M${r2(x)} ${top}V${bot}" stroke="${INK}" stroke-width="2.2"/>`);
    parts.push(out
      ? `<path d="M${r2(x - 7)} ${top + 10}L${r2(x)} ${top}L${r2(x + 7)} ${top + 10}M${r2(x - 7)} ${bot - 10}L${r2(x)} ${bot}L${r2(x + 7)} ${bot - 10}" fill="none" stroke="${INK}" stroke-width="2"/>`
      : `<path d="M${r2(x - 7)} ${top - 8}L${r2(x)} ${top}L${r2(x + 7)} ${top - 8}M${r2(x - 7)} ${bot + 8}L${r2(x)} ${bot}L${r2(x + 7)} ${bot + 8}" fill="none" stroke="${INK}" stroke-width="2"/>`);
    const sub = f.lenses.length > 1 ? `_${i + 1}` : "";
    parts.push(label(x, top - 14, S.say(`f${i + 1}`, `F${sub}`, `${num(Math.abs(l.f))} ${U.cm}`), { anchor: "middle", size: 12, fill: INK, italic: S.italic(`f${i + 1}`) }));
    for (const fx of [l.x - Math.abs(l.f), l.x + Math.abs(l.f)]) {
      parts.push(`<circle cx="${r2(X(fx))}" cy="${axisY}" r="3" fill="${INK}"/>`);
      parts.push(label(X(fx), axisY + 18, `F${sub}`, { anchor: "middle", size: 11, fill: MUTED, italic: true }));
    }
  });

  // The object, and the images: an intermediate one thin and dashed, the last one solid (dashed if virtual).
  const arrowUp = (x: number, h: number, color: string, dashed: boolean, w = 2.6) => parts.push(arrow(X(x), axisY, X(x), Y(h), color, w, dashed ? "5 4" : ""));
  arrowUp(f.object.x, f.object.h, INK, false);
  f.images.forEach((im, i) => {
    if (im.atInfinity || Math.abs(im.x - f.lenses[0].x) > span0 * 2.5) return;
    const isLast = i === f.images.length - 1;
    arrowUp(im.x, im.h, isLast ? CURVES[2] : MUTED, !im.real || !isLast, isLast ? 2.6 : 1.6);
    if (isLast && S.unknown === "image") parts.push(label(X(im.x) + 6, Y(im.h) + (im.h > 0 ? -6 : 16), "?", { size: 14, fill: CURVES[2], italic: false }));
  });

  // Two rays from the object's top, traced through every lens: one parallel to the axis, one through the first lens's centre.
  const L0 = f.lenses[0];
  const startY = f.object.h;
  for (const slope0 of [0, (0 - startY) / (L0.x - f.object.x)]) {
    let x = f.object.x, y = startY, k = slope0;
    for (const l of f.lenses) {
      const ny = y + k * (l.x - x);
      ray(parts, [X(x), Y(y)], [X(l.x), Y(ny)], CURVES[1]);
      x = l.x;
      y = ny;
      k = k - y / l.f;
    }
    // On to the page's edge; back, dashed, to a virtual image it seems to come from.
    const xEnd = x1 + (x1 - x0) * 0.05;
    ray(parts, [X(x), Y(y)], [X(xEnd), Y(y + k * (xEnd - x))], CURVES[1]);
    if (!last.atInfinity && !last.real && last.x < x) parts.push(`<path d="M${r2(X(x))} ${r2(Y(y))}L${r2(X(last.x))} ${r2(Y(y + k * (last.x - x)))}" stroke="${CURVES[1]}" stroke-width="1.2" stroke-dasharray="5 4"/>`);
  }

  // The distances as the problem gives them.
  if (S.values) {
    const y = axisY + 44, a = X(f.object.x), b = X(L0.x);
    parts.push(`<path d="M${r2(a)} ${y - 4}V${y + 4}M${r2(b)} ${y - 4}V${y + 4}M${r2(a)} ${y}H${r2(b)}" stroke="${MUTED}" stroke-width="1.2"/>`);
    parts.push(label((a + b) / 2, y + 16, `d = ${num(L0.x - f.object.x)} ${U.cm}`, { anchor: "middle", size: 12, fill: INK }));
    if (f.lenses.length > 1) {
      const c = X(f.lenses[1].x);
      parts.push(`<path d="M${r2(b)} ${y - 4}V${y + 4}M${r2(c)} ${y - 4}V${y + 4}M${r2(b)} ${y}H${r2(c)}" stroke="${MUTED}" stroke-width="1.2"/>`);
      parts.push(label((b + c) / 2, y + 16, `l = ${num(f.lenses[1].x - L0.x)} ${U.cm}`, { anchor: "middle", size: 12, fill: INK }));
    }
  }
  return { body: parts.join(""), W, H };
}

export function renderOptics(fig: OpticsFigure): Rendered {
  const f = opticsFacts(fig);
  const { body, W, H } = f.setup === "prism" ? renderPrism(f, fig) : f.setup === "lenses" ? renderLenses(f, fig) : renderRefraction(f, fig);
  const alt = fig.alt ?? ({ refraction: "A ray of light crossing into another medium", prism: "A ray of light through a glass prism", lenses: "An object before thin lenses and its image" } as const)[f.setup];
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}"><defs><clipPath id="op-page"><rect width="${W}" height="${H}"/></clipPath></defs><g clip-path="url(#op-page)">${body}</g></g>`, alt), width: W, height: H };
}
