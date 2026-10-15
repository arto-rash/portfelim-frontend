import { ELEMENTS, element, romanGroup, schoolMass, type Category, type Element } from "./elements";
import { esc, FONT, INK, MUTED, r2, svgDocument } from "./svg";
import type { PeriodicFigure, PeriodicMark, Rendered } from "./types";

/**
 * The periodic table as school books print it: the whole table (18 groups,
 * lanthanides and actinides in their own rows), the main groups of periods
 * 1–4 with names, or one element as a big tile. Elements can be tinted,
 * numbered (to ask "which element is at 3?") or hidden behind "?"; families
 * can be coloured, with a legend. Every cell is tappable (data-el="el:Z").
 */

export const MARK_FILLS = { yellow: "#fde68a", blue: "#bfdbfe", green: "#bbf7d0", red: "#fecaca" } as const;

/** Family colours: light, so symbols stay readable and the table prints as soft greys. */
export const CATEGORY_FILLS: Record<Category, string> = {
  alkali: "#fecdd3",
  alkaline: "#fed7aa",
  transition: "#fef3c7",
  post: "#d9f99d",
  metalloid: "#a7f3d0",
  nonmetal: "#bae6fd",
  halogen: "#c7d2fe",
  noble: "#e9d5ff",
  lanthanide: "#fbcfe8",
  actinide: "#f5d0fe",
  unknown: "#e5e7eb",
};

export const CATEGORY_NAMES: Record<Category, { az: string; ru: string; en: string }> = {
  alkali: { az: "Qələvi metallar", ru: "Щелочные металлы", en: "Alkali metals" },
  alkaline: { az: "Qələvi-torpaq metalları", ru: "Щёлочноземельные металлы", en: "Alkaline earth metals" },
  transition: { az: "Keçid metalları", ru: "Переходные металлы", en: "Transition metals" },
  post: { az: "Digər metallar", ru: "Постпереходные металлы", en: "Post-transition metals" },
  metalloid: { az: "Yarımmetallar", ru: "Полуметаллы", en: "Metalloids" },
  nonmetal: { az: "Qeyri-metallar", ru: "Неметаллы", en: "Nonmetals" },
  halogen: { az: "Halogenlər", ru: "Галогены", en: "Halogens" },
  noble: { az: "Nəcib qazlar", ru: "Благородные газы", en: "Noble gases" },
  lanthanide: { az: "Lantanoidlər", ru: "Лантаноиды", en: "Lanthanides" },
  actinide: { az: "Aktinoidlər", ru: "Актиноиды", en: "Actinides" },
  unknown: { az: "Az öyrənilmiş", ru: "Мало изучены", en: "Little known" },
};

const CATEGORY_ORDER: Category[] = ["alkali", "alkaline", "transition", "post", "metalloid", "nonmetal", "halogen", "noble", "lanthanide", "actinide", "unknown"];
const MAIN_GROUPS = [1, 2, 13, 14, 15, 16, 17, 18];
const LINE = "#9ca3af";

type Cell = { e: Element; x: number; y: number };
export type PeriodicLayout = { width: number; height: number; w: number; h: number; cells: Cell[] };

/** Where every drawn element sits (the editor finds taps with it too). */
export function periodicLayout(fig: PeriodicFigure): PeriodicLayout {
  const view = fig.view ?? "full";
  if (view === "cell") {
    const e = element(fig.z ?? 6) ?? element(6)!;
    return { width: 240, height: 250, w: 200, h: 220, cells: [{ e, x: 20, y: 14 }] };
  }
  if (view === "main") {
    const [w, h, left, top] = [74, 80, 26, 26];
    const cells = ELEMENTS.filter((e) => e.period <= 4 && MAIN_GROUPS.includes(e.group)).map((e) => ({ e, x: left + MAIN_GROUPS.indexOf(e.group) * w, y: top + (e.period - 1) * h }));
    return { width: left + 8 * w + 8, height: top + 4 * h + 8, w, h, cells };
  }
  const [w, h, left, top] = [38, 46, 22, 22];
  const cells: Cell[] = [];
  for (const e of ELEMENTS) {
    const f = (e.z >= 58 && e.z <= 71) || (e.z >= 90 && e.z <= 103);
    if (f) cells.push({ e, x: left + (e.z - (e.z <= 71 ? 58 : 90) + 3) * w, y: top + 7 * h + 14 + (e.z <= 71 ? 0 : h) });
    else cells.push({ e, x: left + (e.group - 1) * w, y: top + (e.period - 1) * h });
  }
  return { width: left + 18 * w + 6, height: top + 9 * h + 20, w, h, cells };
}

/** The element under a point of the drawing, if any. */
export function periodicAt(fig: PeriodicFigure, x: number, y: number): number | null {
  const L = periodicLayout(fig);
  const c = L.cells.find((c) => x >= c.x && x <= c.x + L.w && y >= c.y && y <= c.y + L.h);
  return c ? c.e.z : null;
}

/** Legend rows under the table: one swatch and name per family shown. */
function legend(fig: PeriodicFigure, cats: Category[], width: number, y0: number, lang: "az" | "ru" | "en"): { svg: string; height: number } {
  const out: string[] = [];
  let [x, y] = [10, y0];
  for (const c of cats) {
    const label = CATEGORY_NAMES[c][lang];
    const w = 22 + label.length * 6.3;
    if (x + w > width - 6) [x, y] = [10, y + 18];
    out.push(`<rect x="${r2(x)}" y="${r2(y)}" width="12" height="12" rx="2" fill="${CATEGORY_FILLS[c]}" stroke="${LINE}" stroke-width="0.8"/><text x="${r2(x + 16)}" y="${r2(y + 10)}" font-family="${FONT}" font-size="10.5" fill="${INK}">${esc(label)}</text>`);
    x += w + 10;
  }
  return { svg: out.join(""), height: y - y0 + 22 };
}

export function renderPeriodic(fig: PeriodicFigure): Rendered {
  const view = fig.view ?? "full";
  const lang = fig.lang ?? "az";
  const L = periodicLayout(fig);
  const marks = new Map<number, PeriodicMark>((fig.marks ?? []).map((m) => [m.z, m]));
  const colors = !!fig.show?.colors;
  const mass = view === "cell" ? fig.show?.mass !== false : !!fig.show?.mass;
  const names = view === "cell" ? true : view === "main" ? fig.show?.names !== false : false;
  const out: string[] = [];

  // Group numbers over the columns, period numbers beside the rows.
  if (view !== "cell") {
    const groups = view === "main" ? MAIN_GROUPS : Array.from({ length: 18 }, (_, i) => i + 1);
    const left = L.cells.reduce((m, c) => Math.min(m, c.x), Infinity);
    const top = L.cells.reduce((m, c) => Math.min(m, c.y), Infinity);
    groups.forEach((g, i) => {
      const label = fig.groups === "roman" ? romanGroup(g) : String(g);
      out.push(`<text x="${r2(left + i * L.w + L.w / 2)}" y="${r2(top - 7)}" font-family="${FONT}" font-size="${view === "main" ? 12 : 9.5}" font-weight="bold" text-anchor="middle" fill="${MUTED}">${label}</text>`);
    });
    for (let p = 1; p <= (view === "main" ? 4 : 7); p++) out.push(`<text x="${r2(left - 7)}" y="${r2(top + (p - 1) * L.h + L.h / 2 + 4)}" font-family="${FONT}" font-size="${view === "main" ? 12 : 9.5}" font-weight="bold" text-anchor="end" fill="${MUTED}">${p}</text>`);
  }

  for (const { e, x, y } of L.cells) {
    const m = marks.get(e.z);
    const fill = m?.color ? MARK_FILLS[m.color] : colors ? CATEGORY_FILLS[e.category] : "#ffffff";
    const [w, h] = [L.w, L.h];
    const big = view === "cell" ? 3.2 : view === "main" ? 1.6 : 1;
    out.push(`<g data-el="el:${e.z}"><rect x="${r2(x)}" y="${r2(y)}" width="${w}" height="${h}" fill="${fill}" stroke="${m?.color ? "#92400e" : LINE}" stroke-width="${m?.color ? 1.4 : 0.8}"/>`);
    if (m?.hidden) {
      out.push(`<text x="${r2(x + w / 2)}" y="${r2(y + h / 2 + 7 * big)}" font-family="${FONT}" font-size="${r2(20 * big)}" font-weight="bold" text-anchor="middle" fill="${INK}">${m.n ?? "?"}</text>`);
    } else {
      out.push(`<text x="${r2(x + 3 * big)}" y="${r2(y + 9 * big)}" font-family="${FONT}" font-size="${r2(8 * big)}" fill="${INK}">${e.z}</text>`);
      const symY = names || mass ? y + h * (view === "cell" ? 0.5 : 0.55) : y + h * 0.66;
      out.push(`<text x="${r2(x + w / 2)}" y="${r2(symY)}" font-family="${FONT}" font-size="${r2(15 * big)}" font-weight="bold" text-anchor="middle" fill="${INK}">${e.symbol}</text>`);
      if (names) out.push(`<text x="${r2(x + w / 2)}" y="${r2(y + h * (mass ? 0.74 : 0.84))}" font-family="${FONT}" font-size="${r2(view === "cell" ? 22 : 9.5)}" text-anchor="middle" fill="${INK}">${esc(e.names[lang])}</text>`);
      if (mass) out.push(`<text x="${r2(x + w / 2)}" y="${r2(y + h - 4 * big)}" font-family="${FONT}" font-size="${r2(view === "full" ? 7.5 : view === "main" ? 10 : 20)}" text-anchor="middle" fill="${MUTED}">${schoolMass(e)}</text>`);
      if (m?.n !== undefined) {
        const r = view === "full" ? 7.5 : 11;
        out.push(`<circle cx="${r2(x + w - r - 1)}" cy="${r2(y + r + 1)}" r="${r}" fill="#ffffff" stroke="${INK}" stroke-width="1.3"/><text x="${r2(x + w - r - 1)}" y="${r2(y + r + 1 + r * 0.42)}" font-family="${FONT}" font-size="${r2(r * 1.15)}" font-weight="bold" text-anchor="middle" fill="${INK}">${m.n}</text>`);
      }
    }
    out.push(`</g>`);
  }

  // Where the lanthanides and actinides belong in the main table.
  if (view === "full") {
    const [x, w, h] = [22 + 2 * L.w, L.w, L.h];
    for (const [row, label] of [[5, "57–71"], [6, "89–103"]] as const) {
      const y = 22 + row * h;
      out.push(`<rect x="${r2(x)}" y="${r2(y)}" width="${w}" height="${h}" fill="${colors ? CATEGORY_FILLS[row === 5 ? "lanthanide" : "actinide"] : "#f9fafb"}" stroke="${LINE}" stroke-width="0.8"/><text x="${r2(x + w / 2)}" y="${r2(y + h / 2 + 3)}" font-family="${FONT}" font-size="8" text-anchor="middle" fill="${MUTED}">${label}</text>`);
    }
  }

  let height = L.height;
  if (colors && view !== "cell") {
    const cats = CATEGORY_ORDER.filter((c) => L.cells.some((cell) => cell.e.category === c));
    const lg = legend(fig, cats, L.width, height + 2, lang);
    out.push(lg.svg);
    height += lg.height + 4;
  }
  return { svg: svgDocument(r2(L.width), r2(height), out.join(""), fig.alt), width: r2(L.width), height: r2(height) };
}
