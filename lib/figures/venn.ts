import { esc, FONT, INK, r2, svgDocument } from "./svg";
import type { Rendered, VennFigure, VennRegion } from "./types";

/**
 * A Venn diagram as school tests print it: two long ovals to compare two
 * things (what only A has, what both share, what only B has — room to
 * write in each), or circles for sets in maths; three sets in a triangle.
 * Words are written as short lines in their part, numbers large; parts can
 * be shaded; a box with a name holds everything (its corner is "none").
 * Everything the editor or a student taps is found by regionAt (the parts
 * are worked out from the shapes, not from the drawing).
 */

export const VENN_LIMITS = { label: 40, item: 60, items: 6 } as const;
const VIOLET = "#4f36dd";
const SHADE = "#c7d2fe";

type Shape = { cx: number; cy: number; rx: number; ry: number };
export type VennLayout = { width: number; height: number; shapes: Shape[]; box: [number, number, number, number] | null; centers: Partial<Record<VennRegion, [number, number, number]>> };

/** The regions a diagram of 2 or 3 sets has, inside first. */
export const vennRegions = (n: number): VennRegion[] => (n >= 3 ? ["a", "b", "c", "ab", "ac", "bc", "abc", "none"] : ["a", "b", "ab", "none"]);

const setCount = (fig: VennFigure) => (fig.sets?.length ?? 2) >= 3 ? 3 : 2;

export function vennLayout(fig: VennFigure): VennLayout {
  const n = setCount(fig);
  const box = fig.universe !== undefined;
  const pad = box ? 26 : 8;
  const top = 34 + (box ? 18 : 0);
  if (n === 2) {
    const oval = fig.shape !== "circle";
    // Long ovals: wide parts to write in; circles: as maths books draw sets.
    const [rx, ry, gap] = oval ? [165, 112, 175] : [112, 112, 125];
    const cx0 = pad + rx + 6;
    const cy = top + ry;
    const shapes = [
      { cx: cx0, cy, rx, ry },
      { cx: cx0 + gap, cy, rx, ry },
    ];
    const width = cx0 + gap + rx + 6 + pad;
    const height = cy + ry + (box ? 34 : 10);
    const leftEdge = cx0 - rx;
    const midL = cx0 + gap - rx;
    const midR = cx0 + rx;
    const rightEdge = cx0 + gap + rx;
    return {
      width,
      height,
      shapes,
      box: box ? [8, 8, width - 16, height - 16] : null,
      centers: {
        a: [(leftEdge + midL) / 2 + 6, cy, midL - leftEdge - 26],
        ab: [(midL + midR) / 2, cy, midR - midL - 14],
        b: [(midR + rightEdge) / 2 - 6, cy, rightEdge - midR - 26],
        ...(box ? { none: [24, height - 24, 120] as [number, number, number] } : {}),
      },
    };
  }
  const r = fig.shape === "circle" ? 118 : 128;
  const ry = fig.shape === "circle" ? 118 : 112;
  const d = r * 0.95;
  const cx = pad + r + d / 2 + 6;
  const cyTop = top + ry;
  const shapes = [
    { cx: cx - d / 2, cy: cyTop, rx: r, ry },
    { cx: cx + d / 2, cy: cyTop, rx: r, ry },
    { cx, cy: cyTop + d * 0.86, rx: r, ry },
  ];
  const width = cx + d / 2 + r + 6 + pad;
  // Room under the third shape for its name.
  const height = cyTop + d * 0.86 + ry + (box ? 40 : 30);
  const [A, B, C] = shapes;
  return {
    width,
    height,
    shapes,
    box: box ? [8, 8, width - 16, height - 16] : null,
    centers: {
      a: [A.cx - r * 0.45, A.cy - ry * 0.3, r * 0.8],
      b: [B.cx + r * 0.45, B.cy - ry * 0.3, r * 0.8],
      c: [C.cx, C.cy + ry * 0.45, r * 0.9],
      ab: [cx, A.cy - ry * 0.42, d * 0.55],
      ac: [(A.cx + C.cx) / 2 - r * 0.28, (A.cy + C.cy) / 2 + ry * 0.12, d * 0.5],
      bc: [(B.cx + C.cx) / 2 + r * 0.28, (B.cy + C.cy) / 2 + ry * 0.12, d * 0.5],
      abc: [cx, (A.cy * 2 + C.cy) / 3 + 4, d * 0.42],
      ...(box ? { none: [24, height - 24, 120] as [number, number, number] } : {}),
    },
  };
}

const inside = (s: Shape, x: number, y: number) => ((x - s.cx) / s.rx) ** 2 + ((y - s.cy) / s.ry) ** 2 <= 1;

/** The part of the diagram a point (in the drawing's units) falls in, or null outside the box. */
export function regionAt(fig: VennFigure, x: number, y: number): VennRegion | null {
  const L = vennLayout(fig);
  const ins = L.shapes.map((s) => inside(s, x, y));
  const id = ["a", "b", "c"].filter((_, i) => ins[i]).join("") as VennRegion;
  if (id) return id;
  if (L.box) {
    const [bx, by, bw, bh] = L.box;
    return x >= bx && x <= bx + bw && y >= by && y <= by + bh ? "none" : null;
  }
  return null;
}

/** Words wrapped into lines of at most `max` pixels (a rough width per letter). */
function wrap(text: string, max: number, size: number): string[] {
  const per = size * 0.55;
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (next.length * per > max && line) {
      out.push(line);
      line = word;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

/**
 * The diagram drawn. `extra` are words not in the figure itself — a
 * student's answer, or the key on the answer sheet — written in violet.
 */
export function renderVenn(fig: VennFigure, extra: Partial<Record<VennRegion, string[]>> = {}): Rendered {
  const L = vennLayout(fig);
  const n = setCount(fig);
  const regions = vennRegions(n);
  const out: string[] = [];
  const shapeSvg = (s: Shape, attrs: string) => `<ellipse cx="${r2(s.cx)}" cy="${r2(s.cy)}" rx="${r2(s.rx)}" ry="${r2(s.ry)}" ${attrs}/>`;

  // Shaded parts: the sets the part is in clip the fill, the others cut it away.
  const shaded = (fig.shade ?? []).filter((r) => regions.includes(r));
  if (shaded.length) {
    const defs: string[] = [];
    L.shapes.forEach((s, i) => {
      defs.push(`<clipPath id="vn-c${i}">${shapeSvg(s, "")}</clipPath>`);
    });
    shaded.forEach((r, k) => {
      const ins = r === "none" ? [] : r.split("").map((ch) => "abc".indexOf(ch));
      const outs = [0, 1, 2].slice(0, n).filter((i) => !ins.includes(i));
      defs.push(`<mask id="vn-m${k}"><rect width="${L.width}" height="${L.height}" fill="#fff"/>${outs.map((i) => shapeSvg(L.shapes[i], 'fill="#000"')).join("")}</mask>`);
      const [bx, by, bw, bh] = L.box ?? [0, 0, L.width, L.height];
      let body = `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" fill="${SHADE}" mask="url(#vn-m${k})"/>`;
      for (const i of ins) body = `<g clip-path="url(#vn-c${i})">${body}</g>`;
      out.push(body);
    });
    out.unshift(`<defs>${defs.join("")}</defs>`);
  }

  if (L.box) {
    const [bx, by, bw, bh] = L.box;
    out.push(`<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="6" fill="none" stroke="${INK}" stroke-width="1.6"/>`);
    if (fig.universe) out.push(`<text x="${bx + 10}" y="${by + 18}" font-family="${FONT}" font-size="14" font-weight="bold" fill="${INK}">${esc(fig.universe)}</text>`);
  }
  L.shapes.forEach((s) => out.push(shapeSvg(s, `fill="none" stroke="${INK}" stroke-width="2"`)));

  // The sets' names, above (the third one under its shape).
  L.shapes.forEach((s, i) => {
    const label = fig.sets?.[i] ?? "";
    if (!label) return;
    const below = i === 2;
    const y = below ? s.cy + s.ry + 20 : s.cy - s.ry - 10;
    const x = n === 2 ? s.cx + (i === 0 ? -s.rx * 0.25 : s.rx * 0.25) : below ? s.cx : s.cx + (i === 0 ? -s.rx * 0.35 : s.rx * 0.35);
    for (const [k, line] of wrap(label, 260, 15).slice(0, 2).entries()) out.push(`<text x="${r2(x)}" y="${r2(y - (below ? -k * 17 : (wrap(label, 260, 15).slice(0, 2).length - 1 - k) * 17))}" font-family="${FONT}" font-size="15" font-weight="bold" text-anchor="middle" fill="${INK}">${esc(line)}</text>`);
  });

  // What is written in each part: words as short lines, a lone number large.
  for (const r of regions) {
    const c = L.centers[r];
    if (!c) continue;
    const own = (fig.regions?.[r] ?? []).filter(Boolean);
    const more = (extra[r] ?? []).filter(Boolean);
    const all = [...own.map((t) => ({ t, color: INK })), ...more.map((t) => ({ t, color: VIOLET }))];
    if (!all.length) continue;
    const [x, y, width] = c;
    const anchor = r === "none" ? "start" : "middle";
    if (all.length === 1 && /^-?\d+(?:[.,]\d+)?$/.test(all[0].t.trim())) {
      out.push(`<text x="${r2(x)}" y="${r2(y + 8)}" font-family="${FONT}" font-size="22" font-weight="bold" text-anchor="${anchor}" fill="${all[0].color}">${esc(all[0].t.trim())}</text>`);
      continue;
    }
    // Fit: smaller letters when there is much to write.
    let size = 12.5;
    let lines: { t: string; color: string }[] = [];
    for (; size >= 9; size -= 0.5) {
      lines = all.flatMap(({ t, color }) => wrap(`${all.length > 1 ? "• " : ""}${t}`, width, size).map((l) => ({ t: l, color })));
      if (lines.length * size * 1.25 <= (r === "none" ? 40 : n === 2 ? 170 : 80)) break;
    }
    const lh = size * 1.25;
    const y0 = r === "none" ? y : y - ((lines.length - 1) * lh) / 2 + size * 0.35;
    lines.forEach((l, k) => out.push(`<text x="${r2(x)}" y="${r2(y0 + k * lh)}" font-family="${FONT}" font-size="${size}" text-anchor="${anchor}" fill="${l.color}">${esc(l.t)}</text>`));
  }
  return { svg: svgDocument(r2(L.width), r2(L.height), out.join(""), fig.alt), width: r2(L.width), height: r2(L.height) };
}
