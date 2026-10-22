import type { Rendered, SoundFigure } from "./types";
import { CURVES, FONT, GRID, INK, MUTED, esc, formatNumber, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { unitsFor } from "./units";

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
    // A person on the left, the wall on the right; the sound there (solid) and back (dashed).
    const f = soundFacts(fig);
    const px = 60, wx = 400, gy = 190;
    parts.push(`<path d="M20 ${gy}H${W - 20}" stroke="${INK}" stroke-width="1.6"/>`, `<rect x="${wx}" y="40" width="22" height="${gy - 40}" fill="#d6d3d1" stroke="${INK}" stroke-width="1.6"/>`);
    parts.push(`<circle cx="${px}" cy="${gy - 72}" r="10" fill="none" stroke="${INK}" stroke-width="2"/><path d="M${px} ${gy - 62}V${gy - 26}M${px} ${gy - 26}l-12 26M${px} ${gy - 26}l12 26M${px - 14} ${gy - 50}H${px + 14}" fill="none" stroke="${INK}" stroke-width="2"/>`);
    for (const r of [14, 24, 34]) parts.push(`<path d="M${px + 12 + r * 0.6} ${gy - 72 - r * 0.8}A${r} ${r} 0 0 1 ${px + 12 + r * 0.6} ${gy - 72 + r * 0.8}" fill="none" stroke="${CURVES[0]}" stroke-width="1.4"/>`);
    parts.push(arrow(px + 40, 90, wx - 8, 90, CURVES[0], 2), arrow(wx - 8, 120, px + 40, 120, CURVES[1], 2, "6 4"));
    parts.push(label((px + wx) / 2, 80, say("v", "v", `${num(f.v)} ${U.ms}`), { anchor: "middle", size: 13, fill: CURVES[0], italic: !values && unknown !== "v" }));
    parts.push(label((px + wx) / 2, 140, say("t", "t", `${num(f.t)} ${U.s}`), { anchor: "middle", size: 13, fill: CURVES[1], italic: !values && unknown !== "t" }));
    parts.push(`<path d="M${px} ${gy + 14}V${gy + 24}M${wx} ${gy + 14}V${gy + 24}M${px} ${gy + 19}H${wx}" stroke="${MUTED}" stroke-width="1.2"/>`);
    parts.push(label((px + wx) / 2, gy + 38, say("s", "s", `${num(f.s)} ${U.m}`), { anchor: "middle", size: 13, fill: INK, italic: !values && unknown !== "s" }));
    H = gy + 50;
  }
  const alt = fig.alt ?? (fig.setup === "compare" ? "Sound waves compared" : "An echo from a wall");
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
