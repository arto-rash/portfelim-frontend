import { esc, FONT, INK, MUTED, r2, svgDocument } from "./svg";
import type { Rendered } from "./types";

/**
 * The pH scale as school books draw it: fifteen squares 0–14 in the
 * universal indicator's colours (red, through green at 7, to violet), the
 * words acidic / neutral / basic under them, and pointers to substances at
 * their pH, named or numbered (to ask "which is at 1?"). Optionally the
 * colours of litmus, phenolphthalein and methyl orange in each medium.
 * Pointers are tappable (data-el="marker:0").
 */

export type PhMarker = { ph: number; label?: string; n?: number };

export type PhFigure = {
  v: 1;
  kind: "ph";
  markers?: PhMarker[];
  /** The indicator table under the scale (off unless true); the words under it (on unless false). */
  show?: { indicators?: boolean; words?: boolean };
  lang?: "az" | "ru" | "en";
  alt?: string;
};

/** The universal indicator's colour at pH 0, 1, … 14. */
export const PH_COLORS = ["#d7191c", "#e8432a", "#f26b2a", "#f7912a", "#fbb42c", "#f6d82e", "#c7d93a", "#5fb847", "#2e9e55", "#1b9180", "#1f78b4", "#3456a5", "#4b3f97", "#5b2d89", "#4a1d6e"];

type Medium = "acid" | "neutral" | "base";

/**
 * Indicator colours in acid / neutral / basic solution, as the books give
 * them: litmus red / violet / blue; phenolphthalein colourless / colourless
 * / crimson; methyl orange pink (red) / orange / yellow.
 */
export const INDICATORS: { id: "litmus" | "phenolphthalein" | "methylorange"; colors: Record<Medium, string | null> }[] = [
  { id: "litmus", colors: { acid: "#dc2626", neutral: "#7e22ce", base: "#2563eb" } },
  { id: "phenolphthalein", colors: { acid: null, neutral: null, base: "#c0266d" } },
  { id: "methylorange", colors: { acid: "#ec4870", neutral: "#f59e0b", base: "#facc15" } },
];

const WORDS = {
  az: {
    acid: "turş", neutral: "neytral", base: "qələvi", head: ["İndikator", "Turş", "Neytral", "Qələvi"],
    litmus: ["Lakmus", "qırmızı", "bənövşəyi", "göy"], phenolphthalein: ["Fenolftalein", "rəngsiz", "rəngsiz", "moruğu"], methylorange: ["Metiloranj", "çəhrayı", "narıncı", "sarı"],
  },
  ru: {
    acid: "кислая", neutral: "нейтральная", base: "щелочная", head: ["Индикатор", "Кислая", "Нейтральная", "Щелочная"],
    litmus: ["Лакмус", "красный", "фиолетовый", "синий"], phenolphthalein: ["Фенолфталеин", "бесцветный", "бесцветный", "малиновый"], methylorange: ["Метилоранж", "розовый", "оранжевый", "жёлтый"],
  },
  en: {
    acid: "acidic", neutral: "neutral", base: "basic", head: ["Indicator", "Acidic", "Neutral", "Basic"],
    litmus: ["Litmus", "red", "purple", "blue"], phenolphthalein: ["Phenolphthalein", "colourless", "colourless", "crimson"], methylorange: ["Methyl orange", "red", "orange", "yellow"],
  },
};

const X0 = 12;
const W = 24;
const BAR_H = 30;
const WIDTH = X0 * 2 + 15 * W;
const LABEL = 11.5;

/** Where a pH value sits on the bar (the middle of its square for whole numbers). */
export const phX = (ph: number) => X0 + (Math.min(14, Math.max(0, ph)) + 0.5) * W;

const markerText = (m: PhMarker) => (m.label ?? "").trim();
const markerWidth = (m: PhMarker) => (m.n !== undefined ? 17 : 0) + (markerText(m) ? (m.n !== undefined ? 4 : 0) + [...markerText(m)].length * LABEL * 0.6 : 0) || 10;

/** Pointer labels in levels over the bar, the nearest level where none overlaps. */
function levels(markers: PhMarker[]): { level: number[]; count: number } {
  const order = markers.map((m, i) => i).sort((a, b) => markers[a].ph - markers[b].ph);
  const taken: [number, number][][] = [];
  const level: number[] = [];
  for (const i of order) {
    const w = markerWidth(markers[i]);
    let x0 = phX(markers[i].ph) - w / 2;
    x0 = Math.max(4, Math.min(WIDTH - 4 - w, x0));
    const span: [number, number] = [x0 - 4, x0 + w + 4];
    let k = 0;
    while (taken[k]?.some(([a, b]) => span[0] < b && span[1] > a)) k++;
    (taken[k] ??= []).push(span);
    level[i] = k;
  }
  return { level, count: taken.length };
}

export type PhLayout = { width: number; barY: number; height: number };

export function phLayout(fig: PhFigure): PhLayout {
  const markers = fig.markers ?? [];
  const { count } = levels(markers);
  const barY = markers.length ? 14 + count * 20 + 14 : 10;
  const words = fig.show?.words !== false;
  let height = barY + BAR_H + (words ? 32 : 8);
  if (fig.show?.indicators) height += 4 * 24 + 10;
  return { width: WIDTH, barY, height };
}

/** The pH under a point of the bar (to half a unit), or null off the bar. */
export function phAt(fig: PhFigure, x: number, y: number): number | null {
  const L = phLayout(fig);
  if (y < L.barY - 6 || y > L.barY + BAR_H + 6 || x < X0 || x > X0 + 15 * W) return null;
  return Math.min(14, Math.max(0, Math.round(((x - X0) / W - 0.5) * 2) / 2));
}

export function renderPh(fig: PhFigure): Rendered {
  const lang = fig.lang ?? "az";
  const t = WORDS[lang];
  const L = phLayout(fig);
  const markers = fig.markers ?? [];
  const out: string[] = [];
  const { barY } = L;

  // The squares, numbered; dark ones with white numbers.
  PH_COLORS.forEach((c, i) => {
    const x = X0 + i * W;
    const light = i >= 3 && i <= 8;
    out.push(`<rect x="${x}" y="${barY}" width="${W}" height="${BAR_H}" fill="${c}"/><text x="${r2(x + W / 2)}" y="${r2(barY + BAR_H / 2 + 4.6)}" font-family="${FONT}" font-size="13" font-weight="bold" text-anchor="middle" fill="${light ? INK : "#ffffff"}">${i}</text>`);
  });
  out.push(`<rect x="${X0}" y="${barY}" width="${15 * W}" height="${BAR_H}" fill="none" stroke="${INK}" stroke-width="1"/>`);

  // Acidic, neutral, basic under the squares.
  let y = barY + BAR_H;
  if (fig.show?.words !== false) {
    const by = y + 6;
    const bracket = (a: number, b: number, text: string) => {
      const [x0, x1] = [X0 + a * W + 2, X0 + (b + 1) * W - 2];
      return `<path d="M${r2(x0)} ${by}V${by + 4}H${r2(x1)}V${by}" fill="none" stroke="${MUTED}" stroke-width="1"/><text x="${r2((x0 + x1) / 2)}" y="${by + 18}" font-family="${FONT}" font-size="12" text-anchor="middle" fill="${INK}">${esc(text)}</text>`;
    };
    out.push(bracket(0, 6, t.acid), `<path d="M${r2(phX(7))} ${by}V${by + 4}" stroke="${MUTED}" stroke-width="1"/><text x="${r2(phX(7))}" y="${by + 18}" font-family="${FONT}" font-size="12" text-anchor="middle" fill="${INK}">${esc(t.neutral)}</text>`, bracket(8, 14, t.base));
    y += 32;
  } else y += 8;

  // Pointers: a label (or number) above, a line down to a triangle on the bar.
  // The first level sits nearest the bar; lines are drawn under every label,
  // and labels carry a white halo, so a line passing behind one never hides it.
  const { level, count } = levels(markers);
  const lines: string[] = [];
  const tags: string[] = [];
  markers.forEach((m, i) => {
    const x = phX(m.ph);
    const w = markerWidth(m);
    const lx = Math.max(4, Math.min(WIDTH - 4 - w, x - w / 2));
    const ly = 14 + (count - 1 - level[i]) * 20;
    let cx = lx;
    let tag = "";
    if (m.n !== undefined) {
      tag += `<circle cx="${r2(cx + 8)}" cy="${r2(ly + 1)}" r="8" fill="#ffffff" stroke="${INK}" stroke-width="1.3"/><text x="${r2(cx + 8)}" y="${r2(ly + 5)}" font-family="${FONT}" font-size="11" font-weight="bold" text-anchor="middle" fill="${INK}">${m.n}</text>`;
      cx += 21;
    }
    const text = markerText(m);
    if (text) {
      const attrs = `x="${r2(cx)}" y="${r2(ly + 5)}" font-family="${FONT}" font-size="${LABEL}"`;
      tag += `<text ${attrs} fill="none" stroke="#ffffff" stroke-width="4" stroke-linejoin="round">${esc(text)}</text><text ${attrs} fill="${INK}">${esc(text)}</text>`;
    } else if (m.n === undefined) tag += `<circle cx="${r2(x)}" cy="${r2(ly + 1)}" r="3" fill="${INK}"/>`;
    lines.push(`<path d="M${r2(x)} ${r2(ly + (m.n !== undefined && !text ? 9 : 8))}V${r2(barY - 7)}" stroke="${INK}" stroke-width="1"/><path d="M${r2(x - 5)} ${r2(barY - 8)}H${r2(x + 5)}L${r2(x)} ${r2(barY - 1)}Z" fill="${INK}"/>`);
    tags.push(`<g data-el="marker:${i}">${tag}</g>`);
  });
  out.push(...lines.map((l, i) => `<g data-el="marker:${i}">${l}</g>`), ...tags);

  // The indicator table.
  if (fig.show?.indicators) {
    const top = y + 6;
    const nameW = 108;
    const colW = (15 * W - nameW) / 3;
    const rowH = 24;
    const rows = [t.head, ...INDICATORS.map((ind) => t[ind.id])];
    rows.forEach((row, r) => {
      const ry = top + r * rowH;
      row.forEach((cell, c) => {
        const x = c === 0 ? X0 : X0 + nameW + (c - 1) * colW;
        const w = c === 0 ? nameW : colW;
        const head = r === 0 || c === 0;
        out.push(`<rect x="${r2(x)}" y="${r2(ry)}" width="${r2(w)}" height="${rowH}" fill="${head ? "#f9fafb" : "#ffffff"}" stroke="#9ca3af" stroke-width="0.8"/>`);
        if (r > 0 && c > 0) {
          const color = INDICATORS[r - 1].colors[(["acid", "neutral", "base"] as const)[c - 1]];
          out.push(`<circle cx="${r2(x + 11)}" cy="${r2(ry + rowH / 2)}" r="5.5" fill="${color ?? "#ffffff"}" stroke="${color ? "none" : MUTED}" stroke-width="0.9"${color ? "" : ' stroke-dasharray="2 1.6"'}/>`);
          out.push(`<text x="${r2(x + 20)}" y="${r2(ry + rowH / 2 + 3.8)}" font-family="${FONT}" font-size="10.5" fill="${INK}">${esc(cell)}</text>`);
        } else {
          out.push(`<text x="${r2(c === 0 ? x + 6 : x + w / 2)}" y="${r2(ry + rowH / 2 + 3.8)}" font-family="${FONT}" font-size="10.5" font-weight="bold" text-anchor="${c === 0 ? "start" : "middle"}" fill="${INK}">${esc(cell)}</text>`);
        }
      });
    });
  }

  return { svg: svgDocument(L.width, r2(L.height), out.join(""), fig.alt), width: L.width, height: r2(L.height) };
}
