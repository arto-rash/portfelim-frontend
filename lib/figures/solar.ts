import type { Rendered, SolarFigure } from "./types";
import { CURVES, FONT, INK, MUTED, esc, label, r2, svgDocument } from "./svg";
import { PLANETS, SUN_D, astroName } from "./astro";

/**
 * The solar system as the books draw it: the Sun's edge on the left, the
 * planets in a row on their orbits (distances to a log scale, so Mercury and
 * Neptune both fit), or the planets' discs side by side to true scale with
 * the Sun's edge beside them. Named, numbered, and one marked "?" for the
 * student to name. solarFacts says which planet is marked, as the backend
 * describes it (App\Support\Astro).
 */

const ORBIT_R = [3, 5, 5, 4, 10, 9, 7, 7];

/** Saturn's rings reach about 2.3 of its radii; drawn a little short of that. */
const RING = 2;

export function solarFacts(fig: SolarFigure) {
  const mark = Number.isInteger(fig.mark) && fig.mark! >= 1 && fig.mark! <= 8 ? fig.mark! : null;
  const planet = mark ? PLANETS[mark - 1] : null;
  return { mark, planet: planet?.id ?? null, name: planet ? astroName(planet.id, fig.lang) : null };
}

/** A planet's disc: Saturn with its rings. */
function disc(id: string, x: number, y: number, r: number, color: string): string {
  const ring = id === "saturn" ? `<ellipse cx="${r2(x)}" cy="${r2(y)}" rx="${r2(r * RING)}" ry="${r2(r * 0.45)}" fill="none" stroke="#a08a5a" stroke-width="${r2(Math.min(3, Math.max(1.2, r * 0.12)))}"/>` : "";
  return `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r2(r)}" fill="${color}" stroke="${INK}" stroke-width="0.8"/>${ring}`;
}

export function renderSolar(fig: SolarFigure): Rendered {
  const { mark } = solarFacts(fig);
  const lang = fig.lang;
  const text = (k: number) => (mark === k + 1 ? "?" : fig.labels === "numbers" ? String(k + 1) : astroName(PLANETS[k].id, lang));
  const parts: string[] = [];
  const W = 480;
  let H: number;
  if (fig.view === "sizes") {
    // To true scale: the planets' diameters, and the Sun's edge at the same scale.
    // The four small inner planets a little further apart, so their names fit under them.
    const gapAt = (k: number) => (k < 4 ? 20 : 10), left = 24, right = W - 10;
    // Saturn's place in the row is as wide as its rings.
    const span = (p: (typeof PLANETS)[number]) => (p.id === "saturn" ? p.d * RING : p.d);
    const s = (right - left - PLANETS.reduce((t, _, k) => t + gapAt(k), 0) - 10) / PLANETS.reduce((t, p) => t + span(p), 0);
    const rMax = (PLANETS[4].d * s) / 2;
    const cy = 22 + rMax;
    H = Math.ceil(cy + rMax + 48);
    const sunR = (SUN_D * s) / 2;
    parts.push(`<circle cx="${r2(left - 10 - sunR)}" cy="${r2(cy)}" r="${r2(sunR)}" fill="#fcd34d" stroke="#f59e0b" stroke-width="1.2"/>`);
    let x = left;
    PLANETS.forEach((p, k) => {
      const r = Math.max((p.d * s) / 2, 1.6), half = (span(p) * s) / 2;
      x += gapAt(k) + half;
      parts.push(disc(p.id, x, cy, r, p.color));
      if (mark === k + 1) parts.push(`<circle cx="${r2(x)}" cy="${r2(cy)}" r="${r2(r + 4)}" fill="none" stroke="${CURVES[1]}" stroke-width="2"/>`);
      // Small neighbours take turns above and below the row, so their names never touch.
      const low = cy + rMax + (k % 2 && r < 20 ? 34 : 18);
      parts.push(label(x, low, text(k), { anchor: "middle", size: k < 4 ? 11 : 12, fill: mark === k + 1 ? CURVES[1] : INK }));
      x += half;
    });
  } else {
    // In order on their orbits: arcs round the Sun, the distance from it to a log scale.
    H = 260;
    const cy = H / 2, sunX = -60, x0 = 74, x1 = W - 22;
    const lo = Math.log(PLANETS[0].a), hi = Math.log(PLANETS[7].a);
    parts.push(`<circle cx="${sunX}" cy="${cy}" r="100" fill="#fcd34d" stroke="#f59e0b" stroke-width="1.2"/>`);
    parts.push(label(6, cy + 5, astroName("sun", lang), { size: 13, fill: INK }));
    PLANETS.forEach((p, k) => {
      const x = x0 + ((Math.log(p.a) - lo) / (hi - lo)) * (x1 - x0);
      const R = x - sunX, dy = Math.min(R - 2, cy - 12), ax = sunX + Math.sqrt(R * R - dy * dy);
      parts.push(`<path d="M${r2(ax)} ${r2(cy - dy)}A${r2(R)} ${r2(R)} 0 0 1 ${r2(ax)} ${r2(cy + dy)}" fill="none" stroke="${MUTED}" stroke-width="0.9" stroke-dasharray="3 3"/>`);
      const r = ORBIT_R[k];
      parts.push(disc(p.id, x, cy, r, p.color));
      if (mark === k + 1) parts.push(`<circle cx="${r2(x)}" cy="${r2(cy)}" r="${r + 5}" fill="none" stroke="${CURVES[1]}" stroke-width="2"/>`);
      const above = k % 2 === 0;
      parts.push(label(x, above ? cy - r - 9 - (p.id === "saturn" ? 2 : 0) : cy + r + 18, text(k), { anchor: "middle", size: 12, fill: mark === k + 1 ? CURVES[1] : INK }));
    });
  }
  const alt = fig.alt ?? (fig.view === "sizes" ? "The planets' sizes compared" : "The planets of the solar system on their orbits");
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
