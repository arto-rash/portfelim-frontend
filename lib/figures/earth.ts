import type { EarthFigure, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { SEASONS, SEASON_DATES, astroName, astroUnits, finite, longitude, num } from "./astro";

/**
 * The Earth and the Sun as geography and astronomy books draw them. The
 * seasons: the Earth at the solstices and equinoxes, its axis tilted 23.5°
 * the same way all year, the night side away from the Sun. Day and night: the
 * Earth lit from the right on a date, a parallel split into its day and night
 * parts (cos H = −tg φ·tg δ, day = 2H/15 hours). Time zones: two places on a
 * strip of meridians, a clock under each, 15° of longitude an hour (or each
 * zone's whole hours). earthFacts gives the numbers, as the backend checks
 * them (App\Support\Astro).
 */

const TILT = 23.44;
export const DECLINATION = { june: TILT, december: -TILT, equinox: 0 } as const;

/** Hours as a clock shows them: 13.5 → "13:30". */
export function clock(hours: number): string {
  const m = Math.round((((hours % 24) + 24) % 24) * 60) % 1440;
  return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`;
}

export function earthFacts(fig: EarthFigure) {
  const lang = fig.lang ?? "az";
  if (fig.setup === "daynight") {
    const lat = Math.max(-90, Math.min(90, finite(fig.lat, 40)));
    const dec = DECLINATION[fig.date ?? "june"] ?? TILT;
    const c = -Math.tan((lat * Math.PI) / 180) * Math.tan((dec * Math.PI) / 180);
    const H = Math.abs(lat) >= 90 ? (lat * dec > 0 ? 180 : dec === 0 ? 90 : 0) : (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
    const day = (2 * H) / 15;
    const all: Record<string, number> = { day, night: 24 - day };
    return { lat, dec, day, night: 24 - day, value: all[fig.unknown ?? ""] ?? null };
  }
  if (fig.setup === "zones") {
    const lonA = finite(fig.lonA, 50), lonB = finite(fig.lonB, 0), time = finite(fig.time, 12);
    const dt = fig.rule === "zone" ? Math.round(lonB / 15) - Math.round(lonA / 15) : (lonB - lonA) / 15;
    const timeB = (((time + dt) % 24) + 24) % 24;
    const all: Record<string, number> = { dt, time: timeB };
    return { lonA, lonB, time, dt, timeB, value: all[fig.unknown ?? ""] ?? null };
  }
  const mark = Number.isInteger(fig.mark) && fig.mark! >= 1 && fig.mark! <= 4 ? fig.mark! : null;
  return { mark, date: mark ? SEASON_DATES[lang][mark - 1] : null, season: mark ? SEASONS[lang][mark - 1] : null, value: null };
}

/** An Earth lit from `toward` (a unit vector to the Sun): its night half shaded, its axis tilted. */
function globe(x: number, y: number, r: number, toward: [number, number], tilt: number, north: string): string {
  const [ux, uy] = toward, px = -uy, py = ux;
  const t = (tilt * Math.PI) / 180, nx = Math.sin(t), ny = -Math.cos(t);
  return (
    `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r}" fill="#93c5fd" stroke="${INK}" stroke-width="1"/>` +
    `<path d="M${r2(x + r * px)} ${r2(y + r * py)}A${r} ${r} 0 0 1 ${r2(x - r * px)} ${r2(y - r * py)}Z" fill="#1e3a8a" fill-opacity="0.7"/>` +
    `<path d="M${r2(x - (r + 7) * nx)} ${r2(y - (r + 7) * ny)}L${r2(x + (r + 7) * nx)} ${r2(y + (r + 7) * ny)}" stroke="${INK}" stroke-width="1.4"/>` +
    `<path d="M${r2(x - r * Math.cos(t))} ${r2(y - r * Math.sin(t))}L${r2(x + r * Math.cos(t))} ${r2(y + r * Math.sin(t))}" stroke="#dc2626" stroke-width="1" stroke-dasharray="3 2"/>` +
    label(x + (r + 13) * nx, y + (r + 13) * ny + 4, north, { anchor: "middle", size: 10, fill: INK })
  );
}

const NORTH = { az: ["Ş", "C"], ru: ["С", "Ю"], en: ["N", "S"] } as const;

export function renderEarth(fig: EarthFigure): Rendered {
  const lang = fig.lang ?? "az";
  const values = !!fig.show?.values, unknown = fig.unknown ?? "";
  const parts: string[] = [];
  let W = 500, H = 280;
  if (fig.setup === "daynight") {
    const f = earthFacts(fig) as ReturnType<typeof earthFacts> & { lat: number; dec: number; day: number; night: number };
    W = 460;
    H = 320;
    const cx = 200, cy = 165, R = 110;
    for (let k = 0; k < 5; k++) parts.push(arrow(W - 8, 75 + k * 45, W - 70, 75 + k * 45, "#f59e0b", 1.8));
    parts.push(label(W - 8, 52, astroName("sunlight", lang), { anchor: "end", size: 12, fill: "#b45309" }));
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="#dbeafe" stroke="${INK}" stroke-width="1.2"/><path d="M${cx} ${cy - R}A${R} ${R} 0 0 0 ${cx} ${cy + R}Z" fill="#1e3a8a" fill-opacity="0.78"/>`);
    const d = (f.dec * Math.PI) / 180, n = [Math.sin(d), -Math.cos(d)], p = [Math.cos(d), Math.sin(d)];
    parts.push(`<path d="M${r2(cx - n[0] * (R + 18))} ${r2(cy - n[1] * (R + 18))}L${r2(cx + n[0] * (R + 18))} ${r2(cy + n[1] * (R + 18))}" stroke="${INK}" stroke-width="1.6"/>`);
    parts.push(label(cx + n[0] * (R + 30), cy + n[1] * (R + 30) + 4, NORTH[lang][0], { anchor: "middle", size: 13, fill: INK }), label(cx - n[0] * (R + 30), cy - n[1] * (R + 30) + 4, NORTH[lang][1], { anchor: "middle", size: 13, fill: INK }));
    parts.push(`<path d="M${r2(cx - p[0] * R)} ${r2(cy - p[1] * R)}L${r2(cx + p[0] * R)} ${r2(cy + p[1] * R)}" stroke="#dc2626" stroke-width="1.2" stroke-dasharray="5 3"/>`);
    parts.push(label(cx + p[0] * R + 6, cy + p[1] * R + 14, astroName("equator", lang), { size: 11, fill: "#dc2626" }));
    // The parallel: its day part (right of the terminator, the Sun's side) and its night part.
    const L = (f.lat * Math.PI) / 180, mx = cx + n[0] * R * Math.sin(L), my = cy + n[1] * R * Math.sin(L), half = R * Math.cos(L);
    if (half > 0.5) {
      const t0 = Math.max(-1, Math.min(1, -Math.tan(d) * Math.tan(L)));
      const at = (t: number) => [mx + p[0] * half * t, my + p[1] * half * t];
      const [ax, ay] = at(-1), [sx, sy] = at(t0), [bx, by] = at(1);
      if (t0 > -1) parts.push(`<path d="M${r2(ax)} ${r2(ay)}L${r2(sx)} ${r2(sy)}" stroke="#e5e7eb" stroke-width="4"/>`);
      if (t0 < 1) parts.push(`<path d="M${r2(sx)} ${r2(sy)}L${r2(bx)} ${r2(by)}" stroke="#f59e0b" stroke-width="4"/>`);
      parts.push(label(bx + 8, by + 4, `φ = ${num(f.lat, 1)}°`, { size: 12, fill: INK }));
    }
    parts.push(label(cx - R + 10, cy - R + 6, astroName("night", lang), { size: 13, fill: INK }), label(cx + R - 10, cy - R + 6, astroName("day", lang), { anchor: "end", size: 13, fill: INK }));
    const date = fig.date === "december" ? 2 : fig.date === "equinox" ? 3 : 0;
    parts.push(label(12, 22, SEASON_DATES[lang][date] + (fig.date === "equinox" ? ` / ${SEASON_DATES[lang][1]}` : ""), { size: 13, fill: INK }));
    const U = astroUnits(lang);
    const say = (key: string, text: string, v: number) => (unknown === key ? `${text} = ?` : values ? `${text} = ${num(v, 1)} ${U.h}` : "");
    const lines = [say("day", astroName("day", lang), f.day), say("night", astroName("night", lang), f.night)].filter(Boolean);
    lines.forEach((t, i) => parts.push(label(12, H - 12 - (lines.length - 1 - i) * 18, t, { size: 13, fill: CURVES[1] })));
  } else if (fig.setup === "zones") {
    const f = earthFacts(fig) as ReturnType<typeof earthFacts> & { lonA: number; lonB: number; time: number; dt: number; timeB: number };
    W = 480;
    H = 250;
    const lo = Math.max(-180, Math.floor((Math.min(f.lonA, f.lonB) - 15) / 15) * 15), hi = Math.min(180, Math.ceil((Math.max(f.lonA, f.lonB) + 15) / 15) * 15);
    const X = (lon: number) => 30 + ((lon - lo) / (hi - lo)) * 420;
    const top = 34, bot = 112;
    parts.push(`<rect x="30" y="${top}" width="420" height="${bot - top}" fill="#e0f2fe" stroke="${INK}" stroke-width="1"/>`);
    if (fig.rule === "zone") {
      // Each zone 15° wide round its meridian, every other one shaded.
      for (let z = Math.ceil((lo - 7.5) / 15); z * 15 - 7.5 < hi; z++) {
        if (z % 2 === 0) continue;
        const a = Math.max(lo, z * 15 - 7.5), b = Math.min(hi, z * 15 + 7.5);
        parts.push(`<rect x="${r2(X(a))}" y="${top}" width="${r2(X(b) - X(a))}" height="${bot - top}" fill="#bae6fd"/>`);
      }
    }
    const every = (hi - lo) / 15 > 12 ? 30 : 15;
    for (let lon = lo; lon <= hi; lon += 15) {
      parts.push(`<path d="M${r2(X(lon))} ${top}V${bot}" stroke="${MUTED}" stroke-width="0.8"/>`);
      if ((lon - lo) % every === 0) parts.push(label(X(lon), bot + 15, longitude(lon, lang), { anchor: "middle", size: 10, fill: MUTED }));
    }
    const place = (lon: number, name: string | undefined, fallback: string, time: string, ask: boolean, color: string) => {
      const x = X(lon);
      parts.push(`<circle cx="${r2(x)}" cy="${(top + bot) / 2}" r="5" fill="${color}" stroke="${INK}" stroke-width="1"/>`);
      parts.push(label(x, (top + bot) / 2 - 11, name?.trim() || fallback, { anchor: "middle", size: 12, fill: INK }));
      parts.push(label(x, (top + bot) / 2 + 22, longitude(lon, lang), { anchor: "middle", size: 11, fill: INK }));
      // A clock under the place: its hands, or "?" for the time asked.
      const ky = 180, kr = 28;
      parts.push(`<path d="M${r2(x)} ${(top + bot) / 2 + 5}V${ky - kr}" stroke="${MUTED}" stroke-width="0.8" stroke-dasharray="3 3"/>`);
      parts.push(`<circle cx="${r2(x)}" cy="${ky}" r="${kr}" fill="#ffffff" stroke="${INK}" stroke-width="1.4"/>`);
      for (let h = 0; h < 12; h++) {
        const a = (h * Math.PI) / 6;
        parts.push(`<path d="M${r2(x + (kr - 4) * Math.sin(a))} ${r2(ky - (kr - 4) * Math.cos(a))}L${r2(x + kr * Math.sin(a))} ${r2(ky - kr * Math.cos(a))}" stroke="${INK}" stroke-width="${h % 3 ? 0.8 : 1.6}"/>`);
      }
      if (ask) parts.push(label(x, ky + 7, "?", { anchor: "middle", size: 20, fill: CURVES[1] }));
      else {
        const [hh, mm] = time.split(":").map(Number);
        const am = (mm / 60) * 2 * Math.PI, ah = (((hh % 12) + mm / 60) / 12) * 2 * Math.PI;
        parts.push(`<path d="M${r2(x)} ${ky}L${r2(x + 15 * Math.sin(ah))} ${r2(ky - 15 * Math.cos(ah))}" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`);
        parts.push(`<path d="M${r2(x)} ${ky}L${r2(x + 22 * Math.sin(am))} ${r2(ky - 22 * Math.cos(am))}" stroke="${INK}" stroke-width="1.4" stroke-linecap="round"/>`);
      }
      parts.push(label(x, ky + kr + 18, ask ? "?" : time, { anchor: "middle", size: 13, fill: ask ? CURVES[1] : INK }));
    };
    const askTime = unknown === "time";
    place(f.lonA, fig.nameA, "A", clock(f.time), false, CURVES[0]);
    place(f.lonB, fig.nameB, "B", clock(f.timeB), askTime || (!values && unknown !== ""), CURVES[2]);
    if (unknown === "dt") parts.push(label((X(f.lonA) + X(f.lonB)) / 2, 186, "Δt = ?", { anchor: "middle", size: 13, fill: CURVES[1] }));
  } else {
    // The orbit seen from a little above: June on the left, then September in front, December, March behind.
    const f = earthFacts(fig);
    const cx = 250, cy = 140, rx = 180, ry = 78, r = 20;
    parts.push(`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="${MUTED}" stroke-width="1" stroke-dasharray="4 4"/>`);
    const P = (deg: number) => [cx + rx * Math.cos((deg * Math.PI) / 180), cy - ry * Math.sin((deg * Math.PI) / 180)];
    const [a1x, a1y] = P(300), [a2x, a2y] = P(318);
    parts.push(arrow(a1x, a1y, a2x, a2y, MUTED, 1.6));
    parts.push(`<circle cx="${cx}" cy="${cy}" r="26" fill="#fcd34d" stroke="#f59e0b" stroke-width="1.2"/>`, label(cx, cy + 5, astroName("sun", lang), { anchor: "middle", size: 11, fill: INK }));
    [180, 270, 0, 90].forEach((deg, k) => {
      const [x, y] = P(deg);
      const d = Math.hypot(cx - x, cy - y);
      parts.push(globe(x, y, r, [(cx - x) / d, (cy - y) / d], TILT, NORTH[lang][0]));
      const on = f.mark === k + 1;
      if (on) parts.push(`<circle cx="${r2(x)}" cy="${r2(y)}" r="${r + 5}" fill="none" stroke="${CURVES[1]}" stroke-width="2"/>`);
      // March (behind the Sun) is named beside its Earth, clear of the axis's letter.
      const text = on ? "?" : SEASON_DATES[lang][k], style = { size: 12, fill: on ? CURVES[1] : INK };
      parts.push(deg === 90 ? label(x - r - 12, y + 4, text, { ...style, anchor: "end" }) : label(x, y + r + 20, text, { ...style, anchor: "middle" }));
    });
  }
  const alt = fig.alt ?? ({ seasons: "The Earth on its orbit at the solstices and equinoxes", daynight: "Day and night on the Earth", zones: "Two places on a map of meridians, with their clocks" } as const)[fig.setup];
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
