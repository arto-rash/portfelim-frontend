import { diagramDef, type DiagramDef } from "./diagrams";
import { esc, FONT, INK, r2, svgDocument } from "./svg";
import type { DiagramFigure, Rendered } from "./types";

/**
 * A diagram from the library drawn for a test: the art (our own, from
 * public/diagrams), and for each numbered part a leader line from a point on
 * it to a label in a column beside the drawing — a number in a badge, the
 * part's name in the test's language, or an empty box to write in. Labels on
 * each side are spaced top to bottom in the order of their parts, so lines
 * never cross. The art is fetched once (the PNG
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

/**
 * The drawing's inside (its defs and shapes). Its ids get the diagram's
 * name in front: two drawings on one page must not share a gradient's id.
 */
function inner(svg: string, id: string): string {
  const body = scopeStyles(svg.replace(/^[\s\S]*?<svg[^>]*>/, "").replace(/<\/svg>\s*$/, ""), `dg-${id}`);
  // xlink:href written the modern way (the page declares no xlink namespace).
  return `<g class="dg-${id}">${body.replace(/xlink:href=/g, "href=").replace(/\bid="([^"]+)"/g, `id="dg-${id}-$1"`).replace(/url\(#([^)]+)\)/g, `url(#dg-${id}-$1)`).replace(/href="#([^"]+)"/g, `href="#dg-${id}-$1"`)}</g>`;
}

/**
 * A drawing's own <style> rules made to apply inside it only: in a web page a
 * <style> in an SVG styles the whole document, so "a { font-size: 20px }" in
 * one drawing would restyle the app's links, and two drawings' ".cls-1" would
 * fight. Every selector gets the drawing's class in front; at-rules go.
 */
function scopeStyles(body: string, scope: string): string {
  return body.replace(/<style\b[^>]*>([\s\S]*?)<\/style>/g, (_, css: string) => {
    const plain = css.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/@[^{;]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}|@[^;{]+;/g, "");
    const rules = plain.replace(/([^{}]+)\{([^{}]*)\}/g, (_r, sel: string, decl: string) => {
      const scoped = sel
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean)
        .map((x) => (/^(svg|:root)$/i.test(x) ? `.${scope}` : `.${scope} ${x}`))
        .join(",");
      return scoped ? `${scoped}{${decl.trim()}}` : "";
    });
    return `<style>${rules}</style>`;
  });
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

/** Where the drawing sits in the picture renderDiagram draws: its left edge (the label column before it). */
export function diagramOffset(fig: DiagramFigure): number {
  const def = diagramDef(fig.id);
  if (!def || !fig.numbered?.length) return 12;
  const mode = fig.labels ?? "numbers";
  const col = mode === "numbers" && !Object.keys(fig.answers ?? {}).length ? BADGE_COL : COL;
  return fig.numbered.some((x) => {
    const p = def.parts.find((q) => q.id === x.part);
    return p && (p.side ?? (p.at[0] < def.width / 2 ? "left" : "right")) === "left";
  })
    ? col
    : 12;
}

/** The part nearest a point of the picture (in its units), if one is near enough to mean it. */
export function diagramPartAt(fig: DiagramFigure, x: number, y: number, reach = 40): string | null {
  const def = diagramDef(fig.id);
  if (!def) return null;
  const L = diagramOffset(fig);
  let best: string | null = null;
  let dist = reach;
  for (const p of def.parts) {
    const d = Math.hypot(L + p.at[0] - x, p.at[1] - y);
    if (d < dist) [best, dist] = [p.id, d];
  }
  return best;
}

export function renderDiagram(fig: DiagramFigure, opts: { hints?: boolean } = {}): Rendered | null {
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
  // A drawing used under an attribution licence carries its author's line under it.
  const credit = def.source && def.source.license.startsWith("CC BY") ? `${def.source.author} · ${def.source.license}` : null;
  const height = def.height + (credit ? 16 : 0);
  const out: string[] = [`<g transform="translate(${L} 0)">${inner(svg, def.id)}</g>`];
  // In the editor: a faint dot on every part not numbered yet — where a tap numbers it.
  if (opts.hints) {
    const taken = new Set(shown.map((x) => x.part));
    for (const p of def.parts) if (!taken.has(p.id)) out.push(`<g data-el="part:${p.id}"><circle cx="${r2(L + p.at[0])}" cy="${r2(p.at[1])}" r="14" fill="#ffffff" fill-opacity="0.01"/><circle cx="${r2(L + p.at[0])}" cy="${r2(p.at[1])}" r="5" fill="#ffffff" stroke="${INK}" stroke-width="1.5" opacity="0.85"/></g>`);
  }

  const label = (x: { part: string; n: number }, y: number, onLeft: boolean) => {
    const p = parts.get(x.part)!;
    const [ax, ay] = [L + p.at[0], p.at[1]];
    const edge = onLeft ? L - 6 : L + def.width + 6;
    const answer = fig.answers?.[x.part];
    out.push(`<g data-el="label:${x.part}">`);
    out.push(`<path d="M${r2(ax)} ${r2(ay)}L${r2(edge)} ${r2(y)}" stroke="${INK}" stroke-width="1.3" fill="none"/><circle cx="${r2(ax)}" cy="${r2(ay)}" r="3.4" fill="${INK}" stroke="#ffffff" stroke-width="1.2"/>`);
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
  spread(left.map((x) => ({ y: parts.get(x.part)!.at[1] })), 18, def.height - 18).forEach((y, i) => label(left[i], y, true));
  spread(right.map((x) => ({ y: parts.get(x.part)!.at[1] })), 18, def.height - 18).forEach((y, i) => label(right[i], y, false));

  if (credit) out.push(`<text x="${width - 6}" y="${height - 4}" font-family="${FONT}" font-size="9.5" text-anchor="end" fill="#94a3b8">${esc(credit)}</text>`);
  return { svg: svgDocument(width, height, out.join(""), fig.alt ?? def.title[lang]), width, height };
}
