import { INK, r2 } from "./svg";

/**
 * The look physics books give their apparatus, shared by every drawing that
 * shows real things rather than a diagram: glass that shines (a tube's walls
 * darker at its edges, a highlight down one side), water with depth, metal,
 * wood, a flame that glows, a spirit lamp, a lab stand, a person, a brick
 * wall. Gradients have fixed ids ("art-…") and the same content wherever they
 * appear, so two figures on one page can both define them.
 */

const GRADIENTS: Record<string, string> = {
  glass: `<linearGradient id="art-glass" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#9fbfd2" stop-opacity="0.85"/><stop offset="0.1" stop-color="#dcebf4" stop-opacity="0.55"/><stop offset="0.3" stop-color="#f4f9fc" stop-opacity="0.25"/><stop offset="0.7" stop-color="#f4f9fc" stop-opacity="0.25"/><stop offset="0.9" stop-color="#d3e4ee" stop-opacity="0.6"/><stop offset="1" stop-color="#8fb0c4" stop-opacity="0.9"/></linearGradient>`,
  liquid: `<linearGradient id="art-liquid" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#5b9bd8"/><stop offset="0.25" stop-color="#9cc8f0"/><stop offset="0.6" stop-color="#b7d8f6"/><stop offset="1" stop-color="#5f9ed9"/></linearGradient>`,
  surface: `<linearGradient id="art-surface" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e3f0fc"/><stop offset="1" stop-color="#a9cdf1"/></linearGradient>`,
  metal: `<linearGradient id="art-metal" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#eef1f4"/><stop offset="0.45" stop-color="#b9c1ca"/><stop offset="0.55" stop-color="#9aa4af"/><stop offset="1" stop-color="#d5dbe1"/></linearGradient>`,
  metalv: `<linearGradient id="art-metalv" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#8e98a3"/><stop offset="0.3" stop-color="#eef1f4"/><stop offset="0.6" stop-color="#b9c1ca"/><stop offset="1" stop-color="#7d8792"/></linearGradient>`,
  case: `<linearGradient id="art-case" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#cfd8e3"/><stop offset="0.35" stop-color="#f6f8fb"/><stop offset="1" stop-color="#c3cdd9"/></linearGradient>`,
  card: `<linearGradient id="art-card" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#f3efe6"/><stop offset="0.5" stop-color="#fffdf8"/><stop offset="1" stop-color="#ece6da"/></linearGradient>`,
  wood: `<linearGradient id="art-wood" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#f6dfb0"/><stop offset="1" stop-color="#e2bd7d"/></linearGradient>`,
  red: `<linearGradient id="art-red" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#b91c1c"/><stop offset="0.4" stop-color="#f05252"/><stop offset="1" stop-color="#b91c1c"/></linearGradient>`,
  bulb: `<radialGradient id="art-bulb" cx="0.38" cy="0.35" r="0.7"><stop offset="0" stop-color="#fb8c8c"/><stop offset="0.5" stop-color="#e02424"/><stop offset="1" stop-color="#9b1c1c"/></radialGradient>`,
  flame: `<radialGradient id="art-flame" cx="0.5" cy="0.78" r="0.75"><stop offset="0" stop-color="#fff7c2"/><stop offset="0.35" stop-color="#fdd34d"/><stop offset="0.75" stop-color="#f97316"/><stop offset="1" stop-color="#ea580c" stop-opacity="0.85"/></radialGradient>`,
  core: `<radialGradient id="art-core" cx="0.5" cy="0.85" r="0.7"><stop offset="0" stop-color="#bfdbfe"/><stop offset="0.6" stop-color="#60a5fa" stop-opacity="0.9"/><stop offset="1" stop-color="#60a5fa" stop-opacity="0"/></radialGradient>`,
  face: `<radialGradient id="art-face" cx="0.45" cy="0.4" r="0.7"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#eef2f6"/></radialGradient>`,
  chrome: `<linearGradient id="art-chrome" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#f8fafc"/><stop offset="0.45" stop-color="#9aa5b1"/><stop offset="0.55" stop-color="#cbd2d9"/><stop offset="1" stop-color="#6b7684"/></linearGradient>`,
  ballBlue: `<radialGradient id="art-ballBlue" cx="0.35" cy="0.3" r="0.75"><stop offset="0" stop-color="#bcd3fb"/><stop offset="0.35" stop-color="#3b76ec"/><stop offset="1" stop-color="#1e3f9e"/></radialGradient>`,
  ballRed: `<radialGradient id="art-ballRed" cx="0.35" cy="0.3" r="0.75"><stop offset="0" stop-color="#fbc4c4"/><stop offset="0.35" stop-color="#e33b3b"/><stop offset="1" stop-color="#8f1717"/></radialGradient>`,
  ballGreen: `<radialGradient id="art-ballGreen" cx="0.35" cy="0.3" r="0.75"><stop offset="0" stop-color="#b6ecd8"/><stop offset="0.35" stop-color="#14a37a"/><stop offset="1" stop-color="#05573f"/></radialGradient>`,
  sky: `<linearGradient id="art-sky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e0f2fe"/><stop offset="1" stop-color="#ffffff"/></linearGradient>`,
  brick: `<pattern id="art-brick" width="36" height="18" patternUnits="userSpaceOnUse"><rect width="36" height="18" fill="#c2603a"/><path d="M0 0.5H36M0 9.5H36M0.5 0V9M18.5 9V18" stroke="#e9d5c3" stroke-width="1.4"/><rect x="2" y="2" width="14" height="6" fill="#d06d45" opacity="0.5"/><rect x="20" y="11" width="14" height="6" fill="#ab5332" opacity="0.5"/></pattern>`,
  ground: `<linearGradient id="art-ground" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#86b86b"/><stop offset="0.25" stop-color="#6b9a52"/><stop offset="0.3" stop-color="#b08b5e"/><stop offset="1" stop-color="#c9a77c"/></linearGradient>`,
};

export type ArtGradient = keyof typeof GRADIENTS;

/** The <defs> a drawing needs, each once. */
export function artDefs(...names: string[]): string {
  return `<defs>${[...new Set(names)].map((n) => GRADIENTS[n] ?? "").join("")}</defs>`;
}

/** A flame standing on (x, y): an orange glow round a pale yellow heart, a blue base. */
export function flame(x: number, y: number, s = 1): string {
  const h = 46 * s, w = 15 * s;
  return (
    `<path d="M${r2(x)} ${r2(y - h)}C${r2(x + w * 0.5)} ${r2(y - h * 0.62)} ${r2(x + w * 1.15)} ${r2(y - h * 0.42)} ${r2(x + w)} ${r2(y - h * 0.16)}C${r2(x + w * 0.85)} ${r2(y + 2 * s)} ${r2(x - w * 0.85)} ${r2(y + 2 * s)} ${r2(x - w)} ${r2(y - h * 0.16)}C${r2(x - w * 1.15)} ${r2(y - h * 0.42)} ${r2(x - w * 0.5)} ${r2(y - h * 0.62)} ${r2(x)} ${r2(y - h)}Z" fill="url(#art-flame)"/>` +
    `<path d="M${r2(x)} ${r2(y - h * 0.55)}C${r2(x + w * 0.45)} ${r2(y - h * 0.32)} ${r2(x + w * 0.5)} ${r2(y - h * 0.1)} ${r2(x)} ${r2(y)}C${r2(x - w * 0.5)} ${r2(y - h * 0.1)} ${r2(x - w * 0.45)} ${r2(y - h * 0.32)} ${r2(x)} ${r2(y - h * 0.55)}Z" fill="#fffbe6" opacity="0.9"/>` +
    `<path d="M${r2(x - w * 0.42)} ${r2(y - 2 * s)}Q${r2(x)} ${r2(y - 12 * s)} ${r2(x + w * 0.42)} ${r2(y - 2 * s)}Q${r2(x)} ${r2(y + 1 * s)} ${r2(x - w * 0.42)} ${r2(y - 2 * s)}Z" fill="#60a5fa" opacity="0.55"/>`
  );
}

/** A spirit lamp on the table at y, its wick at x, alight: the flame's foot is returned with it. */
export function spiritLamp(x: number, y: number, s = 1): { svg: string; top: number } {
  const w = 34 * s, h = 34 * s, neck = 7 * s, wick = y - h - 10 * s;
  const body = `<path d="M${r2(x - w)} ${y}C${r2(x - w)} ${r2(y - h * 0.9)} ${r2(x - neck * 2)} ${r2(y - h)} ${r2(x - neck)} ${r2(y - h)}H${r2(x + neck)}C${r2(x + neck * 2)} ${r2(y - h)} ${r2(x + w)} ${r2(y - h * 0.9)} ${r2(x + w)} ${y}Z" fill="url(#art-glass)" stroke="#5b7a8c" stroke-width="1.4"/>`;
  const fuel = `<path d="M${r2(x - w + 2)} ${y - 1}C${r2(x - w + 2)} ${r2(y - h * 0.45)} ${r2(x - w * 0.6)} ${r2(y - h * 0.5)} ${r2(x)} ${r2(y - h * 0.5)}C${r2(x + w * 0.6)} ${r2(y - h * 0.5)} ${r2(x + w - 2)} ${r2(y - h * 0.45)} ${r2(x + w - 2)} ${y - 1}Z" fill="#c7d2fe" opacity="0.7"/>`;
  const collar = `<rect x="${r2(x - neck - 2)}" y="${r2(y - h - 8 * s)}" width="${r2(2 * neck + 4)}" height="${r2(9 * s)}" rx="2" fill="url(#art-metalv)" stroke="#4b5563" stroke-width="1"/>`;
  const wickSvg = `<rect x="${r2(x - 2 * s)}" y="${r2(wick)}" width="${r2(4 * s)}" height="${r2(4 * s)}" fill="#3f3f46"/>`;
  return { svg: body + fuel + collar + wickSvg + flame(x, wick + 1, s * 0.9), top: wick - 46 * s * 0.9 };
}

/** A table top from x0 to x1 at y. */
export function table(x0: number, x1: number, y: number): string {
  return `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="10" fill="url(#art-wood)" stroke="#a87b3f" stroke-width="1"/><path d="M${x0} ${y + 10.5}H${x1}" stroke="#8a6331" stroke-width="1"/>`;
}

/** A lab stand on the table at y: its base, its rod at x up to `top`, a clamp at `at` reaching out to `reach`. */
export function stand(x: number, y: number, top: number, at: number, reach: number): string {
  const dir = reach > x ? 1 : -1;
  return (
    `<rect x="${x - 40}" y="${y - 10}" width="80" height="10" rx="2" fill="url(#art-metal)" stroke="#4b5563" stroke-width="1"/>` +
    `<rect x="${x - 3}" y="${top}" width="6" height="${y - 10 - top}" fill="url(#art-metalv)" stroke="#4b5563" stroke-width="0.8"/>` +
    `<rect x="${x - 8}" y="${at - 7}" width="16" height="14" rx="2" fill="#374151"/>` +
    `<rect x="${Math.min(x, reach)}" y="${at - 3}" width="${Math.abs(reach - x)}" height="6" fill="url(#art-metal)" stroke="#4b5563" stroke-width="0.8"/>` +
    `<rect x="${reach - (dir > 0 ? 0 : 14)}" y="${at - 10}" width="14" height="20" rx="3" fill="#374151"/>`
  );
}

/** Grass and soil from x0 to x1, its top at y. */
export function ground(x0: number, x1: number, y: number, depth = 26): string {
  return `<rect x="${x0}" y="${y}" width="${x1 - x0}" height="${depth}" fill="url(#art-ground)"/><path d="M${x0} ${y}H${x1}" stroke="#4d7a3a" stroke-width="1.4"/>`;
}

/** A brick wall from x0 to x1 standing on y, `top` high, its coping lit. */
export function brickWall(x0: number, x1: number, top: number, y: number): string {
  return (
    `<rect x="${x0}" y="${top}" width="${x1 - x0}" height="${y - top}" fill="url(#art-brick)" stroke="#7c3a22" stroke-width="1.2"/>` +
    `<rect x="${x0 - 4}" y="${top - 8}" width="${x1 - x0 + 8}" height="9" rx="1.5" fill="#d6d3d1" stroke="#78716c" stroke-width="1"/>` +
    `<rect x="${x0}" y="${top}" width="5" height="${y - top}" fill="#000000" opacity="0.12"/>`
  );
}

/**
 * A person standing on y at x, facing right, `h` tall; `shout` cups a hand to
 * the mouth. Plain shapes (no face) as the books' figures are, in colour.
 */
export function person(x: number, y: number, h = 120, shout = false): string {
  const k = h / 120, P = (dx: number, dy: number) => `${r2(x + dx * k)} ${r2(y - dy * k)}`;
  const skin = "#f2c8a0", shirt = "#3b82f6", pants = "#374151", hair = "#4b3621";
  return (
    // Legs, a little apart, and shoes.
    `<path d="M${P(-6, 52)}L${P(-9, 4)}M${P(5, 52)}L${P(9, 4)}" stroke="${pants}" stroke-width="${r2(10 * k)}" stroke-linecap="round"/>` +
    `<path d="M${P(-14, 2)}h${r2(13 * k)}M${P(4, 2)}h${r2(15 * k)}" stroke="#1f2937" stroke-width="${r2(6 * k)}" stroke-linecap="round"/>` +
    // The back arm hanging, the body, the front arm (raised to the mouth when shouting).
    `<path d="M${P(-6, 86)}Q${P(-12, 70)} ${P(-10, 56)}" fill="none" stroke="${skin}" stroke-width="${r2(7 * k)}" stroke-linecap="round"/>` +
    `<path d="M${P(-14, 52)}L${P(-12, 84)}Q${P(0, 94)} ${P(12, 84)}L${P(14, 52)}Z" fill="${shirt}" stroke="#1e40af" stroke-width="${r2(1 * k)}"/>` +
    (shout
      ? `<path d="M${P(6, 84)}Q${P(20, 76)} ${P(18, 98)}" fill="none" stroke="${shirt}" stroke-width="${r2(8 * k)}" stroke-linecap="round"/><circle cx="${r2(x + 17 * k)}" cy="${r2(y - 100 * k)}" r="${r2(4.5 * k)}" fill="${skin}"/>`
      : `<path d="M${P(8, 84)}Q${P(16, 70)} ${P(13, 56)}" fill="none" stroke="${skin}" stroke-width="${r2(7 * k)}" stroke-linecap="round"/>`) +
    // The neck, the head and the hair.
    `<rect x="${r2(x - 3 * k)}" y="${r2(y - 98 * k)}" width="${r2(6 * k)}" height="${r2(8 * k)}" fill="${skin}"/>` +
    `<circle cx="${r2(x + 1 * k)}" cy="${r2(y - 108 * k)}" r="${r2(12 * k)}" fill="${skin}" stroke="#c08a5c" stroke-width="${r2(0.8 * k)}"/>` +
    `<path d="M${P(-11, 108)}Q${P(-10, 124)} ${P(3, 121)}Q${P(14, 119)} ${P(12, 110)}Q${P(4, 116)} ${P(-11, 108)}Z" fill="${hair}"/>` +
    `<circle cx="${r2(x + 9 * k)}" cy="${r2(y - 109 * k)}" r="${r2(1.4 * k)}" fill="${INK}"/>`
  );
}

/** A highlight down a glass wall: the shine that makes it read as glass. */
export function shine(x: number, y0: number, y1: number, w = 5): string {
  return `<rect x="${r2(x)}" y="${r2(y0)}" width="${w}" height="${r2(y1 - y0)}" rx="${w / 2}" fill="#ffffff" opacity="0.75"/>`;
}

/**
 * A glass vessel from x0 to x1, its rim at `top`, its base on `y`, a liquid up
 * to `level` (none when level ≥ y): glass, the liquid with depth, its surface
 * seen a little from above, a shine down the right.
 */
export function vessel(x0: number, x1: number, top: number, y: number, level: number, liquid = "url(#art-liquid)"): string {
  const w = x1 - x0, wet = level < y - 3;
  return (
    `<rect x="${r2(x0)}" y="${r2(top)}" width="${r2(w)}" height="${r2(y - top)}" fill="url(#art-glass)"/>` +
    (wet ? `<rect x="${r2(x0 + 2)}" y="${r2(level)}" width="${r2(w - 4)}" height="${r2(y - level - 2)}" fill="${liquid}" opacity="0.88"/><ellipse cx="${r2(x0 + w / 2)}" cy="${r2(level)}" rx="${r2(w / 2 - 2)}" ry="${r2(Math.min(5, w / 18))}" fill="url(#art-surface)" opacity="0.85"/>` : "") +
    `<path d="M${r2(x0 - 5)} ${r2(top - 3)}Q${r2(x0)} ${r2(top)} ${r2(x0)} ${r2(top + 6)}V${r2(y - 6)}Q${r2(x0)} ${r2(y)} ${r2(x0 + 6)} ${r2(y)}H${r2(x1 - 6)}Q${r2(x1)} ${r2(y)} ${r2(x1)} ${r2(y - 6)}V${r2(top)}" fill="none" stroke="#5b7a8c" stroke-width="1.8"/>` +
    shine(x1 - 12, top + 10, y - 12, 4)
  );
}

/** Where a vessel's water lies over something in it: drawn after that thing, so it shows through the water. */
export function underwater(x: number, y: number, w: number, h: number): string {
  return h > 0 ? `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" fill="#7fb3e6" opacity="0.32"/>` : "";
}

const MATERIAL = {
  metal: { front: "url(#art-metalv)", top: "#e5e9ee", side: "#8b95a0", line: "#374151" },
  wood: { front: "url(#art-wood)", top: "#f8e7c4", side: "#c99a52", line: "#8a6331" },
  brass: { front: "#d4a24c", top: "#e9c57d", side: "#a87a2c", line: "#6b4c16" },
} as const;

/** A block seen a little from above and the right: its front, top and side faces. */
export function block(x: number, y: number, w: number, h: number, material: keyof typeof MATERIAL = "metal", d = 8): string {
  const m = MATERIAL[material];
  return (
    `<path d="M${r2(x)} ${r2(y)}l${d} ${-d}h${r2(w)}l${-d} ${d}Z" fill="${m.top}" stroke="${m.line}" stroke-width="1"/>` +
    `<path d="M${r2(x + w)} ${r2(y)}l${d} ${-d}v${r2(h)}l${-d} ${d}Z" fill="${m.side}" stroke="${m.line}" stroke-width="1"/>` +
    `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" fill="${m.front}" stroke="${m.line}" stroke-width="1.3"/>`
  );
}

/** A shaded ball of the colour given (its gradient defined with it). */
export function ball(cx: number, cy: number, r: number, color: string): string {
  const id = `art-ball-${color.replace(/[^0-9a-z]/gi, "")}`;
  return (
    `<defs><radialGradient id="${id}" cx="0.36" cy="0.32" r="0.75"><stop offset="0" stop-color="#ffffff" stop-opacity="0.85"/><stop offset="0.25" stop-color="${color}"/><stop offset="1" stop-color="${color}" stop-opacity="1"/></radialGradient></defs>` +
    `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r)}" fill="${id ? `url(#${id})` : color}" stroke="#1f2937" stroke-width="1.1"/>` +
    `<ellipse cx="${r2(cx)}" cy="${r2(cy + r * 0.55)}" rx="${r2(r * 0.7)}" ry="${r2(r * 0.3)}" fill="#000000" opacity="0.12"/>`
  );
}

/**
 * A spring balance hanging from a bar at `top`: ring, casing with its slot,
 * the spring inside down to the pointer (at `frac` of the slot), a few
 * divisions, the hook. Returns where the hook ends.
 */
export function springBalance(cx: number, top: number, frac: number, len = 90): { svg: string; hook: number; pointer: number } {
  const y0 = top + 18, y1 = y0 + len, slot0 = y0 + 8, slot1 = y1 - 8, yp = slot0 + (slot1 - slot0) * Math.max(0, Math.min(1, frac));
  let d = `M${cx} ${slot0}`;
  const coils = 7, seg = (yp - slot0) / (coils * 2);
  for (let i = 0; i < coils * 2; i++) d += `L${r2(cx + (i % 2 ? -4 : 4))} ${r2(slot0 + seg * (i + 0.5))}`;
  let ticks = "";
  for (let i = 0; i <= 8; i++) ticks += `M${cx - 8} ${r2(slot0 + ((slot1 - slot0) * i) / 8)}h${i % 2 ? -4 : -7}`;
  const svg =
    `<path d="M${cx - 34} ${top}H${cx + 34}" stroke="#57534e" stroke-width="4" stroke-linecap="round"/><path d="M${cx} ${top}V${y0 - 9}" stroke="#4b5563" stroke-width="1.6"/><circle cx="${cx}" cy="${y0 - 5}" r="4.5" fill="none" stroke="#4b5563" stroke-width="2"/>` +
    `<rect x="${cx - 18}" y="${y0}" width="36" height="${len}" rx="7" fill="url(#art-case)" stroke="#475569" stroke-width="1.4"/><rect x="${cx - 5}" y="${slot0 - 3}" width="10" height="${slot1 - slot0 + 6}" rx="2" fill="#e2e8f0" stroke="#64748b" stroke-width="0.8"/>` +
    `<path d="${ticks}" stroke="${INK}" stroke-width="0.9"/><path d="${d}L${cx} ${r2(yp)}" fill="none" stroke="#64748b" stroke-width="1.2"/>` +
    `<path d="M${cx - 9} ${r2(yp)}H${cx + 9}" stroke="#dc2626" stroke-width="2.6" stroke-linecap="round"/>` +
    `<path d="M${cx} ${r2(yp)}V${y1 + 4}" stroke="#4b5563" stroke-width="1.4"/>` + hook(cx, y1 + 4);
  return { svg, hook: y1 + 4 + HOOK_DROP, pointer: yp };
}

/** A painted bar's sheen: light along its top, shade along its bottom (a magnet, a cart, a plank). */
export function gloss(x: number, y: number, w: number, h: number): string {
  return `<rect x="${r2(x + 2)}" y="${r2(y + 2)}" width="${r2(w - 4)}" height="${r2(h * 0.28)}" rx="2" fill="#ffffff" opacity="0.32"/><rect x="${r2(x)}" y="${r2(y + h * 0.72)}" width="${r2(w)}" height="${r2(h * 0.28)}" fill="#000000" opacity="0.14"/>`;
}


/** How far below its top a hook's bowl reaches: where a ring hung on it rests. */
const HOOK_DROP = 15;

/** A hook from (x, y): a stem, then a bowl curling up to an open tip, steel. */
export function hook(x: number, y: number): string {
  return `<path d="M${x} ${y}V${y + 9}A6 6 0 1 1 ${x - 12} ${y + 9}V${y + 6}" fill="none" stroke="#374151" stroke-width="2.4" stroke-linecap="round"/><path d="M${x} ${y}V${y + 9}A6 6 0 1 1 ${x - 12} ${y + 9}" fill="none" stroke="#9ca3af" stroke-width="0.8"/>`;
}

/**
 * A lab weight hung on a hook whose bowl rests at (x - 6, y): its ring through
 * the bowl, a short eye post, a steel cylinder below (top and bottom seen as
 * ellipses). Returns its svg and where its body is.
 */
export function hangingWeight(x: number, y: number, w = 46, h = 40): { svg: string; top: number; bottom: number; cx: number } {
  // The ring's top passes up through the bowl; the bowl's near side is drawn again over it, so they link.
  const cx = x - 6, ring = 5, rc = y + ring - 3, post = rc + ring, top = post + 7;
  const svg =
    `<circle cx="${cx}" cy="${rc}" r="${ring}" fill="none" stroke="#4b5563" stroke-width="2"/>` +
    `<path d="M${x} ${y - 6}A6 6 0 0 1 ${cx} ${y}" fill="none" stroke="#374151" stroke-width="2.4" stroke-linecap="round"/>` +
    `<path d="M${cx} ${post}V${top}" stroke="#4b5563" stroke-width="2.6"/>` +
    `<rect x="${r2(cx - w / 2)}" y="${top}" width="${w}" height="${h}" fill="url(#art-metalv)" stroke="#374151" stroke-width="1.2"/>` +
    `<ellipse cx="${cx}" cy="${top + h}" rx="${w / 2}" ry="5" fill="#7d8792" stroke="#374151" stroke-width="1.2"/>` +
    `<ellipse cx="${cx}" cy="${top}" rx="${w / 2}" ry="5" fill="#e5e9ee" stroke="#374151" stroke-width="1.2"/>`;
  return { svg, top: top - 5, bottom: top + h + 5, cx };
}
