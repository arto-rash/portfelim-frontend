import type { Rendered, SoundFigure } from "./types";
import { CURVES, FONT, GRID, INK, esc, formatNumber, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { unitsFor } from "./units";
import { artDefs, brickWall, ground, person } from "./art";

/**
 * Sound as physics books draw it: a shout reaching a wall and its echo
 * coming back — the way there and back, s = vt/2 —; or sound waves side by
 * side, louder with a larger amplitude, higher with a higher frequency.
 * soundFacts gives the echo's numbers, as the backend checks them
 * (App\Support\Sound).
 */

const pos = (n: unknown, fallback: number) => (typeof n === "number" && Number.isFinite(n) && n > 0 ? n : fallback);
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);

export function soundFacts(fig: SoundFigure) {
  const v = pos(fig.speed, 340);
  // Any two of distance, time and speed give the third.
  const t = fig.unknown === "t" || !(pos(fig.time, 0) > 0) ? (2 * pos(fig.distance, 170)) / v : pos(fig.time, 1);
  const s = fig.unknown === "s" || !(pos(fig.distance, 0) > 0) ? (v * t) / 2 : pos(fig.distance, 170);
  const speed = fig.unknown === "v" ? (2 * s) / t : v;
  const all: Record<string, number> = { s, t, v: speed };
  return { s, t, v: speed, value: all[fig.unknown ?? ""] ?? null };
}

export function renderSound(fig: SoundFigure): Rendered {
  const U = unitsFor(fig.lang);
  const values = !!fig.show?.values, unknown = fig.unknown ?? "";
  const say = (key: string, book: string, text: string) => (unknown === key ? `${book} = ?` : values ? `${book} = ${text}` : book);
  const parts: string[] = [];
  const W = 460;
  let H = 240;
  if (fig.setup === "compare") {
    // The waves one under another on the same axes: how loud, how high.
    const waves = (fig.waves && fig.waves.length ? fig.waves : [{ amplitude: 1, frequency: 2 }, { amplitude: 0.5, frequency: 4 }]).slice(0, 3);
    const rowH = 90, aMax = Math.max(...waves.map((w) => w.amplitude), 1e-9);
    H = rowH * waves.length + 20;
    waves.forEach((w, k) => {
      const mid = 20 + rowH * k + rowH / 2, x0 = 50, x1 = 430;
      parts.push(`<path d="M${x0} ${mid}H${x1 + 10}" stroke="${GRID}"/>`, label(30, mid + 5, String(k + 1), { anchor: "middle", size: 14, fill: INK }));
      let d = "";
      for (let i = 0; i <= 300; i++) {
        const t = i / 300;
        d += `${i ? "L" : "M"}${r2(x0 + t * (x1 - x0))} ${r2(mid - (w.amplitude / aMax) * 36 * Math.sin(2 * Math.PI * w.frequency * t))}`;
      }
      parts.push(`<path d="${d}" fill="none" stroke="${CURVES[k % 3]}" stroke-width="2.2"/>`);
    });
  } else {
    // A person shouting on the left, a brick wall on the right, both on the ground; the sound's wavefronts
    // spreading out to the wall and the echo's coming back from it; the way there (solid) and back (dashed).
    const f = soundFacts(fig);
    const px = 62, wx = 392, gy = 200, mouth = gy - 100;
    parts.push(artDefs("sky", "brick", "ground"));
    parts.push(`<rect x="0" y="0" width="${W}" height="${gy}" fill="url(#art-sky)"/>`, ground(0, W, gy, 22));
    parts.push(brickWall(wx, wx + 46, 36, gy), person(px, gy, 112, true));
    // Wavefronts: arcs round the mouth going right, and round the wall's foot of the echo coming back, fainter.
    for (const [k, r] of [14, 28, 42].entries()) parts.push(`<path d="M${r2(px + 22 + r * 0.55)} ${r2(mouth - r * 0.85)}A${r} ${r} 0 0 1 ${r2(px + 22 + r * 0.55)} ${r2(mouth + r * 0.85)}" fill="none" stroke="${CURVES[0]}" stroke-width="${2 - k * 0.4}" stroke-linecap="round" opacity="${1 - k * 0.2}"/>`);
    for (const [k, r] of [16, 30].entries()) parts.push(`<path d="M${r2(wx - 4 - r * 0.55)} ${r2(mouth + 10 - r * 0.85)}A${r} ${r} 0 0 0 ${r2(wx - 4 - r * 0.55)} ${r2(mouth + 10 + r * 0.85)}" fill="none" stroke="${CURVES[1]}" stroke-width="${1.6 - k * 0.4}" stroke-dasharray="4 3" opacity="${0.9 - k * 0.25}"/>`);
    parts.push(arrow(px + 74, 74, wx - 12, 74, CURVES[0], 2.2), arrow(wx - 46, 132, px + 74, 132, CURVES[1], 2.2, "6 4"));
    parts.push(label((px + wx) / 2 + 20, 64, say("v", "v", `${num(f.v)} ${U.ms}`), { anchor: "middle", size: 13, fill: CURVES[0], italic: !values && unknown !== "v" }));
    parts.push(label((px + wx) / 2 + 10, 152, say("t", "t", `${num(f.t)} ${U.s}`), { anchor: "middle", size: 13, fill: CURVES[1], italic: !values && unknown !== "t" }));
    parts.push(`<path d="M${px} ${gy + 30}V${gy + 40}M${wx} ${gy + 30}V${gy + 40}M${px} ${gy + 35}H${wx}" stroke="${INK}" stroke-width="1.2"/>`);
    parts.push(label((px + wx) / 2, gy + 54, say("s", "s", `${num(f.s)} ${U.m}`), { anchor: "middle", size: 13, fill: INK, italic: !values && unknown !== "s" }));
    H = gy + 64;
  }
  const alt = fig.alt ?? (fig.setup === "compare" ? "Sound waves compared" : "An echo from a wall");
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
