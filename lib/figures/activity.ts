import { esc, FONT, INK, MUTED, r2, svgDocument } from "./svg";
import type { Rendered } from "./types";

/**
 * The metal activity series (the electrochemical series as school books
 * print it), from the most active metal to the least, hydrogen in brackets,
 * an arrow "activity decreases" under it. Optional brackets show what the
 * metals do: react with water, push hydrogen out of acids, or not. Metals
 * can be tinted, numbered or hidden behind "?"; each is tappable
 * (data-el="metal:Fe").
 */

export type ActivityMark = { symbol: string; n?: number; hidden?: boolean; color?: "yellow" | "blue" | "green" | "red" };

export type ActivityFigure = {
  v: 1;
  kind: "activity";
  /** One line, as books print it, or two lines that fit a phone. */
  view?: "row" | "wrap";
  /** Only these, in the series' order (at least two); all when unset. */
  symbols?: string[];
  marks?: ActivityMark[];
  show?: { bands?: boolean };
  lang?: "az" | "ru" | "en";
  alt?: string;
};

/** The series as Azerbaijani and Russian school books give it; "H2" is hydrogen, printed (H₂). */
export const SERIES = ["Li", "K", "Ba", "Ca", "Na", "Mg", "Al", "Mn", "Zn", "Cr", "Fe", "Ni", "Sn", "Pb", "H2", "Cu", "Hg", "Ag", "Pt", "Au"] as const;

/**
 * What the books bracket under the series: Li–Na react with water at room
 * temperature (alkali + H₂); every metal before hydrogen pushes H₂ out of
 * dilute acids (HCl, H₂SO₄); the ones after it do not.
 */
export const BANDS = [
  { id: "water", from: "Li", to: "Na" },
  { id: "acid", from: "Li", to: "Pb" },
  { id: "noacid", from: "Cu", to: "Au" },
] as const;

const WORDS = {
  az: { arrow: "Metalların fəallığı azalır", water: "Su ilə reaksiya verir", acid: "Turşulardan H₂ çıxarır", noacid: "H₂ çıxarmır" },
  ru: { arrow: "Активность металлов уменьшается", water: "Реагируют с водой", acid: "Вытесняют H₂ из кислот", noacid: "Не вытесняют H₂" },
  en: { arrow: "Activity of metals decreases", water: "React with water", acid: "Displace H₂ from acids", noacid: "Do not displace H₂" },
};

export const MARK_FILLS = { yellow: "#fde047", blue: "#93c5fd", green: "#86efac", red: "#fca5a5" } as const;

type Item = { symbol: string; x: number; y: number; w: number; row: number };
export type ActivityLayout = { width: number; height: number; items: Item[]; rows: number; h: number; top: number; rowGap: number; bands: boolean };

/** The metals drawn: all, or the picked ones in the series' order. */
export function activitySymbols(fig: ActivityFigure): string[] {
  const picked = SERIES.filter((s) => (fig.symbols ?? []).includes(s));
  return picked.length >= 2 ? picked : [...SERIES];
}

export function activityLayout(fig: ActivityFigure): ActivityLayout {
  const symbols = activitySymbols(fig);
  const wrap = fig.view === "wrap" && symbols.length > 6;
  const bands = !!fig.show?.bands;
  const w = wrap ? 34 : 29;
  const h = wrap ? 34 : 30;
  const top = (fig.marks ?? []).some((m) => m.n !== undefined && !m.hidden) ? 20 : 8;
  // Under each line: the arrow (and its caption under the last), then the brackets.
  const rowGap = h + 20 + (bands ? 46 : 0);
  const perRow = wrap ? Math.ceil(symbols.length / 2) : symbols.length;
  const items: Item[] = [];
  let [x, row] = [12, 0];
  symbols.forEach((s, i) => {
    if (i > 0 && i % perRow === 0) [x, row] = [12, row + 1];
    const iw = s === "H2" ? w + 12 : w;
    items.push({ symbol: s, x, y: top + row * rowGap, w: iw, row });
    x += iw;
  });
  const width = Math.max(...items.map((it) => it.x + it.w)) + 12;
  const rows = row + 1;
  const height = top + (rows - 1) * rowGap + h + 20 + 22 + (bands ? 46 : 0);
  return { width: Math.max(width, wrap ? 0 : 260), height, items, rows, h, top, rowGap, bands };
}

/** The metal under a point of the drawing, if any. */
export function activityAt(fig: ActivityFigure, x: number, y: number): string | null {
  const L = activityLayout(fig);
  const it = L.items.find((it) => x >= it.x && x <= it.x + it.w && y >= it.y - 4 && y <= it.y + L.h + 4);
  return it ? it.symbol : null;
}

export function renderActivity(fig: ActivityFigure): Rendered {
  const lang = fig.lang ?? "az";
  const words = WORDS[lang];
  const L = activityLayout(fig);
  const wrap = L.rows > 1;
  const size = wrap ? 18 : 16;
  const marks = new Map((fig.marks ?? []).map((m) => [m.symbol, m]));
  const out: string[] = [];

  for (const it of L.items) {
    const m = marks.get(it.symbol);
    const [cx, cy] = [it.x + it.w / 2, it.y + L.h / 2];
    out.push(`<g data-el="metal:${it.symbol}"><rect x="${r2(it.x + 1)}" y="${r2(it.y)}" width="${r2(it.w - 2)}" height="${L.h}" rx="5" fill="${m?.color ? MARK_FILLS[m.color] : "#ffffff"}" fill-opacity="${m?.color || m?.hidden ? 1 : 0}"${m?.hidden ? ` stroke="${INK}" stroke-width="1.4"` : m?.color ? ` stroke="#92400e" stroke-width="1"` : ""}/>`);
    const h2 = it.symbol === "H2" && !m?.hidden;
    const s = h2 ? size * 0.88 : size;
    // Hydrogen as the books print it: (H₂), the 2 small and low.
    const text = m?.hidden ? String(m.n ?? "?") : h2 ? `(H<tspan font-size="${r2(s * 0.68)}" dy="${r2(s * 0.28)}">2</tspan><tspan dy="${r2(-s * 0.28)}">)</tspan>` : esc(it.symbol);
    out.push(`<text x="${r2(cx)}" y="${r2(cy + s * 0.36)}" font-family="${FONT}" font-size="${r2(s)}" font-weight="bold" text-anchor="middle" fill="${h2 ? MUTED : INK}">${text}</text>`);
    if (m?.n !== undefined && !m.hidden) {
      const r = 7.5;
      out.push(`<circle cx="${r2(cx)}" cy="${r2(it.y - r - 1)}" r="${r}" fill="#ffffff" stroke="${INK}" stroke-width="1.2"/><text x="${r2(cx)}" y="${r2(it.y - r - 1 + r * 0.45)}" font-family="${FONT}" font-size="${r2(r * 1.25)}" font-weight="bold" text-anchor="middle" fill="${INK}">${m.n}</text>`);
    }
    out.push(`</g>`);
  }

  // The arrow under each line; the caption once, under the last one.
  for (let row = 0; row < L.rows; row++) {
    const items = L.items.filter((it) => it.row === row);
    // Every line's arrow runs the full width, so a wrapped series reads as one.
    const [x0, x1] = [items[0].x + 2, L.width - 10];
    const y = items[0].y + L.h + 9;
    out.push(`<path d="M${r2(x0)} ${r2(y)}H${r2(x1 - 2)}" stroke="${INK}" stroke-width="1.4"/><path d="M${r2(x1 - 9)} ${r2(y - 4.5)}L${r2(x1)} ${r2(y)}L${r2(x1 - 9)} ${r2(y + 4.5)}Z" fill="${INK}"/>`);
    if (row === L.rows - 1) {
      const last = Math.max(...L.items.map((it) => it.x + it.w));
      out.push(`<text x="${r2((L.items[0].x + last) / 2)}" y="${r2(y + 17)}" font-family="${FONT}" font-size="12.5" text-anchor="middle" fill="${INK}">${esc(words.arrow)}</text>`);
    }
  }

  // Brackets: per line, the part of each band that falls on it, each part on
  // the first level clear of the others there; its words under every part
  // wide enough for them (always under the widest).
  let height = L.height;
  if (L.bands) {
    let low = 0;
    const taken: Record<number, [number, number][][]> = {};
    for (const band of BANDS) {
      const i0 = SERIES.indexOf(band.from);
      const i1 = SERIES.indexOf(band.to);
      const inBand = L.items.filter((it) => {
        const k = SERIES.indexOf(it.symbol as (typeof SERIES)[number]);
        return k >= i0 && k <= i1;
      });
      if (!inBand.length) continue;
      const parts = [...new Set(inBand.map((it) => it.row))].map((row) => {
        const its = inBand.filter((it) => it.row === row);
        const [x0, x1] = [its[0].x + 3, its[its.length - 1].x + its[its.length - 1].w - 3];
        const levels = (taken[row] ??= []);
        let k = 0;
        while (levels[k]?.some(([a, b]) => x0 < b + 6 && x1 > a - 6)) k++;
        (levels[k] ??= []).push([x0, x1]);
        return { row, x0, x1, y: its[0].y + L.h + (row === L.rows - 1 ? 42 : 24) + k * 22 };
      });
      const text = words[band.id];
      const longest = parts.reduce((a, b) => (b.x1 - b.x0 > a.x1 - a.x0 ? b : a));
      for (const p of parts) {
        const open0 = p.row > parts[0].row;
        const open1 = p.row < parts[parts.length - 1].row;
        low = Math.max(low, p.y + 22);
        out.push(`<path d="M${r2(p.x0)} ${r2(p.y - (open0 ? 0 : 5))}V${r2(p.y)}H${r2(p.x1)}V${r2(p.y - (open1 ? 0 : 5))}" fill="none" stroke="${MUTED}" stroke-width="1.1"/>`);
        if (p === longest || p.x1 - p.x0 >= [...text].length * 10.5 * 0.6) out.push(`<text x="${r2((p.x0 + p.x1) / 2)}" y="${r2(p.y + 13)}" font-family="${FONT}" font-size="10.5" text-anchor="middle" fill="${INK}">${esc(text)}</text>`);
      }
    }
    // The space held for a second level of brackets, when the last line needs none.
    height = Math.min(L.height, Math.max(low, L.items[L.items.length - 1].y + L.h + 42));
  }

  return { svg: svgDocument(r2(L.width), r2(height), out.join(""), fig.alt), width: r2(L.width), height: r2(height) };
}
