import { esc, FONT, INK, MUTED, r2, svgDocument } from "./svg";
import type { Rendered } from "./types";

/**
 * The solubility table ("həll olma cədvəli", «таблица растворимости») as
 * Azerbaijani and Russian school books print it: anions down the side,
 * cations across the top, one letter per cell. The whole table, or a few
 * rows and columns the teacher picks so it fits a phone. Cells can be
 * tinted, numbered or hidden behind "?" (to ask "does it dissolve?"); every
 * cell is tappable (data-el="cell:Ag+|Cl-").
 */

export type SolubilityMark = { cation: string; anion: string; n?: number; hidden?: boolean; color?: "yellow" | "blue" | "green" | "red" };

export type SolubilityFigure = {
  v: 1;
  kind: "solubility";
  /** The whole table, or only the rows and columns in `cations` / `anions`. */
  view?: "full" | "part";
  cations?: string[];
  anions?: string[];
  marks?: SolubilityMark[];
  /** Cells coloured by solubility (on unless false): off when the colours would give the answer away. */
  show?: { colors?: boolean };
  lang?: "az" | "ru" | "en";
  alt?: string;
};

/** Soluble, slightly soluble, insoluble, does not exist or decomposes in water. */
export type Solubility = "R" | "M" | "N" | "-";

/** Ions in the books' order; the id is how marks and taps name them. */
export const CATIONS = ["H+", "Li+", "K+", "Na+", "NH4+", "Ba2+", "Ca2+", "Mg2+", "Sr2+", "Al3+", "Cr3+", "Fe2+", "Fe3+", "Ni2+", "Co2+", "Mn2+", "Zn2+", "Ag+", "Hg2+", "Pb2+", "Sn2+", "Cu2+"] as const;
export const ANIONS = ["OH-", "F-", "Cl-", "Br-", "I-", "S2-", "SO32-", "SO42-", "NO3-", "PO43-", "CO32-", "SiO32-", "CH3COO-"] as const;

/** How an ion is written: the formula (digits become subscripts) and the charge (a superscript). */
const ION: Record<string, [string, string]> = {
  "H+": ["H", "+"], "Li+": ["Li", "+"], "K+": ["K", "+"], "Na+": ["Na", "+"], "NH4+": ["NH4", "+"], "Ba2+": ["Ba", "2+"], "Ca2+": ["Ca", "2+"], "Mg2+": ["Mg", "2+"],
  "Sr2+": ["Sr", "2+"], "Al3+": ["Al", "3+"], "Cr3+": ["Cr", "3+"], "Fe2+": ["Fe", "2+"], "Fe3+": ["Fe", "3+"], "Ni2+": ["Ni", "2+"], "Co2+": ["Co", "2+"], "Mn2+": ["Mn", "2+"],
  "Zn2+": ["Zn", "2+"], "Ag+": ["Ag", "+"], "Hg2+": ["Hg", "2+"], "Pb2+": ["Pb", "2+"], "Sn2+": ["Sn", "2+"], "Cu2+": ["Cu", "2+"],
  "OH-": ["OH", "−"], "F-": ["F", "−"], "Cl-": ["Cl", "−"], "Br-": ["Br", "−"], "I-": ["I", "−"], "S2-": ["S", "2−"], "SO32-": ["SO3", "2−"], "SO42-": ["SO4", "2−"],
  "NO3-": ["NO3", "−"], "PO43-": ["PO4", "3−"], "CO32-": ["CO3", "2−"], "SiO32-": ["SiO3", "2−"], "CH3COO-": ["CH3COO", "−"],
};

/*
 * The table, row per anion, one letter per cation in CATIONS order:
 * R soluble (> 1 g in 100 g of water), M slightly soluble (0.01–1 g),
 * N insoluble (< 0.01 g), - does not exist or decomposes in water.
 * Convention: the standard Russian / Azerbaijani school table (as in the
 * Rudzitis and Gabrielyan textbooks and the Azerbaijani 7–9 grade books).
 *
 *               H   Li  K   Na  NH4 Ba  Ca  Mg  Sr  Al  Cr  Fe2 Fe3 Ni  Co  Mn  Zn  Ag  Hg  Pb  Sn  Cu
 */
const TABLE: Record<(typeof ANIONS)[number], string> = {
  "OH-":         "-   R   R   R   R   R   M   N   M   N   N   N   N   N   N   N   N   -   -   N   N   N",
  "F-":          "R   M   R   R   R   M   N   M   N   M   N   N   N   R   R   R   M   R   -   N   R   R",
  "Cl-":         "R   R   R   R   R   R   R   R   R   R   R   R   R   R   R   R   R   N   R   M   R   R",
  "Br-":         "R   R   R   R   R   R   R   R   R   R   R   R   R   R   R   R   R   N   M   M   R   R",
  "I-":          "R   R   R   R   R   R   R   R   R   R   R   R   -   R   R   R   R   N   N   N   M   -",
  "S2-":         "R   R   R   R   R   R   M   R   R   -   -   N   -   N   N   N   N   N   N   N   N   N",
  "SO32-":       "R   R   R   R   R   N   N   M   N   -   -   N   -   N   N   N   N   N   -   N   -   -",
  "SO42-":       "R   R   R   R   R   N   M   R   N   R   R   R   R   R   R   R   R   M   -   N   R   R",
  "NO3-":        "R   R   R   R   R   R   R   R   R   R   R   R   R   R   R   R   R   R   R   R   -   R",
  "PO43-":       "R   M   R   R   R   N   N   N   N   N   N   N   N   N   N   N   N   N   N   N   N   N",
  "CO32-":       "R   R   R   R   R   N   N   M   N   -   -   N   -   N   N   N   N   N   -   N   -   -",
  "SiO32-":      "N   R   R   R   -   N   N   N   N   -   -   N   -   N   N   N   N   -   -   N   -   -",
  "CH3COO-":     "R   R   R   R   R   R   R   R   R   M   R   R   -   R   R   R   R   M   R   R   -   R",
};

/** Acids that leave the solution as a gas or fall apart: H₂S (gas), H₂SO₃ → SO₂, H₂CO₃ → CO₂. The books mark them with ↑. */
const VOLATILE = new Set(["H+|S2-", "H+|SO32-", "H+|CO32-"]);

/** An ion's formula and charge, for writing it elsewhere (the editor's chips). */
export const ionParts = (id: string): [string, string] => ION[id] ?? [id, ""];

export const isCation = (id: string) => (CATIONS as readonly string[]).includes(id);
export const isAnion = (id: string) => (ANIONS as readonly string[]).includes(id);

/** The cell's value, or null for ions the table does not have. */
export function solubility(cation: string, anion: string): Solubility | null {
  const i = (CATIONS as readonly string[]).indexOf(cation);
  const row = TABLE[anion as (typeof ANIONS)[number]];
  return i < 0 || !row ? null : (row.split(/\s+/)[i] as Solubility);
}

export const isVolatile = (cation: string, anion: string) => VOLATILE.has(`${cation}|${anion}`);

export const SOL_LETTERS: Record<"az" | "ru" | "en", Record<Solubility, string>> = {
  az: { R: "H", M: "A", N: "Ç", "-": "—" },
  ru: { R: "Р", M: "М", N: "Н", "-": "—" },
  en: { R: "S", M: "sS", N: "I", "-": "—" },
};

const SOL_WORDS: Record<"az" | "ru" | "en", Record<Solubility | "up", string>> = {
  az: { R: "həll olur", M: "az həll olur", N: "həll olmur (çöküntü)", "-": "mövcud deyil və ya suda parçalanır", up: "uçucudur və ya parçalanır (qaz)" },
  ru: { R: "растворимо", M: "малорастворимо", N: "нерастворимо", "-": "не существует или разлагается водой", up: "летучее или неустойчивое (газ)" },
  en: { R: "soluble", M: "slightly soluble", N: "insoluble (precipitate)", "-": "does not exist or decomposes in water", up: "volatile or unstable (gas)" },
};

const CORNER: Record<"az" | "ru" | "en", [string, string]> = { az: ["Kation", "Anion"], ru: ["Катион", "Анион"], en: ["Cation", "Anion"] };

/** Soft fills: green dissolves, yellow a little, rose not at all, grey "—"; they print as light greys. */
export const SOL_FILLS: Record<Solubility, string> = { R: "#dcfce7", M: "#fef3c7", N: "#fde2e4", "-": "#f3f4f6" };
export const MARK_FILLS = { yellow: "#fde047", blue: "#93c5fd", green: "#86efac", red: "#fca5a5" } as const;
const LINE = "#9ca3af";

/** A few rows and columns that fit a phone: the usual exam questions. */
export const PART_CATIONS = ["Na+", "Ca2+", "Ba2+", "Ag+", "Cu2+"];
export const PART_ANIONS = ["OH-", "Cl-", "SO42-", "CO32-", "NO3-"];

/**
 * An ion as <tspan>s: digits in the formula small and low, the charge small
 * and high (dy shifts, which every SVG renderer follows).
 */
export function ionTspans(id: string, size: number): string {
  const [formula, charge] = ION[id] ?? [id, ""];
  const small = r2(size * 0.68);
  const down = r2(size * 0.3);
  const up = r2(size * 0.42);
  let out = "";
  let shift = 0;
  const move = (to: number) => {
    const d = r2(to - shift);
    shift = to;
    return d ? ` dy="${d}"` : "";
  };
  for (const part of formula.match(/\d+|\D+/g) ?? []) {
    if (/^\d/.test(part)) out += `<tspan font-size="${small}"${move(down)}>${part}</tspan>`;
    else out += `<tspan${move(0)}>${esc(part)}</tspan>`;
  }
  if (charge) out += `<tspan font-size="${small}"${move(-up)}>${charge}</tspan>`;
  return out;
}

function ionText(x: number, y: number, id: string, size: number, anchor: "start" | "middle" | "end" = "middle", fill = INK): string {
  return `<text x="${r2(x)}" y="${r2(y)}" font-family="${FONT}" font-size="${size}" font-weight="bold" text-anchor="${anchor}" fill="${fill}">${ionTspans(id, size)}</text>`;
}

export type SolubilityLayout = {
  width: number;
  cationIds: string[];
  anionIds: string[];
  /** Left edge of the cells, top edge of the cells, one cell's size. */
  x0: number;
  y0: number;
  w: number;
  h: number;
};

/** The rows and columns drawn: all of them, or the picked ones in the books' order. */
export function solubilityIons(fig: SolubilityFigure): { cations: string[]; anions: string[] } {
  if ((fig.view ?? "full") === "full") return { cations: [...CATIONS], anions: [...ANIONS] };
  const pick = (all: readonly string[], chosen: string[] | undefined, fallback: string[]) => {
    const list = all.filter((id) => (chosen ?? []).includes(id));
    return list.length ? list : fallback;
  };
  return { cations: pick(CATIONS, fig.cations, PART_CATIONS), anions: pick(ANIONS, fig.anions, PART_ANIONS) };
}

export function solubilityLayout(fig: SolubilityFigure): SolubilityLayout {
  const { cations, anions } = solubilityIons(fig);
  const full = (fig.view ?? "full") === "full";
  const [w, h] = full ? [34, 25] : [54, 36];
  // The side column fits the longest anion (CH₃COO⁻ is the widest).
  const side = anions.includes("CH3COO-") ? (full ? 68 : 92) : full ? 52 : 70;
  const x0 = 6 + side;
  const y0 = full ? 32 : 40;
  return { width: x0 + cations.length * w + 6, cationIds: cations, anionIds: anions, x0, y0, w, h };
}

/** The cell under a point of the drawing, if any. */
export function solubilityAt(fig: SolubilityFigure, x: number, y: number): { cation: string; anion: string } | null {
  const L = solubilityLayout(fig);
  const c = Math.floor((x - L.x0) / L.w);
  const a = Math.floor((y - L.y0) / L.h);
  if (x < L.x0 || y < L.y0 || c >= L.cationIds.length || a >= L.anionIds.length) return null;
  return { cation: L.cationIds[c], anion: L.anionIds[a] };
}

/** The key under the table, wrapped to its width. */
function legend(lang: "az" | "ru" | "en", width: number, y0: number, volatile: boolean, colors: boolean, size: number): { svg: string; height: number } {
  const out: string[] = [];
  const keys: (Solubility | "up")[] = ["R", "M", "N", "-", ...(volatile ? (["up"] as const) : [])];
  const chip = size * 1.9;
  let [x, y] = [8, y0];
  for (const k of keys) {
    const wordW = SOL_WORDS[lang][k].length * size * 0.6;
    const itemW = chip + 6 + wordW;
    if (x > 8 && x + itemW > width - 6) [x, y] = [8, y + chip + 6];
    const fill = k === "up" || !colors ? "#ffffff" : SOL_FILLS[k];
    out.push(
      `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(chip)}" height="${r2(chip)}" rx="3" fill="${fill}" stroke="${LINE}" stroke-width="0.8"/>` +
        `<text x="${r2(x + chip / 2)}" y="${r2(y + chip / 2 + size * 0.38)}" font-family="${FONT}" font-size="${size}" font-weight="bold" text-anchor="middle" fill="${INK}">${k === "up" ? "↑" : esc(SOL_LETTERS[lang][k])}</text>` +
        `<text x="${r2(x + chip + 5)}" y="${r2(y + chip / 2 + size * 0.36)}" font-family="${FONT}" font-size="${size}" fill="${INK}">${esc(SOL_WORDS[lang][k])}</text>`,
    );
    x += itemW + 14;
  }
  return { svg: out.join(""), height: y - y0 + chip + 4 };
}

export function renderSolubility(fig: SolubilityFigure): Rendered {
  const lang = fig.lang ?? "az";
  const full = (fig.view ?? "full") === "full";
  const colors = fig.show?.colors !== false;
  const L = solubilityLayout(fig);
  const { x0, y0, w, h } = L;
  const marks = new Map((fig.marks ?? []).map((m) => [`${m.cation}|${m.anion}`, m]));
  const ionSize = full ? 11 : 14;
  const letterSize = full ? 12.5 : 17;
  const out: string[] = [];
  const bottom = y0 + L.anionIds.length * h;
  const right = x0 + L.cationIds.length * w;

  // The corner: cations to the right, anions down, split by a diagonal.
  const [cx, cy] = [6, 6];
  out.push(`<rect x="${cx}" y="${cy}" width="${r2(x0 - cx)}" height="${r2(y0 - cy)}" fill="#f9fafb" stroke="${LINE}" stroke-width="0.8"/><path d="M${cx} ${cy}L${r2(x0)} ${r2(y0)}" stroke="${LINE}" stroke-width="0.8"/>`);
  const cs = full ? 7.5 : 9.5;
  out.push(`<text x="${r2(x0 - 3)}" y="${r2(cy + cs + 1)}" font-family="${FONT}" font-size="${cs}" text-anchor="end" fill="${MUTED}">${CORNER[lang][0]}</text>`);
  out.push(`<text x="${cx + 3}" y="${r2(y0 - 3)}" font-family="${FONT}" font-size="${cs}" fill="${MUTED}">${CORNER[lang][1]}</text>`);

  // Headers: cations over the columns, anions beside the rows.
  L.cationIds.forEach((id, i) => {
    const x = x0 + i * w;
    out.push(`<g data-el="cation:${id}"><rect x="${r2(x)}" y="${cy}" width="${w}" height="${r2(y0 - cy)}" fill="#f9fafb" stroke="${LINE}" stroke-width="0.8"/>${ionText(x + w / 2 - 1, cy + (y0 - cy) / 2 + ionSize * 0.45, id, ionSize)}</g>`);
  });
  L.anionIds.forEach((id, j) => {
    const y = y0 + j * h;
    out.push(`<g data-el="anion:${id}"><rect x="${cx}" y="${r2(y)}" width="${r2(x0 - cx)}" height="${h}" fill="#f9fafb" stroke="${LINE}" stroke-width="0.8"/>${ionText(cx + 5, y + h / 2 + ionSize * 0.4, id, ionSize, "start")}</g>`);
  });

  let volatileShown = false;
  L.anionIds.forEach((anion, j) => {
    L.cationIds.forEach((cation, i) => {
      const [x, y] = [x0 + i * w, y0 + j * h];
      const value = solubility(cation, anion) ?? "-";
      const m = marks.get(`${cation}|${anion}`);
      const fill = m?.color ? MARK_FILLS[m.color] : m?.hidden || !colors ? "#ffffff" : SOL_FILLS[value];
      out.push(`<g data-el="cell:${cation}|${anion}"><rect x="${r2(x)}" y="${r2(y)}" width="${w}" height="${h}" fill="${fill}" stroke="${LINE}" stroke-width="0.8"/>`);
      if (m?.hidden) {
        out.push(`<text x="${r2(x + w / 2)}" y="${r2(y + h / 2 + letterSize * 0.38)}" font-family="${FONT}" font-size="${letterSize}" font-weight="bold" text-anchor="middle" fill="${INK}">${m.n ?? "?"}</text>`);
      } else {
        const letter = SOL_LETTERS[lang][value];
        const size = letter.length > 1 ? letterSize * 0.82 : letterSize;
        // A number badge sits in the top-left corner; the letter steps aside for it.
        const r = full ? 5.5 : 8;
        const lx = x + w / 2 + (m?.n !== undefined ? r * 0.8 : 0);
        out.push(`<text x="${r2(lx)}" y="${r2(y + h / 2 + size * 0.38)}" font-family="${FONT}" font-size="${r2(size)}" text-anchor="middle" fill="${value === "-" ? MUTED : INK}">${esc(letter)}</text>`);
        if (isVolatile(cation, anion)) {
          volatileShown = true;
          out.push(`<text x="${r2(x + w - 3)}" y="${r2(y + letterSize * 0.85)}" font-family="${FONT}" font-size="${r2(letterSize * 0.75)}" text-anchor="end" fill="${INK}">↑</text>`);
        }
        if (m?.n !== undefined) {
          out.push(`<circle cx="${r2(x + r + 1.5)}" cy="${r2(y + r + 1.5)}" r="${r}" fill="#ffffff" stroke="${INK}" stroke-width="1.2"/><text x="${r2(x + r + 1.5)}" y="${r2(y + r + 1.5 + r * 0.42)}" font-family="${FONT}" font-size="${r2(r * 1.25)}" font-weight="bold" text-anchor="middle" fill="${INK}">${m.n}</text>`);
        }
      }
      out.push(`</g>`);
    });
  });

  // Marked cells get a darker frame, drawn last so neighbours do not cover it.
  for (const m of marks.values()) {
    const i = L.cationIds.indexOf(m.cation);
    const j = L.anionIds.indexOf(m.anion);
    if (i < 0 || j < 0 || !(m.color || m.hidden)) continue;
    out.push(`<rect x="${r2(x0 + i * w)}" y="${r2(y0 + j * h)}" width="${w}" height="${h}" fill="none" stroke="${m.color ? "#92400e" : INK}" stroke-width="1.6" pointer-events="none"/>`);
  }
  out.push(`<rect x="${cx}" y="${cy}" width="${r2(right - cx)}" height="${r2(bottom - cy)}" fill="none" stroke="#6b7280" stroke-width="1.2" pointer-events="none"/>`);

  const lg = legend(lang, L.width, bottom + 10, volatileShown, colors, full ? 10.5 : 12);
  out.push(lg.svg);
  const height = r2(bottom + 10 + lg.height + 4);
  return { svg: svgDocument(r2(L.width), height, out.join(""), fig.alt), width: r2(L.width), height };
}
