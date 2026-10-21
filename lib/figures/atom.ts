import { element, type Element } from "./elements";
import { esc, FONT, INK, MUTED, r2, svgDocument } from "./svg";
import type { Rendered } from "./types";

/**
 * One atom (or simple ion) as school books draw it: the Bohr picture with
 * shells and electron dots, the electron configuration line, the orbital box
 * diagram, or the Lewis dot symbol. Everything follows from Z and the
 * charge: the configuration is built by the n + l rule with the known
 * exceptions, ions lose electrons from the outermost subshell first (4s
 * before 3d) and gain them in filling order.
 */

export type AtomView = "shells" | "config" | "orbitals" | "lewis";
export type AtomFigure = {
  v: 1;
  kind: "atom";
  z: number;
  /** An ion's charge, −3 … +3. */
  charge?: number;
  massNumber?: number;
  view?: AtomView;
  /** Drawn from the Fizika section: it opens there again, not in Kimya. */
  physics?: boolean;
  show?: {
    /** p⁺ and n⁰ in the nucleus (shells); on unless false. */
    nucleus?: boolean;
    /** The element symbol; on unless false (off: "+Z" in the nucleus, no symbol in the other views). */
    symbol?: boolean;
    /** Draw the electrons but hide the numbers, to ask for them. */
    hideCounts?: boolean;
  };
  lang?: "az" | "ru" | "en";
  alt?: string;
};

export const ATOM_LIMITS = { charge: 3, z: 118 } as const;

const L_LETTER = ["s", "p", "d", "f"];
/** A subshell and its electrons: n, l (0 = s … 3 = f), count. */
export type Subshell = { n: number; l: number; e: number };
export const subshellName = (s: { n: number; l: number }) => `${s.n}${L_LETTER[s.l]}`;
const capacity = (l: number) => 2 * (2 * l + 1);

/** Subshells in filling order (n + l, then n): 1s 2s 2p 3s 3p 4s 3d 4p 5s 4d … */
const MADELUNG: { n: number; l: number }[] = (() => {
  const out: { n: number; l: number }[] = [];
  for (let n = 1; n <= 7; n++) for (let l = 0; l < Math.min(n, 4); l++) out.push({ n, l });
  return out.sort((a, b) => a.n + a.l - (b.n + b.l) || a.n - b.n);
})();

/**
 * Ground states that break the filling rule: electrons moved from the first
 * subshell to the second (Cr 3d⁵4s¹, Cu 3d¹⁰4s¹, Pd 4d¹⁰, Au 5d¹⁰6s¹…).
 */
const EXCEPTIONS: Record<number, [string, string, number][]> = {
  24: [["4s", "3d", 1]],
  29: [["4s", "3d", 1]],
  41: [["5s", "4d", 1]],
  42: [["5s", "4d", 1]],
  44: [["5s", "4d", 1]],
  45: [["5s", "4d", 1]],
  46: [["5s", "4d", 2]],
  47: [["5s", "4d", 1]],
  57: [["4f", "5d", 1]],
  58: [["4f", "5d", 1]],
  64: [["4f", "5d", 1]],
  78: [["6s", "5d", 1]],
  79: [["6s", "5d", 1]],
  89: [["5f", "6d", 1]],
  90: [["5f", "6d", 2]],
  91: [["5f", "6d", 1]],
  92: [["5f", "6d", 1]],
  93: [["5f", "6d", 1]],
  96: [["5f", "6d", 1]],
  103: [["6d", "7p", 1]],
};

const byShell = (a: { n: number; l: number }, b: { n: number; l: number }) => a.n - b.n || a.l - b.l;

/** The neutral atom's configuration, subshells in shell order (1s 2s 2p 3s 3p 3d 4s…), empty ones left out. */
export function neutralConfig(z: number): Subshell[] {
  const occ = new Map<string, Subshell>();
  let left = z;
  for (const s of MADELUNG) {
    if (left <= 0) break;
    const e = Math.min(left, capacity(s.l));
    occ.set(subshellName(s), { ...s, e });
    left -= e;
  }
  for (const [from, to, k] of EXCEPTIONS[z] ?? []) {
    const a = occ.get(from)!;
    a.e -= k;
    const name = /^(\d)([spdf])$/.exec(to)!;
    const b = occ.get(to) ?? { n: Number(name[1]), l: L_LETTER.indexOf(name[2]), e: 0 };
    b.e += k;
    occ.set(to, b);
  }
  return [...occ.values()].filter((s) => s.e > 0).sort(byShell);
}

/** The charge a figure can really have: −3 … +3, never more electrons taken than there are. */
export function atomCharge(fig: Pick<AtomFigure, "z" | "charge">): number {
  const c = Math.round(fig.charge ?? 0);
  return Math.max(-ATOM_LIMITS.charge, Math.min(ATOM_LIMITS.charge, c, fig.z));
}

/**
 * The configuration of an atom or ion. A cation loses electrons from the
 * highest shell first, and within it from the highest subshell (Fe²⁺: 4s²
 * goes, 3d⁶ stays); an anion's extra electrons go where the next ones would.
 */
export function electronConfig(z: number, charge = 0): Subshell[] {
  const subs = neutralConfig(z).map((s) => ({ ...s }));
  if (charge > 0) {
    let k = charge;
    while (k > 0) {
      const outer = subs.filter((s) => s.e > 0).sort((a, b) => b.n - a.n || b.l - a.l)[0];
      if (!outer) break;
      outer.e--;
      k--;
    }
  } else if (charge < 0) {
    let k = -charge;
    for (const m of MADELUNG) {
      if (k <= 0) break;
      let s = subs.find((x) => x.n === m.n && x.l === m.l);
      if (!s) subs.push((s = { ...m, e: 0 }));
      const add = Math.min(k, capacity(m.l) - s.e);
      s.e += add;
      k -= add;
    }
  }
  return subs.filter((s) => s.e > 0).sort(byShell);
}

/** Electrons per shell: Na 2, 8, 1; Fe 2, 8, 14, 2. */
export function shellCounts(z: number, charge = 0): number[] {
  const out: number[] = [];
  for (const s of electronConfig(z, charge)) out[s.n - 1] = (out[s.n - 1] ?? 0) + s.e;
  return Array.from(out, (x) => x ?? 0);
}

/** "1s² 2s² 2p⁶ 3s¹" in plain text. */
const SUP_DIGITS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const sup = (n: number) => [...String(n)].map((d) => SUP_DIGITS[Number(d)]).join("");
const sub = (n: number) => [...String(n)].map((d) => "₀₁₂₃₄₅₆₇₈₉"[Number(d)]).join("");
export const configText = (subs: Subshell[]) => subs.map((s) => `${subshellName(s)}${sup(s.e)}`).join(" ");

/** "+", "2−" … as written after an ion's symbol (empty for an atom). */
export function chargeText(charge: number): string {
  if (!charge) return "";
  return `${Math.abs(charge) > 1 ? Math.abs(charge) : ""}${charge > 0 ? "+" : "−"}`;
}

/** A main-group element (groups 1, 2, 13–18): the ones a Lewis symbol is drawn for. */
export const isMainGroup = (e: Element) => e.group <= 2 || e.group >= 13;

/** Valence electrons of a main-group atom or ion (0 … 8): Na 1, Cl 7, Cl⁻ 8, Na⁺ 0. */
export function valenceElectrons(z: number, charge = 0): number {
  const e = element(z);
  if (!e) return 0;
  const base = z === 2 ? 2 : e.group <= 2 ? e.group : e.group - 10;
  return Math.max(0, Math.min(8, base - charge));
}

/** Arrows per box of a subshell by Hund's rule: one up in every box first, then the downs. */
export function hundBoxes(l: number, electrons: number): ("up" | "pair" | "empty")[] {
  const k = 2 * l + 1;
  return Array.from({ length: k }, (_, i) => (i < electrons - k ? "pair" : i < electrons ? "up" : "empty"));
}

/** The mass number the figure uses: the teacher's, else the rounded atomic mass. */
export function massNumberOf(fig: Pick<AtomFigure, "z" | "massNumber">): number {
  const e = element(fig.z);
  const def = e ? Math.round(e.mass) : fig.z;
  const a = fig.massNumber;
  return a !== undefined && Number.isInteger(a) && a >= fig.z && a <= 300 ? a : def;
}

/** The view actually drawn: a Lewis symbol only for main-group elements, else the shells. */
export function atomView(fig: AtomFigure): AtomView {
  const view = fig.view ?? "shells";
  const e = element(fig.z);
  return view === "lewis" && (!e || !isMainGroup(e)) ? "shells" : view;
}

// ——— drawing ———

const ACCENT = "#1d4ed8";
const SHELL = "#9ca3af";
const NUCLEUS_FILL = "#ffe3e3";
const NUCLEUS_LINE = "#b91c1c";

type Piece = { t: string; sup?: boolean; sub?: boolean };
/** DejaVu Sans advance widths (em) for the characters these figures set; others ~0.62. */
const ADV: Record<string, number> = { s: 0.521, p: 0.635, d: 0.635, f: 0.352, "+": 0.838, "−": 0.838, ":": 0.337, ",": 0.318, " ": 0.318, "[": 0.39, "]": 0.39 };
const charW = (c: string) => ADV[c] ?? (/\d/.test(c) ? 0.636 : /[A-Z]/.test(c) ? 0.72 : /[a-z]/.test(c) ? 0.58 : 0.62);
const piecesWidth = (pieces: Piece[], size: number) => pieces.reduce((w, p) => w + [...p.t].reduce((a, c) => a + charW(c), 0) * size * (p.sup || p.sub ? 0.66 : 1), 0);

/** Text with real raised and lowered indices (tspans), as a book sets 1s² or ₁₁Na. */
function rich(x: number, y: number, pieces: Piece[], opts: { size: number; anchor?: "start" | "middle" | "end"; fill?: string; bold?: boolean }): string {
  const { size, anchor = "start", fill = INK, bold = false } = opts;
  let at = 0;
  const spans = pieces
    .map((p) => {
      const target = p.sup ? -size * 0.42 : p.sub ? size * 0.22 : 0;
      const dy = r2(target - at);
      at = target;
      const fs = p.sup || p.sub ? ` font-size="${r2(size * 0.66)}"` : "";
      return `<tspan${fs}${dy ? ` dy="${dy}"` : ""}>${esc(p.t)}</tspan>`;
    })
    .join("");
  return `<text x="${r2(x)}" y="${r2(y)}" font-family="${FONT}" font-size="${size}" text-anchor="${anchor}"${bold ? ' font-weight="bold"' : ""} fill="${fill}">${spans}</text>`;
}

/** "₁₁Na⁺" as pieces (no Z with symbol=false: just nothing). */
function namePieces(e: Element, charge: number, withZ = true): Piece[] {
  const out: Piece[] = [];
  if (withZ) out.push({ t: String(e.z), sub: true });
  out.push({ t: e.symbol });
  if (charge) out.push({ t: chargeText(charge), sup: true });
  return out;
}

/** The Bohr picture: nucleus, concentric shells, electrons as dots, counts beside each shell. */
function drawShells(fig: AtomFigure, e: Element, charge: number): { body: string; width: number; height: number } {
  const counts = shellCounts(fig.z, charge);
  const showNucleus = fig.show?.nucleus !== false;
  const showSymbol = fig.show?.symbol !== false;
  const hide = !!fig.show?.hideCounts;
  const rN = showNucleus ? 34 : 25;
  const gap = 23;
  const shells = Math.max(counts.length, 0);
  const rMax = rN + Math.max(shells, 0) * gap;
  const pad = 16;
  const size = 2 * (rMax + pad);
  const [cx, cy] = [size / 2, rMax + pad];
  const out: string[] = [];

  // Shells first, so dots and numbers sit over them.
  for (let i = 0; i < shells; i++) out.push(`<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(rN + (i + 1) * gap)}" fill="none" stroke="${SHELL}" stroke-width="1.3"/>`);

  // The nucleus: symbol (or +Z), and p⁺ / n⁰ under it.
  out.push(`<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${rN}" fill="${NUCLEUS_FILL}" stroke="${NUCLEUS_LINE}" stroke-width="1.5"/>`);
  const head = showSymbol ? e.symbol : `+${e.z}`;
  const A = massNumberOf(fig);
  if (showNucleus) {
    out.push(`<text x="${r2(cx)}" y="${r2(cy - 6)}" font-family="${FONT}" font-size="${head.length > 2 ? 14 : 16}" font-weight="bold" text-anchor="middle" fill="${INK}">${esc(head)}</text>`);
    out.push(rich(cx, cy + 9, [{ t: `${e.z}p` }, { t: "+", sup: true }], { size: 10.5, anchor: "middle" }));
    out.push(rich(cx, cy + 22, [{ t: `${A - e.z}n` }, { t: "0", sup: true }], { size: 10.5, anchor: "middle" }));
  } else {
    out.push(`<text x="${r2(cx)}" y="${r2(cy + 6)}" font-family="${FONT}" font-size="${head.length > 2 ? 14 : 17}" font-weight="bold" text-anchor="middle" fill="${INK}">${esc(head)}</text>`);
  }

  // Electrons: the count's label sits on the right of each shell, so the dots
  // are spread evenly around the rest, a gap always facing the label. Up to
  // four go one by one; more go in pairs.
  const labelAngle = 0;
  counts.forEach((n, i) => {
    const r = rN + (i + 1) * gap;
    if (n > 0) {
      const groups = n <= 4 ? Array(n).fill(1) : Array.from({ length: Math.ceil(n / 2) }, (_, k) => (k < Math.floor(n / 2) ? 2 : 1));
      const step = (2 * Math.PI) / groups.length;
      const pairHalf = 5.2 / r; // half the arc between the two dots of a pair
      groups.forEach((g, k) => {
        const a = labelAngle + step / 2 + k * step;
        const angles = g === 2 ? [a - pairHalf, a + pairHalf] : [a];
        for (const t of angles) out.push(`<circle cx="${r2(cx + r * Math.cos(t))}" cy="${r2(cy + r * Math.sin(t))}" r="4" fill="${ACCENT}"/>`);
      });
    }
    if (!hide) {
      const x = cx + r;
      out.push(`<text x="${r2(x)}" y="${r2(cy + 4.5)}" font-family="${FONT}" font-size="13" font-weight="bold" text-anchor="middle" fill="none" stroke="#ffffff" stroke-width="5" stroke-linejoin="round">${n}</text>`);
      out.push(`<text x="${r2(x)}" y="${r2(cy + 4.5)}" font-family="${FONT}" font-size="13" font-weight="bold" text-anchor="middle" fill="${INK}">${n}</text>`);
    }
  });

  let height = size;
  if (!hide) {
    const caption: Piece[] = [...(showSymbol ? namePieces(e, charge) : []), { t: `${showSymbol ? ": " : ""}${counts.join(", ")}` }];
    out.push(rich(cx, height + 4, caption, { size: 15, anchor: "middle" }));
    height += 16;
  }
  return { body: out.join(""), width: size, height };
}

/** The configuration line(s): "₁₁Na 1s² 2s² 2p⁶ 3s¹", wrapped to a phone-wide figure. */
function drawConfig(fig: AtomFigure, e: Element, charge: number): { body: string; width: number; height: number } {
  const subs = electronConfig(fig.z, charge);
  const size = 20;
  const maxW = 372;
  const pad = 14;
  const terms: Piece[][] = subs.map((s) => [{ t: subshellName(s) }, { t: String(s.e), sup: true }]);
  if (!terms.length) terms.push([{ t: "—" }]);
  const lead = fig.show?.symbol !== false ? namePieces(e, charge) : [];
  const leadW = lead.length ? piecesWidth(lead, size) + 12 : 0;
  const space = size * 0.36;

  // Wrapped into lines of about equal length, none wider than a phone.
  const widths = terms.map((t) => piecesWidth(t, size));
  const total = widths.reduce((a, b) => a + b + space, -space);
  const nLines = Math.max(1, Math.ceil(total / (maxW - leadW)));
  const target = Math.min(maxW - leadW, total / nLines + size);
  const lines: Piece[][][] = [[]];
  let w = 0;
  let widest = 0;
  terms.forEach((t, i) => {
    const tw = widths[i];
    if (lines[lines.length - 1].length && w + space + tw > target) {
      widest = Math.max(widest, w);
      lines.push([]);
      w = 0;
    }
    w += (lines[lines.length - 1].length ? space : 0) + tw;
    lines[lines.length - 1].push(t);
  });
  widest = leadW + Math.max(widest, w);

  const lineH = size * 1.75;
  const out: string[] = [];
  const top = pad + size;
  if (lead.length) out.push(rich(pad, top, lead, { size, bold: true }));
  lines.forEach((line, i) => {
    let x = pad + leadW;
    const y = top + i * lineH;
    for (const t of line) {
      out.push(rich(x, y, t, { size }));
      x += piecesWidth(t, size) + space;
    }
  });
  return { body: out.join(""), width: Math.ceil(widest + 2 * pad), height: Math.ceil(top + (lines.length - 1) * lineH + pad + 4) };
}

/** Noble-gas cores, for the orbital diagram of heavy atoms. */
const CORES: [number, string][] = [
  [86, "Rn"],
  [54, "Xe"],
  [36, "Kr"],
];

/**
 * Orbital boxes, one row per shell (the outermost on top), arrows by Hund's
 * rule, the subshell under its boxes. Past krypton only what is outside the
 * noble-gas core is drawn, the core written as [Kr], [Xe] or [Rn].
 */
function drawOrbitals(fig: AtomFigure, e: Element, charge: number): { body: string; width: number; height: number } {
  let subs = electronConfig(fig.z, charge);
  let core = "";
  const total = subs.reduce((s, x) => s + x.e, 0);
  if (total > 36) {
    const [cz, cs] = CORES.find(([cz]) => total > cz)!;
    const coreSubs = new Set(neutralConfig(cz).map(subshellName));
    subs = subs.filter((s) => !coreSubs.has(subshellName(s)));
    core = `[${cs}]`;
  }
  const box = 30;
  const groupGap = 16;
  const rowH = box + 34;
  const pad = 14;
  const rows = [...new Set(subs.map((s) => s.n))].sort((a, b) => b - a);
  const coreW = core ? 58 : 0;
  const left = pad + coreW;
  const out: string[] = [];
  let width = 0;

  const header = fig.show?.symbol !== false;
  const top = pad + (header ? 42 : 0);
  if (header) out.push(rich(pad, pad + 18, namePieces(e, charge), { size: 19, bold: true }));

  rows.forEach((n, ri) => {
    const y = top + ri * rowH;
    let x = left;
    for (const s of subs.filter((q) => q.n === n).sort((a, b) => a.l - b.l)) {
      const cells = hundBoxes(s.l, s.e);
      out.push(`<rect x="${r2(x)}" y="${r2(y)}" width="${cells.length * box}" height="${box}" fill="#ffffff" stroke="${INK}" stroke-width="1.4"/>`);
      cells.forEach((c, i) => {
        const bx = x + i * box;
        if (i) out.push(`<line x1="${r2(bx)}" y1="${r2(y)}" x2="${r2(bx)}" y2="${r2(y + box)}" stroke="${INK}" stroke-width="1.2"/>`);
        if (c === "up") out.push(arrow(bx + box / 2, y, box, true));
        if (c === "pair") out.push(arrow(bx + box / 2 - 5.5, y, box, true), arrow(bx + box / 2 + 5.5, y, box, false));
      });
      const w = cells.length * box;
      out.push(rich(x + w / 2, y + box + 18, [{ t: subshellName(s) }], { size: 14, anchor: "middle", fill: MUTED }));
      x += w + groupGap;
    }
    width = Math.max(width, x - groupGap + pad);
  });
  if (core) out.push(rich(pad, top + (rows.length - 1) * rowH + box / 2 + 6, [{ t: core }], { size: 16, fill: INK }));
  const height = top + rows.length * rowH - 6 + pad;
  return { body: out.join(""), width: Math.max(width, header ? 120 : 60), height: rows.length ? height : top + pad };
}

/** A spin arrow inside a box: a shaft and a filled head. */
function arrow(x: number, y: number, box: number, up: boolean): string {
  const [y0, y1] = [y + box * 0.18, y + box * 0.82];
  const tip = up ? y0 : y1;
  const tail = up ? y1 : y0;
  const h = up ? 7 : -7;
  return `<line x1="${r2(x)}" y1="${r2(tail)}" x2="${r2(x)}" y2="${r2(tip + h * 0.6)}" stroke="${INK}" stroke-width="1.8"/><path d="M${r2(x)} ${r2(tip)}L${r2(x - 4)} ${r2(tip + h)}L${r2(x + 4)} ${r2(tip + h)}Z" fill="${INK}"/>`;
}

/**
 * The Lewis symbol: the element with its valence electrons as dots on four
 * sides — one per side first (top, right, bottom, left), then in pairs; an
 * ion in brackets with its charge (a cation with no electrons left, plain).
 */
function drawLewis(fig: AtomFigure, e: Element, charge: number): { body: string; width: number; height: number } {
  const v = valenceElectrons(fig.z, charge);
  const size = 44;
  const symW = piecesWidth([{ t: e.symbol }], size);
  const capH = size * 0.73;
  const pad = 16;

  // Dots per side: top, right, bottom, left — one each first, then pairs (helium: one pair).
  const perSide = [0, 0, 0, 0];
  if (fig.z === 2 && v === 2) perSide[1] = 2;
  else for (let i = 0; i < v; i++) perSide[i % 4]++;
  const dx = symW / 2 + 10;
  const dy = capH / 2 + 11;
  const halfW = (perSide[1] || perSide[3] ? dx + 4 : symW / 2) + 2;
  const halfH = (perSide[0] || perSide[2] ? dy + 4 : capH / 2) + 2;
  const bracket = charge !== 0 && v > 0;
  const bx = halfW + 8;
  const bh = Math.max(halfH, capH / 2 + 8) + 6;
  const chargeSize = size * 0.5;
  const chargeW = charge ? piecesWidth([{ t: chargeText(charge) }], chargeSize) + 3 : 0;
  const right = (bracket ? bx + 2 : halfW) + chargeW;
  const left = bracket ? bx + 2 : halfW;
  const top = bracket ? bh : halfH;
  const width = Math.ceil(2 * pad + left + right);
  const height = Math.ceil(2 * pad + 2 * top);
  const cx = pad + left;
  const cy = pad + top;
  const out: string[] = [];
  out.push(`<text x="${r2(cx)}" y="${r2(cy + capH / 2)}" font-family="${FONT}" font-size="${size}" text-anchor="middle" fill="${INK}">${esc(e.symbol)}</text>`);
  const spots: [number, number, boolean][] = [
    [cx, cy - dy, true],
    [cx + dx, cy, false],
    [cx, cy + dy, true],
    [cx - dx, cy, false],
  ];
  perSide.forEach((k, i) => {
    const [x, y, horizontal] = spots[i];
    const offs = k === 2 ? [-5.5, 5.5] : k === 1 ? [0] : [];
    for (const o of offs) out.push(`<circle cx="${r2(horizontal ? x + o : x)}" cy="${r2(horizontal ? y : y + o)}" r="3.6" fill="${ACCENT}"/>`);
  });
  if (bracket) {
    const [t, b] = [cy - bh, cy + bh];
    out.push(`<path d="M${r2(cx - bx + 7)} ${r2(t)}H${r2(cx - bx)}V${r2(b)}H${r2(cx - bx + 7)}M${r2(cx + bx - 7)} ${r2(t)}H${r2(cx + bx)}V${r2(b)}H${r2(cx + bx - 7)}" fill="none" stroke="${INK}" stroke-width="2"/>`);
  }
  if (charge) {
    const x = cx + (bracket ? bx + 3 : symW / 2 + 1);
    const y = bracket ? cy - bh + chargeSize * 0.75 : cy - capH / 2 + chargeSize * 0.45;
    out.push(rich(x, y, [{ t: chargeText(charge) }], { size: chargeSize }));
  }
  return { body: out.join(""), width, height };
}

/** Words for the default alt text. */
const ALT = {
  az: (name: string, rest: string) => `${name} atomunun quruluşu: ${rest}`,
  ru: (name: string, rest: string) => `Строение атома: ${name}, ${rest}`,
  en: (name: string, rest: string) => `Structure of the ${name} atom: ${rest}`,
};

export function renderAtom(fig: AtomFigure): Rendered {
  const e = element(Math.round(fig.z)) ?? element(11)!;
  const charge = atomCharge({ z: e.z, charge: fig.charge });
  const f = { ...fig, z: e.z };
  const view = atomView(f);
  const d = view === "config" ? drawConfig(f, e, charge) : view === "orbitals" ? drawOrbitals(f, e, charge) : view === "lewis" ? drawLewis(f, e, charge) : drawShells(f, e, charge);
  const lang = fig.lang ?? "az";
  const name = `${e.names[lang]}${charge ? ` (${e.symbol}${chargeText(charge)})` : ""}`;
  const alt = fig.alt ?? (fig.show?.hideCounts || fig.show?.symbol === false ? undefined : ALT[lang](name, `${sub(e.z)}${e.symbol} ${configText(electronConfig(e.z, charge))}`));
  return { svg: svgDocument(r2(d.width), r2(d.height), d.body, alt), width: r2(d.width), height: r2(d.height) };
}
