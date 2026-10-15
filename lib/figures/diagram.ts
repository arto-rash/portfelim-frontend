import { diagramDef, type DiagramDef } from "./diagrams";
import { esc, FONT, INK, r2, svgDocument } from "./svg";
import type { DiagramFigure, Rendered } from "./types";

/**
 * A diagram from the library drawn for a test: the art (our own, from
 * public/diagrams), and for each numbered part a leader line from a point on
 * it to a label in a column beside the drawing — a number in a badge, the
 * part's name in the test's language, or an empty box to write in. Labels on
 * each side are spaced top to bottom in the order of their parts, so lines
 * never cross; tinted parts glow yellow. The art is fetched once (the PNG
 * route reads it from disk, setDiagramSource), then drawing is synchronous.
 */

type Source = { svg: (id: string) => Promise<string> };
let source: Source = {
  svg: async (id) => {
    const r = await fetch(`/diagrams/${id}.svg`);
    if (!r.ok) throw new Error(`diagram ${id}: ${r.status}`);
    return r.text();
  },
};
export function setDiagramSource(s: Source) {
  source = s;
}

const art = new Map<string, string>();
const pending = new Map<string, Promise<void>>();

export function loadDiagram(fig: DiagramFigure): Promise<void> {
  const id = fig.id;
  if (art.has(id)) return Promise.resolve();
  let p = pending.get(id);
  if (!p) {
    p = source.svg(id).then(
      (svg) => void art.set(id, svg),
      (e) => {
        pending.delete(id);
        throw e;
      },
    );
    pending.set(id, p);
  }
  return p;
}
export const diagramReady = (fig: DiagramFigure) => art.has(fig.id);

/** Label column widths: a slim one for number badges (phones keep the art large), wider for words. */
const COL = 170;
const BADGE_COL = 46;
const R_BADGE = 15;
const GAP = 34;
const VIOLET = "#4f36dd";

/** The drawing's inside (its defs and shapes), each part tappable. */
function inner(svg: string): string {
  const body = svg.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "");
  return body.replace(/<g data-part="([a-z_]+)"/g, '<g data-part="$1" data-el="part:$1"');
}

/** A part's own shapes laid over it: a light fill and an orange halo round its edge — seen on any colour, and in grey on paper. */
function glow(svg: string, part: string): string {
  // The part's shapes bare (their own paint taken off), painted by the groups around them.
  const bare = [...svg.matchAll(new RegExp(`<g data-part="${part}"[^>]*>([\\s\\S]*?)</g>`, "g"))].map((m) => m[1].replace(/\sfill="(?!none")[^"]*"|\sfill-[a-z]+="[^"]*"|\sstroke(?:-[a-z]+)?="[^"]*"|\sstyle="[^"]*"|\sopacity="[^"]*"/g, "")).join("");
  return bare ? `<g pointer-events="none"><g fill="none" stroke="#f97316" stroke-width="5" stroke-linejoin="round" opacity="0.9">${bare}</g><g fill="#fde047" stroke="none" opacity="0.35">${bare}</g></g>` : "";
}

/** Label rows on one side: as near their part's height as they can be, never closer than GAP. */
function spread(items: { y: number }[], top: number, bottom: number): number[] {
  const ys = items.map((it) => it.y);
  for (let i = 1; i < ys.length; i++) ys[i] = Math.max(ys[i], ys[i - 1] + GAP);
  const over = ys.length ? ys[ys.length - 1] - bottom : 0;
  if (over > 0) for (let i = ys.length - 1; i >= 0; i--) ys[i] = Math.min(ys[i], (i === ys.length - 1 ? bottom : ys[i + 1] - GAP));
  for (let i = 0; i < ys.length; i++) ys[i] = Math.max(ys[i], top + i * GAP);
  return ys;
}

/** Words in at most two lines of about `max` pixels. */
function lines(text: string, max: number, size: number): string[] {
  const per = size * 0.56;
  const out: string[] = [];
  let line = "";
  for (const w of text.split(/\s+/)) {
    const next = line ? `${line} ${w}` : w;
    if (next.length * per > max && line) {
      out.push(line);
      line = w;
    } else line = next;
  }
  if (line) out.push(line);
  return out.length > 2 ? [out[0], out.slice(1).join(" ")] : out;
}

export function renderDiagram(fig: DiagramFigure): Rendered | null {
  const def: DiagramDef | undefined = diagramDef(fig.id);
  const svg = art.get(fig.id);
  if (!def || !svg) return null;
  const lang = fig.lang ?? "az";
  const mode = fig.labels ?? "numbers";
  const parts = new Map(def.parts.map((p) => [p.id, p]));
  const shown = (fig.numbered ?? []).filter((x) => parts.has(x.part));
  const side = (id: string) => parts.get(id)!.side ?? (parts.get(id)!.at[0] < def.width / 2 ? "left" : "right");
  const left = shown.filter((x) => side(x.part) === "left").sort((a, b) => parts.get(a.part)!.at[1] - parts.get(b.part)!.at[1]);
  const right = shown.filter((x) => side(x.part) === "right").sort((a, b) => parts.get(a.part)!.at[1] - parts.get(b.part)!.at[1]);
  // Number badges alone need a slim column; names, boxes or answers beside the numbers need room for words.
  const col = mode === "numbers" && !Object.keys(fig.answers ?? {}).length ? BADGE_COL : COL;
  const L = left.length ? col : 12;
  const R = right.length ? col : 12;
  const width = L + def.width + R;
  const height = def.height;
  const out: string[] = [`<g transform="translate(${L} 0)">${inner(svg)}${(fig.highlight ?? []).filter((h) => parts.has(h)).map((h) => glow(svg, h)).join("")}</g>`];

  const label = (x: { part: string; n: number }, y: number, onLeft: boolean) => {
    const p = parts.get(x.part)!;
    const [ax, ay] = [L + p.at[0], p.at[1]];
    const edge = onLeft ? L - 6 : L + def.width + 6;
    const answer = fig.answers?.[x.part];
    out.push(`<g data-el="label:${x.part}">`);
    out.push(`<path d="M${r2(ax)} ${r2(ay)}L${r2(edge)} ${r2(y)}" stroke="${INK}" stroke-width="1.3" fill="none"/><circle cx="${r2(ax)}" cy="${r2(ay)}" r="3.2" fill="${INK}"/>`);
    if (mode === "numbers") {
      const cx = onLeft ? edge - R_BADGE - 1 : edge + R_BADGE + 1;
      out.push(`<circle cx="${r2(cx)}" cy="${r2(y)}" r="${R_BADGE}" fill="#ffffff" stroke="${INK}" stroke-width="1.8"/><text x="${r2(cx)}" y="${r2(y + 5.5)}" font-family="${FONT}" font-size="16" font-weight="bold" text-anchor="middle" fill="${INK}">${x.n}</text>`);
      if (answer) {
        const tx = onLeft ? cx - R_BADGE - 6 : cx + R_BADGE + 6;
        lines(answer, COL - 2 * R_BADGE - 14, 13).forEach((l, k, all) => out.push(`<text x="${r2(tx)}" y="${r2(y + 4.5 + (k - (all.length - 1) / 2) * 15)}" font-family="${FONT}" font-size="13" font-weight="bold" text-anchor="${onLeft ? "end" : "start"}" fill="${VIOLET}">${esc(l)}</text>`));
      }
    } else if (mode === "names") {
      const tx = onLeft ? edge - 4 : edge + 4;
      lines(p.names[lang], COL - 14, 14).forEach((l, k, all) => out.push(`<text x="${r2(tx)}" y="${r2(y + 5 + (k - (all.length - 1) / 2) * 16)}" font-family="${FONT}" font-size="14" text-anchor="${onLeft ? "end" : "start"}" fill="${INK}">${esc(l)}</text>`));
    } else {
      const bx = onLeft ? edge - (COL - 14) : edge;
      out.push(`<rect x="${r2(bx)}" y="${r2(y - 13)}" width="${COL - 14}" height="26" rx="5" fill="#ffffff" stroke="${INK}" stroke-width="1.3"/>`);
      if (answer) out.push(`<text x="${r2(bx + 7)}" y="${r2(y + 4.5)}" font-family="${FONT}" font-size="13" font-weight="bold" fill="${VIOLET}">${esc(lines(answer, COL - 28, 13)[0])}</text>`);
    }
    out.push(`</g>`);
  };
  spread(left.map((x) => ({ y: parts.get(x.part)!.at[1] })), 18, height - 18).forEach((y, i) => label(left[i], y, true));
  spread(right.map((x) => ({ y: parts.get(x.part)!.at[1] })), 18, height - 18).forEach((y, i) => label(right[i], y, false));

  return { svg: svgDocument(width, height, out.join(""), fig.alt ?? def.title[lang]), width, height };
}
