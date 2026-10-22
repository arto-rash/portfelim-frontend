import type { MoonFigure, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";
import { PHASES, astroName, litShare, moonDisc } from "./astro";

/**
 * The Moon as the books draw it. Its phases: the Sun's light from the right,
 * the Earth in the middle, the Moon at eight numbered places on its orbit —
 * each lit on the half facing the Sun — and, outside, how it looks from the
 * Earth at each place (lit on the right while it grows). Or an eclipse: the
 * Sun, the Moon and the Earth in a line, the umbra (A, a total eclipse) and
 * the penumbra (B, a partial one) drawn. moonFacts names the phase or the
 * eclipse asked, as the backend describes it (App\Support\Astro).
 */

export function moonFacts(fig: MoonFigure) {
  const mark = Number.isInteger(fig.mark) && fig.mark! >= 1 && fig.mark! <= 8 ? fig.mark! : null;
  const angle = mark ? (mark - 1) * 45 : null;
  const lang = fig.lang ?? "az";
  return {
    mark,
    angle,
    phase: mark ? PHASES[lang][mark - 1] : null,
    lit: angle === null ? null : litShare(angle),
    eclipse: fig.setup === "eclipse" ? (fig.eclipse === "lunar" ? "lunar" : "solar") : null,
  };
}

export function renderMoon(fig: MoonFigure): Rendered {
  const f = moonFacts(fig);
  const lang = fig.lang;
  const parts: string[] = [];
  let W = 520, H = 440;
  if (fig.setup === "eclipse") {
    W = 480;
    H = 220;
    const cy = 116;
    const solar = f.eclipse === "solar";
    // Not to scale: sizes and distances chosen so the cones show, the umbra just reaching the far body.
    const S = { x: 60, r: 50 }, mid = solar ? { x: 316, r: 10 } : { x: 250, r: 30 }, far = solar ? { x: 400, r: 30 } : { x: 400, r: 9 };
    // The cones stop at the Earth in a solar eclipse; past the Moon they run on to the edge.
    const end = solar ? far.x : W - 6;
    const line = (x0: number, y0: number, x1: number, y1: number, x: number) => y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    // Umbra: the outer tangents meet behind the middle body; penumbra: the crossed ones open out.
    const uTop = (x: number) => line(S.x, cy - S.r, mid.x, cy - mid.r, x), pTop = (x: number) => line(S.x, cy + S.r, mid.x, cy - mid.r, x);
    const apex = S.x + (S.r * (mid.x - S.x)) / (S.r - mid.r);
    const uEnd = Math.min(apex, end);
    parts.push(`<path d="M${mid.x} ${r2(cy - mid.r)}L${r2(end)} ${r2(pTop(end))}L${r2(end)} ${r2(2 * cy - pTop(end))}L${mid.x} ${r2(cy + mid.r)}Z" fill="#9ca3af" fill-opacity="0.35"/>`);
    parts.push(`<path d="M${mid.x} ${r2(cy - mid.r)}L${r2(uEnd)} ${r2(uTop(uEnd))}L${r2(uEnd)} ${r2(2 * cy - uTop(uEnd))}L${mid.x} ${r2(cy + mid.r)}Z" fill="#1f2937" fill-opacity="0.75"/>`);
    for (const [x1, y1] of [[mid.x, cy - mid.r], [mid.x, cy + mid.r]] as const) {
      for (const sy of [-1, 1]) parts.push(`<path d="M${S.x} ${cy + sy * S.r}L${r2(end)} ${r2(line(S.x, cy + sy * S.r, x1, y1, end))}" stroke="#f59e0b" stroke-width="0.8" stroke-opacity="0.7"/>`);
    }
    parts.push(`<circle cx="${S.x}" cy="${cy}" r="${S.r}" fill="#fcd34d" stroke="#f59e0b" stroke-width="1.2"/>`);
    const earth = (x: number, r: number) => `<circle cx="${x}" cy="${cy}" r="${r}" fill="#93c5fd" stroke="${INK}" stroke-width="1"/>`;
    const moon = (x: number, r: number, shadowed: boolean) => `<circle cx="${x}" cy="${cy}" r="${r}" fill="${shadowed ? "#9a3412" : "#e5e7eb"}" stroke="${INK}" stroke-width="1"/>`;
    if (solar) {
      parts.push(moon(mid.x, mid.r, false), earth(far.x, far.r));
      // The shadow on the Earth's face: the penumbra wide and grey, the umbra a dark spot.
      const sx = far.x - far.r + 3, half = Math.min(Math.abs(pTop(sx) - cy), far.r - 2);
      parts.push(`<ellipse cx="${sx}" cy="${cy}" rx="4" ry="${r2(half)}" fill="#4b5563" fill-opacity="0.55"/><ellipse cx="${sx}" cy="${cy}" rx="3" ry="3.5" fill="#111827"/>`);
      parts.push(label(sx - 9, cy + 5, "A", { anchor: "end", size: 13, fill: INK }), label(sx - 6, cy - half + 2, "B", { anchor: "end", size: 13, fill: INK }));
    } else {
      parts.push(earth(mid.x, mid.r), moon(far.x, far.r, true));
      parts.push(label(far.x + 14, cy + 5, "A", { size: 13, fill: INK }), label(far.x, cy - 46, "B", { anchor: "middle", size: 13, fill: INK }));
    }
    parts.push(label(S.x, cy + S.r + 20, astroName("sun", lang), { anchor: "middle", size: 12, fill: INK }));
    parts.push(label(mid.x, cy + mid.r + 20, astroName(solar ? "moon" : "earth", lang), { anchor: "middle", size: 12, fill: INK }));
    parts.push(label(far.x, cy + far.r + 20, astroName(solar ? "earth" : "moon", lang), { anchor: "middle", size: 12, fill: INK }));
    parts.push(label(W / 2, 22, fig.ask ? "?" : astroName(solar ? "solar" : "lunar", lang), { anchor: "middle", size: 14, fill: fig.ask ? CURVES[1] : INK }));
  } else {
    // The Sun's light from the right; the Earth's night side away from it.
    const cx = 230, cy = 220, R = 105, rm = 13, Rs = 175, rs = 17;
    for (let k = 0; k < 7; k++) parts.push(arrow(W - 8, 40 + k * 60, W - 52, 40 + k * 60, "#f59e0b", 1.8));
    parts.push(label(W - 8, 22, astroName("sunlight", lang), { anchor: "end", size: 12, fill: "#b45309" }));
    parts.push(`<circle cx="${cx}" cy="${cy}" r="${R}" fill="none" stroke="${MUTED}" stroke-width="1" stroke-dasharray="4 4"/>`);
    parts.push(`<circle cx="${cx}" cy="${cy}" r="26" fill="#3b82f6" stroke="${INK}" stroke-width="1"/><path d="M${cx} ${cy - 26}A26 26 0 0 0 ${cx} ${cy + 26}Z" fill="#1e3a8a" fill-opacity="0.75"/>`);
    parts.push(label(cx, cy + 44, astroName("earth", lang), { anchor: "middle", size: 12, fill: INK }));
    for (let k = 0; k < 8; k++) {
      const th = (k * Math.PI) / 4, c = Math.cos(th), s = Math.sin(th);
      const x = cx + R * c, y = cy - R * s;
      const on = f.mark === k + 1;
      // On its orbit: the half facing the Sun lit.
      parts.push(`<circle cx="${r2(x)}" cy="${r2(y)}" r="${rm}" fill="#374151" stroke="${INK}" stroke-width="1"/><path d="M${r2(x)} ${r2(y - rm)}A${rm} ${rm} 0 0 1 ${r2(x)} ${r2(y + rm)}Z" fill="#fde68a"/>`);
      if (on) parts.push(`<circle cx="${r2(x)}" cy="${r2(y)}" r="${rm + 4}" fill="none" stroke="${CURVES[1]}" stroke-width="2"/>`);
      // Its number inside the orbit, by the Earth's side of it.
      parts.push(label(cx + (R - 30) * c, cy - (R - 30) * s + 5, String(k + 1), { anchor: "middle", size: 13, fill: on ? CURVES[1] : INK }));
      if (fig.seen !== false) {
        const sx = cx + Rs * c, sy = cy - Rs * s;
        if (on) parts.push(`<circle cx="${r2(sx)}" cy="${r2(sy)}" r="${rs}" fill="#ffffff" stroke="${CURVES[1]}" stroke-width="1.6" stroke-dasharray="4 3"/>`, label(sx, sy + 6, "?", { anchor: "middle", size: 17, fill: CURVES[1] }));
        else parts.push(moonDisc(r2(sx), r2(sy), rs, k * 45));
      }
    }
  }
  const alt = fig.alt ?? (fig.setup === "eclipse" ? (f.eclipse === "solar" ? "A solar eclipse: the Moon's shadow on the Earth" : "A lunar eclipse: the Moon in the Earth's shadow") : "The Moon's phases round the Earth");
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
