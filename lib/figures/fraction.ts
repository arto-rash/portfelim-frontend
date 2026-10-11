import type { FractionFigure, Rendered } from "./types";
import { CURVES, INK, r2, svgDocument } from "./svg";

/**
 * A fraction as school books draw it: a strip or a circle cut into equal
 * parts, some of them shaded ("which part is shaded?", "shade 3/8"). Several
 * wholes side by side show a fraction above one (7/4: two strips of four,
 * seven shaded). Shaded parts are tinted and hatched, so a black-and-white
 * printout still tells them apart. Nothing is written on it: the number the
 * student reads off is the answer.
 */

export const FRACTION_LIMITS = { parts: [1, 24], wholes: [1, 4] } as const;

const clamp = (n: unknown, lo: number, hi: number, fallback: number) =>
  typeof n === "number" && Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : fallback;

/** The figure's numbers, kept in range: parts 1–24, wholes 1–4, shaded at most all of them. */
export function fractionParts(fig: FractionFigure): { parts: number; wholes: number; shaded: number } {
  const parts = clamp(fig.parts, FRACTION_LIMITS.parts[0], FRACTION_LIMITS.parts[1], 4);
  const wholes = clamp(fig.wholes, FRACTION_LIMITS.wholes[0], FRACTION_LIMITS.wholes[1], 1);
  const shaded = clamp(fig.shaded, 0, parts * wholes, 0);
  return { parts, wholes, shaded };
}

const SHADE = `<defs><pattern id="fr-hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="${CURVES[0]}" fill-opacity="0.3"/><path d="M0 0V7" stroke="${CURVES[0]}" stroke-width="2"/></pattern></defs>`;

export function renderFraction(fig: FractionFigure): Rendered {
  const { parts, wholes, shaded } = fractionParts(fig);
  const body: string[] = [SHADE];
  const cell = (i: number) => (i < shaded ? "url(#fr-hatch)" : "#ffffff");

  if (fig.shape === "circle") {
    const r = 64;
    const gap = 26;
    const width = 24 + wholes * 2 * r + (wholes - 1) * gap;
    const height = 2 * r + 24;
    for (let w = 0; w < wholes; w++) {
      const cx = 12 + r + w * (2 * r + gap);
      const cy = 12 + r;
      if (parts === 1) {
        body.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${cell(w)}" stroke="${INK}" stroke-width="1.8"/>`);
        continue;
      }
      for (let k = 0; k < parts; k++) {
        // From the top, clockwise, as books cut a pie.
        const a0 = -Math.PI / 2 + (2 * Math.PI * k) / parts;
        const a1 = -Math.PI / 2 + (2 * Math.PI * (k + 1)) / parts;
        const [x0, y0] = [cx + r * Math.cos(a0), cy + r * Math.sin(a0)];
        const [x1, y1] = [cx + r * Math.cos(a1), cy + r * Math.sin(a1)];
        body.push(
          `<path d="M${cx} ${cy}L${r2(x0)} ${r2(y0)}A${r} ${r} 0 0 1 ${r2(x1)} ${r2(y1)}Z" fill="${cell(w * parts + k)}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`,
        );
      }
      body.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${INK}" stroke-width="1.8"/>`);
    }
    return { svg: svgDocument(width, height, body.join(""), fig.alt), width, height };
  }

  // A strip: each whole one row, cut into equal cells.
  const width = 360;
  const rowH = 52;
  const gap = 14;
  const x0 = 12;
  const w = width - 24;
  const height = 24 + wholes * rowH + (wholes - 1) * gap;
  for (let row = 0; row < wholes; row++) {
    const y = 12 + row * (rowH + gap);
    for (let k = 0; k < parts; k++) {
      const x = x0 + (w * k) / parts;
      body.push(`<rect x="${r2(x)}" y="${y}" width="${r2(w / parts)}" height="${rowH}" fill="${cell(row * parts + k)}" stroke="${INK}" stroke-width="1.4"/>`);
    }
    body.push(`<rect x="${x0}" y="${y}" width="${w}" height="${rowH}" fill="none" stroke="${INK}" stroke-width="1.8"/>`);
  }
  return { svg: svgDocument(width, height, body.join(""), fig.alt), width, height };
}
