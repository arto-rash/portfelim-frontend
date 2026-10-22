import type { Rendered, SkyFigure } from "./types";
import { CURVES, FONT, INK, MUTED, esc, label, r2, svgDocument } from "./svg";
import { astroName, astroUnits, finite, num, pos } from "./astro";

/**
 * The sky as the books draw it. The northern sky round Polaris: the Big
 * Dipper (its pointers Merak–Dubhe led on to Polaris), the Little Dipper and
 * Cassiopeia, from the stars' real places (J2000) as we see them facing
 * north. Star trails: arcs round the pole, 15° for each hour the camera was
 * open. The celestial sphere: the horizon, the pole at the latitude's height,
 * the celestial equator and a star's daily path, its highest point at
 * h = 90° − φ + δ. skyFacts gives the numbers, as the backend checks them
 * (App\Support\Astro).
 */

type Star = { ra: number; dec: number; mag: number };
const S = (ra: number, dec: number, mag: number): Star => ({ ra, dec, mag });

/** Right ascension and declination in degrees, and the magnitude. */
const STARS = {
  dubhe: S(165.93, 61.75, 1.8), merak: S(165.46, 56.38, 2.4), phecda: S(178.46, 53.69, 2.4), megrez: S(183.86, 57.03, 3.3),
  alioth: S(193.51, 55.96, 1.8), mizar: S(200.98, 54.93, 2.2), alkaid: S(206.89, 49.31, 1.9),
  polaris: S(37.95, 89.26, 2.0), yildun: S(263.05, 86.59, 4.4), epsUmi: S(251.49, 82.04, 4.2), zetaUmi: S(236.01, 77.79, 4.3),
  kochab: S(222.68, 74.16, 2.1), pherkad: S(230.18, 71.83, 3.0), etaUmi: S(244.38, 75.76, 5.0),
  caph: S(2.29, 59.15, 2.3), schedar: S(10.13, 56.54, 2.2), navi: S(14.18, 60.72, 2.2), ruchbah: S(21.45, 60.24, 2.7), segin: S(28.6, 63.67, 3.4),
};
type StarId = keyof typeof STARS;
const LINES: [StarId, StarId][] = [
  ["dubhe", "merak"], ["merak", "phecda"], ["phecda", "megrez"], ["megrez", "dubhe"], ["megrez", "alioth"], ["alioth", "mizar"], ["mizar", "alkaid"],
  ["polaris", "yildun"], ["yildun", "epsUmi"], ["epsUmi", "zetaUmi"], ["zetaUmi", "kochab"], ["kochab", "pherkad"], ["pherkad", "etaUmi"], ["etaUmi", "zetaUmi"],
  ["caph", "schedar"], ["schedar", "navi"], ["navi", "ruchbah"], ["ruchbah", "segin"],
];

export function skyFacts(fig: SkyFigure) {
  if (fig.setup === "trails") {
    const hours = pos(fig.hours, 3);
    const all: Record<string, number> = { hours, angle: 15 * hours };
    return { hours, angle: 15 * hours, value: all[fig.unknown ?? ""] ?? null };
  }
  if (fig.setup === "sphere") {
    const lat = Math.max(0, Math.min(90, finite(fig.lat, 40))), dec = Math.max(-90, Math.min(90, finite(fig.dec, 20)));
    // South of the zenith when δ < φ; north of it otherwise.
    const upper = dec <= lat ? 90 - lat + dec : 90 + lat - dec;
    const lower = lat + dec - 90;
    const all: Record<string, number> = { h: upper, phi: lat, delta: dec, pole: lat };
    return { lat, dec, upper, lower, circumpolar: lower > 0, rises: lower > -180 && upper > 0 && lower <= 0, value: all[fig.unknown ?? ""] ?? null };
  }
  return { value: null };
}

export function renderSky(fig: SkyFigure): Rendered {
  const lang = fig.lang ?? "az";
  const values = !!fig.show?.values, unknown = fig.unknown ?? "";
  const parts: string[] = [];
  let W = 460, H = 420;
  if (fig.setup === "trails") {
    const f = skyFacts(fig) as { hours: number; angle: number };
    H = 360;
    const cx = 230, cy = 170;
    // Trails at fixed radii and start angles, so the same figure prints the same; counterclockwise facing north.
    const radii = [28, 46, 63, 79, 97, 112, 128, 146, 160], starts = [200, 35, 120, 300, 250, 80, 170, 15, 330];
    const sweep = Math.min(f.angle, 359.5) * (Math.PI / 180);
    radii.forEach((r, k) => {
      const a0 = (starts[k] * Math.PI) / 180, a1 = a0 + sweep;
      const p = (a: number) => [cx + r * Math.cos(a), cy - r * Math.sin(a)];
      const [x0, y0] = p(a0), [x1, y1] = p(a1);
      parts.push(`<path d="M${r2(x0)} ${r2(y0)}A${r} ${r} 0 ${sweep > Math.PI ? 1 : 0} 0 ${r2(x1)} ${r2(y1)}" fill="none" stroke="${k === 5 ? CURVES[0] : MUTED}" stroke-width="${k === 5 ? 2.2 : 1.3}"/>`);
      if (k === 5) {
        // The measured trail: its angle at the pole.
        parts.push(`<path d="M${cx} ${cy}L${r2(x0)} ${r2(y0)}M${cx} ${cy}L${r2(x1)} ${r2(y1)}" stroke="${CURVES[0]}" stroke-width="1" stroke-dasharray="4 3"/>`);
        const am = (a0 + a1) / 2, ra = 34;
        parts.push(`<path d="M${r2(cx + ra * Math.cos(a0))} ${r2(cy - ra * Math.sin(a0))}A${ra} ${ra} 0 ${sweep > Math.PI ? 1 : 0} 0 ${r2(cx + ra * Math.cos(a1))} ${r2(cy - ra * Math.sin(a1))}" fill="none" stroke="${CURVES[1]}" stroke-width="1.6"/>`);
        const text = unknown === "angle" ? "α = ?" : values || unknown === "hours" ? `α = ${num(f.angle, 1)}°` : "α";
        parts.push(label(cx + (ra + 22) * Math.cos(am), cy - (ra + 22) * Math.sin(am) + 4, text, { anchor: "middle", size: 13, fill: CURVES[1] }));
      }
    });
    parts.push(`<circle cx="${cx}" cy="${cy}" r="3.4" fill="${INK}"/>`, label(cx + 8, cy - 8, astroName("polaris", lang), { size: 11, fill: INK }));
    parts.push(`<path d="M10 ${H - 30}Q120 ${H - 46} 230 ${H - 36}T450 ${H - 32}V${H}H10Z" fill="#d1d5db"/>`, label(cx, H - 10, astroName("north", lang), { anchor: "middle", size: 12, fill: INK }));
    const U = astroUnits(lang);
    parts.push(label(12, 22, unknown === "hours" ? "t = ?" : values || unknown === "angle" ? `t = ${num(f.hours, 2)} ${U.h}` : "t", { size: 13, fill: CURVES[1] }));
  } else if (fig.setup === "sphere") {
    const f = skyFacts(fig) as { lat: number; dec: number; upper: number };
    W = 460;
    H = 380;
    const cx = 230, cy = 190, R = 150;
    // Math axes (y up) round the observer at the centre; S on the right, N on the left.
    const X = (x: number) => cx + x, Y = (y: number) => cy - y;
    const phi = (f.lat * Math.PI) / 180, del = (f.dec * Math.PI) / 180;
    const ax = [-Math.cos(phi), Math.sin(phi)], pp = [Math.sin(phi), Math.cos(phi)];
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="#f8fafc" stroke="${INK}" stroke-width="1.4"/>`);
    parts.push(`<ellipse cx="${cx}" cy="${cy}" rx="${R}" ry="22" fill="#d1fae5" fill-opacity="0.6" stroke="#059669" stroke-width="1.2"/>`);
    parts.push(label(X(R) - 4, Y(0) + 38, astroName("horizon", lang), { anchor: "end", size: 11, fill: "#059669" }));
    parts.push(`<path d="M${cx} ${cy - R}V${cy + R}" stroke="${MUTED}" stroke-width="0.9" stroke-dasharray="3 3"/>`, label(cx, cy - R - 8, `Z (${astroName("zenith", lang)})`, { anchor: "middle", size: 12, fill: INK }));
    parts.push(label(X(-R) - 8, cy + 5, NS[lang][0], { anchor: "end", size: 13, fill: INK }), label(X(R) + 8, cy + 5, NS[lang][1], { size: 13, fill: INK }));
    // The axis of the world, P at the latitude's height over the north point.
    parts.push(`<path d="M${r2(X(-ax[0] * (R + 16)))} ${r2(Y(-ax[1] * (R + 16)))}L${r2(X(ax[0] * (R + 16)))} ${r2(Y(ax[1] * (R + 16)))}" stroke="${INK}" stroke-width="1.6"/>`);
    parts.push(label(X(ax[0] * (R + 28)), Y(ax[1] * (R + 28)) + 4, "P", { anchor: "middle", size: 13, fill: INK }));
    // The celestial equator and the star's daily path, both across the axis (seen edge-on).
    const across = (off: number, half: number, color: string, dash: string, w: number) => {
      const m = [ax[0] * off, ax[1] * off];
      return `<path d="M${r2(X(m[0] - pp[0] * half))} ${r2(Y(m[1] - pp[1] * half))}L${r2(X(m[0] + pp[0] * half))} ${r2(Y(m[1] + pp[1] * half))}" stroke="${color}" stroke-width="${w}"${dash ? ` stroke-dasharray="${dash}"` : ""}/>`;
    };
    parts.push(across(0, R, "#dc2626", "5 3", 1.2));
    parts.push(label(X(pp[0] * R) + 6, Y(pp[1] * R) - 4, astroName("celequator", lang), { size: 11, fill: "#dc2626" }));
    parts.push(across(R * Math.sin(del), R * Math.cos(del), "#f59e0b", "", 2.4));
    // Its highest point and the arcs: φ at N, h at S (or at N when the star passes north of the zenith).
    const top = [ax[0] * R * Math.sin(del) + pp[0] * R * Math.cos(del), ax[1] * R * Math.sin(del) + pp[1] * R * Math.cos(del)];
    parts.push(`<circle cx="${r2(X(top[0]))}" cy="${r2(Y(top[1]))}" r="5" fill="#f59e0b" stroke="${INK}" stroke-width="1"/>`);
    const arc = (from: number, to: number, r: number, color: string, text: string) => {
      const a = (from * Math.PI) / 180, b = (to * Math.PI) / 180, m = (a + b) / 2;
      parts.push(`<path d="M${r2(X(r * Math.cos(a)))} ${r2(Y(r * Math.sin(a)))}A${r} ${r} 0 0 ${b > a ? 0 : 1} ${r2(X(r * Math.cos(b)))} ${r2(Y(r * Math.sin(b)))}" fill="none" stroke="${color}" stroke-width="1.6"/>`);
      parts.push(label(X((r + 16) * Math.cos(m)), Y((r + 16) * Math.sin(m)) + 4, text, { anchor: "middle", size: 13, fill: color }));
    };
    const say = (key: string, book: string, v: number) => (unknown === key ? `${book} = ?` : values ? `${book} = ${num(v, 1)}°` : book);
    arc(180, 180 - f.lat, 52, CURVES[0], say("phi", "φ", f.lat));
    const topDeg = (Math.atan2(top[1], top[0]) * 180) / Math.PI;
    if (top[1] > 0) arc(topDeg < 90 ? 0 : 180, topDeg, 86, CURVES[1], say("h", "h", f.upper));
    parts.push(label(X(top[0]) + (top[0] >= 0 ? 10 : -10), Y(top[1]) - 8, say("delta", "δ", f.dec), { anchor: top[0] >= 0 ? "start" : "end", size: 13, fill: "#b45309" }));
    parts.push(`<circle cx="${cx}" cy="${cy}" r="3" fill="${INK}"/>`);
  } else {
    // Facing north: the pole in the middle, a star's hour angle turning it counterclockwise.
    const cx = 230, cy = 205, k = 455;
    const lst = 180 + finite(fig.turn, 0);
    const at = (s: Star) => {
      const r = k * Math.tan(((90 - s.dec) * Math.PI) / 360), h = ((lst - s.ra) * Math.PI) / 180;
      return [cx - r * Math.sin(h), cy - r * Math.cos(h)];
    };
    const xy = Object.fromEntries(Object.entries(STARS).map(([id, s]) => [id, at(s)])) as Record<StarId, number[]>;
    for (const [a, b] of LINES) parts.push(`<path d="M${r2(xy[a][0])} ${r2(xy[a][1])}L${r2(xy[b][0])} ${r2(xy[b][1])}" stroke="#94a3b8" stroke-width="1.2"/>`);
    // The pointers: from Merak through Dubhe, about five times their distance, to Polaris.
    const [mx, my] = xy.merak, [px, py] = xy.polaris;
    parts.push(`<path d="M${r2(mx)} ${r2(my)}L${r2(px)} ${r2(py)}" stroke="${CURVES[0]}" stroke-width="1.2" stroke-dasharray="5 4"/>`);
    for (const [id, s] of Object.entries(STARS) as [StarId, Star][]) {
      const [x, y] = xy[id], r = Math.max(1.6, 4.8 - 0.75 * s.mag);
      parts.push(`<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(id === "polaris" ? r + 1 : r)}" fill="${INK}"/>`);
    }
    const mid = (ids: readonly StarId[]) => [ids.reduce((t, i) => t + xy[i][0], 0) / ids.length, ids.reduce((t, i) => t + xy[i][1], 0) / ids.length];
    // Polaris named on the side away from the Little Dipper, which hangs from it.
    const [ux, uy] = mid(["zetaUmi", "kochab", "etaUmi"]);
    const away = ux > px ? -1 : 1;
    parts.push(label(px + away * 10, py + (uy > py ? -8 : 16), fig.ask ? "?" : astroName("polaris", lang), { anchor: away > 0 ? "start" : "end", size: 12, fill: fig.ask ? CURVES[1] : INK }));
    if (fig.show?.names !== false) {
      for (const [word, ids, gap] of [["uma", ["megrez", "alioth", "phecda"], 46], ["umi", ["kochab", "pherkad", "etaUmi"], 28], ["cas", ["schedar", "navi", "ruchbah"], 36]] as const) {
        // Each name past its stars, on the side away from the pole.
        const [x, y] = mid(ids), d = Math.hypot(x - cx, y - cy) || 1;
        parts.push(label(x + ((x - cx) / d) * gap, y + ((y - cy) / d) * gap + 4, astroName(word, lang), { anchor: "middle", size: 12, fill: MUTED }));
      }
    }
  }
  const alt = fig.alt ?? ({ dipper: "The Big and Little Dippers and Cassiopeia round Polaris", trails: "Star trails round the celestial pole", sphere: "The celestial sphere: the horizon, the pole, the equator and a star's daily path" } as const)[fig.setup];
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}

const NS = { az: ["Şimal", "Cənub"], ru: ["Север", "Юг"], en: ["N", "S"] } as const;
