import type { MagnetFigure, Rendered } from "./types";
import { CURVES, FONT, INK, MUTED, esc, label, r2, svgDocument } from "./svg";
import { arrow } from "./projectile";

/**
 * Magnetic fields as physics books draw them: a bar magnet with its field
 * lines leaving N and entering S; a straight wire seen end-on, its current
 * out of the page (⊙) or into it (⊗), and the circles of its field turning
 * by the right-hand rule; a coil whose current makes one end N. Compass
 * needles can sit in the field. What the student finds — a pole, the field's
 * direction, the current's — is left as "?" or drawn without its arrows.
 */

const RED = "#dc2626", BLUE = "#2563eb";

/**
 * Which end of a coil is N, by the right-hand grip: current going up the turns' near side circles, seen from the
 * right end, clockwise — so the field inside runs right to left and the left end is N. Flipped, the right one.
 */
export function coilNorth(fig: Pick<MagnetFigure, "flip">): "left" | "right" {
  return fig.flip ? "right" : "left";
}

function barMagnet(parts: string[], cx: number, cy: number, northLeft: boolean, hide: "N" | "S" | null) {
  const w = 150, h = 36;
  const [lc, rc] = northLeft ? [RED, BLUE] : [BLUE, RED];
  const [lt, rt] = northLeft ? ["N", "S"] : ["S", "N"];
  parts.push(`<rect x="${cx - w / 2}" y="${cy - h / 2}" width="${w / 2}" height="${h}" fill="${hide === lt ? "#e5e7eb" : lc}" stroke="${INK}" stroke-width="1.6"/>`);
  parts.push(`<rect x="${cx}" y="${cy - h / 2}" width="${w / 2}" height="${h}" fill="${hide === rt ? "#e5e7eb" : rc}" stroke="${INK}" stroke-width="1.6"/>`);
  parts.push(label(cx - w / 4, cy + 7, hide === lt ? "?" : lt, { anchor: "middle", size: 18, fill: hide === lt ? INK : "#ffffff" }));
  parts.push(label(cx + w / 4, cy + 7, hide === rt ? "?" : rt, { anchor: "middle", size: 18, fill: hide === rt ? INK : "#ffffff" }));
}

/** A compass needle pointing along a direction (its red end the north end). */
function needle(parts: string[], x: number, y: number, dx: number, dy: number) {
  const d = Math.hypot(dx, dy) || 1, ux = (dx / d) * 11, uy = (dy / d) * 11, nx = -uy * 0.35, ny = ux * 0.35;
  parts.push(`<circle cx="${r2(x)}" cy="${r2(y)}" r="13" fill="#ffffff" stroke="${MUTED}" stroke-width="1.2"/>`);
  parts.push(`<path d="M${r2(x + ux)} ${r2(y + uy)}L${r2(x + nx)} ${r2(y + ny)}L${r2(x - nx)} ${r2(y - ny)}Z" fill="${RED}"/><path d="M${r2(x - ux)} ${r2(y - uy)}L${r2(x + nx)} ${r2(y + ny)}L${r2(x - nx)} ${r2(y - ny)}Z" fill="${BLUE}"/>`);
}

export function renderMagnet(fig: MagnetFigure): Rendered {
  const parts: string[] = [];
  const unknown = fig.unknown ?? "";
  const W = 460;
  let H = 300;

  if (fig.setup === "wire") {
    // The wire end-on in the middle; three circles round it, turning counter-clockwise for current out of the page.
    const cx = 230, cy = 150, out = !fig.flip;
    parts.push(`<circle cx="${cx}" cy="${cy}" r="16" fill="#ffffff" stroke="${INK}" stroke-width="2.2"/>`);
    if (unknown === "current") parts.push(label(cx, cy + 6, "?", { anchor: "middle", size: 17, fill: INK }));
    else if (out) parts.push(`<circle cx="${cx}" cy="${cy}" r="4" fill="${INK}"/>`);
    else parts.push(`<path d="M${cx - 9} ${cy - 9}L${cx + 9} ${cy + 9}M${cx + 9} ${cy - 9}L${cx - 9} ${cy + 9}" stroke="${INK}" stroke-width="2.2"/>`);
    parts.push(label(cx + 24, cy - 16, "I", { size: 14, fill: INK, italic: true }));
    for (const r of [48, 84, 120]) {
      parts.push(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${CURVES[0]}" stroke-width="1.6"/>`);
      if (unknown === "field") continue;
      // An arrowhead at the top of each circle: leftward (counter-clockwise on the page) for current out of it.
      const dir = out ? -1 : 1;
      parts.push(`<path d="M${r2(cx + dir * 7)} ${cy - r}l${-dir * 12} -6v12z" fill="${CURVES[0]}"/>`);
    }
    if (unknown === "field") parts.push(label(cx + 128, cy - 92, "B = ?", { size: 14, fill: CURVES[0], italic: false }));
    if (fig.compass) needle(parts, cx + 84, cy, 0, out ? -1 : 1);
  } else if (fig.setup === "coil") {
    // A coil seen from the side, its current going up the near turns (or down, flipped), the poles at its ends.
    const x0 = 140, x1 = 320, cy = 150, turns = 7, north = coilNorth(fig);
    // One wire wound as a helix, seen a little from the side: the turns' back halves thin and pale behind the
    // core, their front halves bold over it, each running on into the next, so it reads as a coil, not rings.
    const R = 44, pitch = (x1 - x0) / turns, tilt = 0.28;
    const at = (t: number): [number, number, number] => [x0 + (pitch * t) / (2 * Math.PI) + tilt * R * Math.sin(t), cy - R * Math.cos(t), Math.sin(t)];
    const back: string[] = [], front: string[] = [];
    let run: string[] = [], inFront: boolean | null = null;
    const flush = () => {
      if (run.length > 1) (inFront ? front : back).push(`M${run.join("L")}`);
      run = [];
    };
    const n = turns * 48;
    for (let k = 0; k <= n; k++) {
      const [x, y, z] = at((2 * Math.PI * turns * k) / n);
      const isFront = z >= 0;
      if (inFront !== null && isFront !== inFront) {
        const last = run[run.length - 1];
        flush();
        run.push(last);
      }
      inFront = isFront;
      run.push(`${r2(x)} ${r2(y)}`);
    }
    flush();
    parts.push(`<path d="${back.join("")}" fill="none" stroke="#d6a77a" stroke-width="1.6"/>`);
    parts.push(`<rect x="${x0 - 10}" y="${cy - 40}" width="${x1 - x0 + 20}" height="80" rx="8" fill="#f3f4f6" fill-opacity="0.85" stroke="${MUTED}" stroke-width="1"/>`);
    parts.push(`<path d="${front.join("")}" fill="none" stroke="#b45309" stroke-width="2.6" stroke-linecap="round"/>`);
    // The current shown on the near side of the first turn, its leads to a source below.
    const up = !fig.flip;
    // The current shown going up a front half-turn.
    if (unknown !== "current") parts.push(arrow(x0 + pitch * 0.25 + tilt * R + 8, cy + (up ? 18 : -18), x0 + pitch * 0.25 + tilt * R + 8, cy + (up ? -18 : 18), CURVES[1], 2.4));
    parts.push(label(x0 - 30, cy - 6, unknown === "current" ? "I = ?" : "I", { anchor: "end", size: 14, fill: CURVES[1], italic: unknown !== "current" }));
    // The leads carry on from the wire's two ends (both at the top of a turn) down to the source.
    const [sx, sy] = at(0), [ex, ey] = at(2 * Math.PI * turns);
    parts.push(`<path d="M${r2(sx)} ${r2(sy)}H${r2(x0 - 22)}V${cy + 90}H${(x0 + x1) / 2 - 8}M${r2(ex)} ${r2(ey)}H${r2(x1 + 22)}V${cy + 90}H${(x0 + x1) / 2 + 8}" fill="none" stroke="#b45309" stroke-width="2"/>`);
    parts.push(`<path d="M${(x0 + x1) / 2 - 8} ${cy + 78}V${cy + 102}M${(x0 + x1) / 2 + 2} ${cy + 84}V${cy + 96}" stroke="${INK}" stroke-width="2.4"/>`);
    for (const [side, x] of [["left", x0 - 52], ["right", x1 + 60]] as const) {
      const isN = side === north;
      const asked = unknown === "pole";
      parts.push(label(x, cy + 8, asked ? "?" : isN ? "N" : "S", { anchor: "middle", size: 22, fill: asked ? INK : isN ? RED : BLUE }));
    }
    if (fig.compass) needle(parts, x1 + 90, cy, north === "right" ? 1 : -1, 0);
    H = 290;
  } else {
    // A bar magnet: field lines from N round to S above and below it, arrows along them.
    const cx = 230, cy = 150, northLeft = !!fig.flip;
    const hide = unknown === "pole" ? (northLeft ? "S" : "N") : null;
    for (const k of [1, 2, 3]) {
      for (const s of [-1, 1]) {
        const a = 60 + k * 10, b = 20 + k * 34;
        const d = `M${cx - a} ${cy - s * 6}C${cx - a - 40} ${cy - s * b * 1.4} ${cx + a + 40} ${cy - s * b * 1.4} ${cx + a} ${cy - s * 6}`;
        parts.push(`<path d="${d}" fill="none" stroke="${CURVES[0]}" stroke-width="1.5"/>`);
        if (unknown !== "field") {
          // At the top of the line it runs from N toward S.
          const ty = cy - s * b * 1.05, dir = northLeft ? 1 : -1;
          parts.push(`<path d="M${cx + dir * 7} ${r2(ty)}l${-dir * 12} -6v12z" fill="${CURVES[0]}"/>`);
        }
      }
    }
    parts.push(`<path d="M${cx - 75} ${cy}H${cx - 190}M${cx + 75} ${cy}H${cx + 190}" stroke="${CURVES[0]}" stroke-width="1.5"/>`);
    barMagnet(parts, cx, cy, northLeft, hide);
    if (fig.compass) needle(parts, cx, cy - 110, northLeft ? 1 : -1, 0);
  }
  const alt = fig.alt ?? ({ bar: "A bar magnet and its field lines", wire: "The magnetic field round a straight current", coil: "A coil with current and its poles" } as const)[fig.setup] ?? "A magnetic field";
  return { svg: svgDocument(W, H, `<g font-family="${esc(FONT)}">${parts.join("")}</g>`, alt), width: W, height: H };
}
