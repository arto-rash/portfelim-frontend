import { ENGRAVING, GLYPHS, type GlyphName } from "./musicGlyphs";
import { diatonic, keyAlters, midi, parsePitch, pitchName, pitchOfMidi, quarters, type Lang, type Names, type Pitch } from "./musicMath";
import { esc, FONT, INK, MUTED, r2, svgDocument } from "./svg";
import type { MusicDuration, MusicFigure, MusicGuitar, MusicItem, MusicPiano, MusicStave, Rendered } from "./types";

/**
 * Music as school books print it (lib/figures/types.ts MusicFigure):
 *
 * - a stave: clef, key and time signature, notes (chords, dots, ledger lines,
 *   accidentals as the key and the bar need them), rests, bar lines, and a
 *   dashed "?" place for the student's note;
 * - a piano keyboard with marked keys;
 * - a guitar chord box (or a neck lying down) with the places pressed.
 *
 * The symbols are Bravura's (lib/figures/musicGlyphs.ts), drawn as paths, so
 * screen, quiz, PDF and Word all show the same engraving. Everything the
 * editor or a student taps carries data-el ("note:3", "key:61", "fret:6:3").
 */

export const MUSIC_LIMITS = { items: 32, octaves: [1, 3], frets: [3, 12], start: [0, 15] } as const;

/** One stave space in pixels. */
export const SP = 11;
const VIOLET = "#4f36dd";

const glyph = (name: GlyphName, x: number, y: number, attrs = "") =>
  `<path d="${GLYPHS[name].d}" transform="translate(${r2(x)} ${r2(y)}) scale(${SP})" fill="${INK}"${attrs ? ` ${attrs}` : ""}/>`;
const text = (x: number, y: number, s: string, size = 12, anchor = "middle", fill = INK, weight = "normal") =>
  `<text x="${r2(x)}" y="${r2(y)}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${fill}">${esc(s)}</text>`;

const namesOf = (fig: MusicFigure): Names => fig.names ?? "solfege";
const langOf = (fig: MusicFigure): Lang => fig.lang ?? "az";

// ── Stave ──────────────────────────────────────────────────────────────────

/** The stave position of a pitch: 0 = bottom line, 1 = the space above, … (treble: E4 = 0). */
export const staffPos = (p: Pitch, clef: MusicStave["clef"]) => diatonic(p) - (clef === "bass" ? 18 : 30);

const SHARP_POS = [8, 5, 9, 6, 3, 7, 4];
const FLAT_POS = [4, 7, 3, 6, 2, 5, 1];

/** Room each item takes, in stave spaces, by how long it lasts. */
const ROOM: Record<MusicDuration, number> = { w: 4.6, h: 3.8, q: 3, e: 2.5, s: 2.3 };

export type StaveLayout = {
  width: number;
  height: number;
  /** y of the top line. */
  top: number;
  /** x where a new note would go (after the last item). */
  endX: number;
  /** Each item's x (its note head's left edge) and the room it takes. */
  items: { x: number; w: number }[];
  /** First x past the clef, key and time: where notes start. */
  startX: number;
};

/** y of a stave position (0 = bottom line) for a stave whose top line is at `top`. */
export const posY = (top: number, pos: number) => top + 4 * SP - (pos * SP) / 2;
/** The stave position nearest a y, for taps (−6 … 14: three ledger lines either side). */
export const yPos = (top: number, y: number) => Math.max(-6, Math.min(14, Math.round(((top + 4 * SP - y) * 2) / SP)));

function staveItems(st: MusicStave): MusicItem[] {
  return (st.items ?? []).slice(0, MUSIC_LIMITS.items);
}

/** Positions of the notes of a chord item on the stave. */
const chordPos = (it: Extract<MusicItem, { t: "note" }>, clef: MusicStave["clef"]) =>
  it.p.map(parsePitch).filter((p): p is Pitch => !!p).map((p) => ({ p, pos: staffPos(p, clef) }));

export function staveLayout(st: MusicStave, extraSlotRoom = 0): StaveLayout {
  const items = staveItems(st);
  const key = Math.max(-7, Math.min(7, Math.round(st.key ?? 0)));
  let x = 8 + 3.6 * SP; // clef
  x += Math.abs(key) * 1.1 * SP + (key ? 0.8 * SP : 0);
  if (st.time) x += 2.4 * SP;
  const startX = x + 0.8 * SP;
  x = startX;
  const placed: StaveLayout["items"] = [];
  for (const it of items) {
    let w: number;
    if (it.t === "bar") w = 1.6 * SP;
    else if (it.t === "slot") w = 4 * SP;
    else w = (ROOM[it.d] + (it.dot ? 0.6 : 0) + (it.t === "note" && it.p.some((p) => (parsePitch(p)?.alter ?? 0) !== 0) ? 1.2 : 0)) * SP;
    placed.push({ x: x + (it.t === "note" && it.p.some((p) => (parsePitch(p)?.alter ?? 0) !== 0) ? 1.2 * SP : 0), w });
    x += w;
  }
  const endX = x;
  // Room above and below for what reaches past the stave: heads on ledger lines, and stems
  // (up from the lower notes, down from the higher ones, 3.5 spaces long).
  let hi = 9;
  let lo = -1;
  for (const it of items) {
    if (it.t !== "note") continue;
    const ps = chordPos(it, st.clef).map((c) => c.pos);
    if (!ps.length) continue;
    const [min, max] = [Math.min(...ps), Math.max(...ps)];
    hi = Math.max(hi, max + 2);
    lo = Math.min(lo, min - 2);
    if (it.d === "w") continue;
    const avg = ps.reduce((a, b) => a + b, 0) / ps.length;
    if (avg >= 4) lo = Math.min(lo, min - 7);
    else hi = Math.max(hi, max + 7);
  }
  hi = Math.min(hi, 22);
  lo = Math.max(lo, -14);
  const top = 10 + ((hi - 8) * SP) / 2 + SP;
  const labels = st.labels === "all" || items.some((it) => it.t === "note" && it.label) ? 2.2 * SP : 0;
  const height = top + 4 * SP + (-lo * SP) / 2 + SP + labels + 6;
  const width = Math.max(260, endX + 1.2 * SP + extraSlotRoom);
  return { width: r2(width), height: r2(height), top: r2(top), endX: r2(endX), items: placed, startX: r2(startX) };
}

const HEAD: Record<MusicDuration, GlyphName> = { w: "noteheadWhole", h: "noteheadHalf", q: "noteheadBlack", e: "noteheadBlack", s: "noteheadBlack" };
const REST: Record<MusicDuration, GlyphName> = { w: "restWhole", h: "restHalf", q: "restQuarter", e: "rest8th", s: "rest16th" };

/** The beams' groups: runs of eighths (or of sixteenths) inside one beat. */
function beamGroups(items: MusicItem[], time: MusicStave["time"]): number[][] {
  const beat = time === "6/8" ? 1.5 : 1;
  const groups: number[][] = [];
  let run: number[] = [];
  let t = 0;
  let kind: MusicDuration | null = null;
  const flush = () => {
    if (run.length > 1) groups.push(run);
    run = [];
    kind = null;
  };
  items.forEach((it, i) => {
    if (it.t === "bar") {
      flush();
      t = 0;
      return;
    }
    if (it.t !== "note" && it.t !== "rest") {
      flush();
      return;
    }
    const len = quarters(it.d, it.dot);
    const beatStart = Math.floor(t / beat + 1e-9);
    if (it.t === "note" && (it.d === "e" || it.d === "s") && !it.dot && (kind === null || kind === it.d)) {
      if (run.length && Math.floor((t - 1e-9) / beat) !== beatStart && t % beat < 1e-9) flush();
      run.push(i);
      kind = it.d;
    } else flush();
    t += len;
    if (t % beat < 1e-9) flush();
  });
  flush();
  return groups;
}

/**
 * The stave drawn. `extra` are notes not in the figure itself — a student's
 * answer, or the key shown in the answer sheet — drawn in the slot (or after
 * the last item) in violet.
 */
export function renderStave(fig: MusicFigure, extra: string[][] = [], room = 0): Rendered {
  const st: MusicStave = fig.stave ?? { clef: "treble", key: 0, items: [] };
  const clef = st.clef === "bass" ? "bass" : "treble";
  const items = staveItems(st);
  const extraRoom = extra.length && !items.some((it) => it.t === "slot") ? extra.length * 3 * SP : 0;
  const L = staveLayout({ ...st, items: [...items, ...extra.map((p) => ({ t: "note" as const, p, d: "q" as const }))] }, 0);
  const { top } = L;
  // `room`: open stave after the last note, where the editor writes the next one.
  const width = Math.max(L.width, L.endX + extraRoom + room);
  const out: string[] = [];
  const y = (pos: number) => posY(top, pos);
  const left = 8;
  const right = width - 8;
  const names = namesOf(fig);
  const lang = langOf(fig);

  // Lines.
  for (let i = 0; i < 5; i++) out.push(`<line x1="${left}" y1="${r2(top + i * SP)}" x2="${r2(right)}" y2="${r2(top + i * SP)}" stroke="${INK}" stroke-width="${r2(ENGRAVING.staffLine * SP)}"/>`);
  // Clef, key, time.
  out.push(clef === "bass" ? glyph("fClef", left + 0.6 * SP, y(6)) : glyph("gClef", left + 0.6 * SP, y(2)));
  const key = Math.max(-7, Math.min(7, Math.round(st.key ?? 0)));
  let x = left + 3.6 * SP;
  const shift = clef === "bass" ? -2 : 0;
  for (let k = 0; k < Math.abs(key); k++) {
    out.push(glyph(key > 0 ? "accidentalSharp" : "accidentalFlat", x, y((key > 0 ? SHARP_POS : FLAT_POS)[k] + shift)));
    x += 1.1 * SP;
  }
  if (key) x += 0.8 * SP;
  if (st.time) {
    const center = (name: GlyphName, cx: number, cy: number) => {
      const g = GLYPHS[name];
      const box = g.box ?? [0, -1, g.advance, 1];
      return glyph(name, cx - ((box[0] + box[2]) / 2) * SP, cy - ((box[1] + box[3]) / 2) * SP);
    };
    const cx = x + 1.1 * SP;
    if (st.time === "C") out.push(center("timeSigCommon", cx, y(4)));
    else {
      const [n, d] = st.time.split("/");
      out.push(center(`timeSig${n}` as GlyphName, cx, y(6)), center(`timeSig${d}` as GlyphName, cx, y(2)));
    }
  }

  // Accidentals follow the key, and an accidental lasts to the end of its bar.
  const keyAlt = keyAlters(key);
  let barAlt = new Map<number, number>();
  const groups = beamGroups(items, st.time);
  const inGroup = new Map<number, number[]>();
  groups.forEach((g) => g.forEach((i) => inGroup.set(i, g)));
  const stemDir = new Map<number, 1 | -1>();
  // A beamed group shares one stem direction, from its notes' average place.
  for (const g of groups) {
    const all = g.flatMap((i) => chordPos(items[i] as Extract<MusicItem, { t: "note" }>, clef).map((c) => c.pos));
    const dir = all.reduce((s, p) => s + p, 0) / all.length >= 4 ? 1 : -1;
    g.forEach((i) => stemDir.set(i, dir as 1 | -1));
  }
  const stemEnds = new Map<number, { x: number; y: number }>();
  const labelY = top + 4 * SP + (Math.max(0, -Math.min(0, ...items.flatMap((it) => (it.t === "note" ? chordPos(it, clef).map((c) => c.pos) : [0])))) * SP) / 2 + 2.6 * SP;

  const drawNote = (it: Extract<MusicItem, { t: "note" }>, nx: number, i: number | null, color = INK) => {
    const heads = chordPos(it, clef).sort((a, b) => a.pos - b.pos);
    if (!heads.length) return;
    const parts: string[] = [];
    const g = (name: GlyphName, gx: number, gy: number) => glyph(name, gx, gy, color !== INK ? `fill="${color}"` : "").replace(`fill="${INK}" fill=`, "fill=");
    const head = HEAD[it.d];
    const hw = GLYPHS[head].advance * SP;
    const avg = heads.reduce((s, h) => s + h.pos, 0) / heads.length;
    const far = heads.reduce((m, h) => (Math.abs(h.pos - 4) > Math.abs(m - 4) ? h.pos : m), heads[0].pos);
    const dir: 1 | -1 = i !== null && stemDir.has(i) ? stemDir.get(i)! : (heads.length > 1 ? far : avg) >= 4 ? 1 : -1; // 1 = stem down
    // Seconds in a chord sit on the other side of the stem.
    const side = heads.map(() => 0);
    for (let k = 1; k < heads.length; k++) if (heads[k].pos - heads[k - 1].pos === 1 && side[k - 1] === 0) side[dir === -1 ? k : k - 1] = dir === -1 ? 1 : -1;
    // Ledger lines.
    const minPos = heads[0].pos;
    const maxPos = heads[heads.length - 1].pos;
    const ext = ENGRAVING.ledgerExtension * SP;
    const ledgerW = (side.some((s) => s !== 0) ? 2 : 1) * hw;
    const lx = nx + (side.some((s) => s < 0) ? -hw : 0) - ext;
    for (let pos = -2; pos >= minPos; pos -= 2) parts.push(`<line x1="${r2(lx)}" y1="${r2(y(pos))}" x2="${r2(lx + ledgerW + 2 * ext)}" y2="${r2(y(pos))}" stroke="${INK}" stroke-width="${r2(ENGRAVING.ledgerLine * SP * 1.3)}"/>`);
    for (let pos = 10; pos <= maxPos; pos += 2) parts.push(`<line x1="${r2(lx)}" y1="${r2(y(pos))}" x2="${r2(lx + ledgerW + 2 * ext)}" y2="${r2(y(pos))}" stroke="${INK}" stroke-width="${r2(ENGRAVING.ledgerLine * SP * 1.3)}"/>`);
    // Heads, accidentals, dots.
    let accX = nx - 0.3 * SP;
    heads.forEach((h, k) => {
      const hx = nx + side[k] * hw;
      parts.push(g(head, hx, y(h.pos)));
      const posKey = diatonic(h.p);
      const current = barAlt.has(posKey) ? barAlt.get(posKey)! : keyAlt[h.p.step];
      if (h.p.alter !== current) {
        const name: GlyphName = h.p.alter === 0 ? "accidentalNatural" : h.p.alter > 0 ? "accidentalSharp" : "accidentalFlat";
        const aw = GLYPHS[name].advance * SP;
        parts.push(g(name, accX - aw + (side.some((s) => s < 0) ? -hw : 0), y(h.pos)));
        if (Math.abs(h.p.alter) === 2) parts.push(g(name, accX - 2 * aw - 0.1 * SP, y(h.pos)));
        accX -= 0.15 * SP;
        if (color === INK) barAlt.set(posKey, h.p.alter);
      }
      if (it.dot) {
        const dy = h.pos % 2 === 0 ? -SP / 2 : 0; // a dot on a line moves up into the space
        parts.push(g("augmentationDot", nx + hw * (side.some((s) => s > 0) ? 2 : 1) + 0.3 * SP, y(h.pos) + dy));
      }
    });
    // Stem and flag.
    if (it.d !== "w") {
      const sx = dir === -1 ? nx + hw - (ENGRAVING.stem * SP) / 2 : nx + (ENGRAVING.stem * SP) / 2;
      const from = dir === -1 ? y(minPos) : y(maxPos);
      const tipPos = dir === -1 ? Math.max(maxPos + 7, 4) : Math.min(minPos - 7, 4);
      let ty = y(tipPos);
      if (i !== null && inGroup.has(i)) ty = dir === -1 ? Math.min(ty, y(maxPos + 6)) : Math.max(ty, y(minPos - 6));
      if (i !== null) stemEnds.set(i, { x: sx, y: ty });
      parts.push(`<line x1="${r2(sx)}" y1="${r2(from + (dir === -1 ? -0.15 : 0.15) * SP)}" x2="${r2(sx)}" y2="${r2(ty)}" stroke="${color}" stroke-width="${r2(ENGRAVING.stem * SP)}"/>`);
      if ((it.d === "e" || it.d === "s") && !(i !== null && inGroup.has(i))) {
        const flag: GlyphName = it.d === "e" ? (dir === -1 ? "flag8thUp" : "flag8thDown") : dir === -1 ? "flag16thUp" : "flag16thDown";
        parts.push(g(flag, sx - (ENGRAVING.stem * SP) / 2, ty));
      }
    }
    // A name under the note: its own label, or every note's name when asked.
    const label = it.label ?? (st.labels === "all" ? pitchName(heads[heads.length - 1].p, names, lang) : null);
    if (label) parts.push(text(nx + hw / 2, labelY, label, 13, "middle", color === INK ? INK : color, "bold"));
    out.push(i !== null ? `<g data-el="note:${i}">${parts.join("")}<rect x="${r2(nx - 0.6 * SP)}" y="${r2(Math.min(y(maxPos), y(4)) - 3.5 * SP)}" width="${r2(hw + 1.2 * SP)}" height="${r2(Math.abs(y(minPos) - y(maxPos)) + 7 * SP)}" fill="transparent"/></g>` : parts.join(""));
  };

  let slotX: number | null = null;
  items.forEach((it, i) => {
    const nx = L.items[i].x;
    if (it.t === "bar") {
      barAlt = new Map();
      const last = i === items.length - 1;
      const bx = nx + 0.6 * SP;
      if (last) {
        out.push(`<line x1="${r2(bx)}" y1="${r2(top)}" x2="${r2(bx)}" y2="${r2(top + 4 * SP)}" stroke="${INK}" stroke-width="${r2(ENGRAVING.thinBarline * SP)}"/>`);
        out.push(`<rect x="${r2(bx + 0.4 * SP)}" y="${r2(top)}" width="${r2(ENGRAVING.thickBarline * SP)}" height="${r2(4 * SP)}" fill="${INK}"/>`);
      } else out.push(`<line data-el="bar:${i}" x1="${r2(bx)}" y1="${r2(top)}" x2="${r2(bx)}" y2="${r2(top + 4 * SP)}" stroke="${INK}" stroke-width="${r2(ENGRAVING.thinBarline * SP * 1.2)}"/>`);
    } else if (it.t === "slot") {
      slotX = nx;
      if (!extra.length) {
        out.push(`<g data-el="slot:${i}"><rect x="${r2(nx + 0.2 * SP)}" y="${r2(top - 1.5 * SP)}" width="${r2(3.4 * SP)}" height="${r2(7 * SP)}" rx="${r2(0.6 * SP)}" fill="#f5f3ff" fill-opacity="0.7" stroke="${VIOLET}" stroke-width="1.4" stroke-dasharray="4 3"/>${text(nx + 1.9 * SP, top + 2 * SP + 6, "?", 18, "middle", VIOLET, "bold")}</g>`);
      }
    } else if (it.t === "rest") {
      const ry = it.d === "w" ? y(6) : y(4);
      out.push(`<g data-el="note:${i}">${glyph(REST[it.d], nx, ry)}${it.dot ? glyph("augmentationDot", nx + GLYPHS[REST[it.d]].advance * SP + 0.3 * SP, y(5)) : ""}<rect x="${r2(nx - 0.4 * SP)}" y="${r2(top - SP)}" width="${r2(2 * SP)}" height="${r2(6 * SP)}" fill="transparent"/></g>`);
    } else drawNote(it, nx, i);
  });

  // Beams: one straight beam from the first stem to the last (a second one for sixteenths).
  for (const g of groups) {
    const ends = g.map((i) => stemEnds.get(i)).filter((e): e is { x: number; y: number } => !!e);
    if (ends.length < 2) continue;
    const dir = stemDir.get(g[0]) ?? -1;
    const first = ends[0];
    const last = ends[ends.length - 1];
    const slope = Math.max(-0.25, Math.min(0.25, (last.y - first.y) / Math.max(1, last.x - first.x)));
    // Every stem reaches the beam: the beam sits beyond the furthest tip.
    const offset = dir === -1 ? Math.min(...ends.map((e) => e.y - (first.y + slope * (e.x - first.x)))) : Math.max(...ends.map((e) => e.y - (first.y + slope * (e.x - first.x))));
    const at = (bx: number) => first.y + offset + slope * (bx - first.x);
    const thick = ENGRAVING.beam * SP;
    const count = (items[g[0]] as Extract<MusicItem, { t: "note" }>).d === "s" ? 2 : 1;
    for (let b = 0; b < count; b++) {
      const dy = (dir === -1 ? 1 : -1) * b * (thick + ENGRAVING.beamSpacing * SP);
      const [y1, y2] = [at(first.x) + dy, at(last.x) + dy];
      const t = dir === -1 ? thick : -thick;
      out.push(`<path d="M${r2(first.x)} ${r2(y1)}L${r2(last.x)} ${r2(y2)}L${r2(last.x)} ${r2(y2 + t)}L${r2(first.x)} ${r2(y1 + t)}Z" fill="${INK}"/>`);
    }
    // Stretch each stem to the beam.
    for (const i of g) {
      const e = stemEnds.get(i);
      if (e) out.push(`<line x1="${r2(e.x)}" y1="${r2(e.y)}" x2="${r2(e.x)}" y2="${r2(at(e.x))}" stroke="${INK}" stroke-width="${r2(ENGRAVING.stem * SP)}"/>`);
    }
  }

  // The answer's notes: in the slot, else after the last item.
  let ex = slotX !== null ? slotX + 0.9 * SP : L.endX + 0.4 * SP;
  for (const chord of extra) {
    drawNote({ t: "note", p: chord, d: "q" }, ex, null, VIOLET);
    ex += 2.6 * SP;
  }

  // Closing line, unless the last item already ends the stave.
  if (items[items.length - 1]?.t !== "bar") out.push(`<line x1="${r2(right)}" y1="${r2(top)}" x2="${r2(right)}" y2="${r2(top + 4 * SP)}" stroke="${INK}" stroke-width="${r2(ENGRAVING.thinBarline * SP)}"/>`);

  return { svg: svgDocument(r2(width), L.height, out.join(""), fig.alt), width: r2(width), height: L.height };
}

// ── Piano ──────────────────────────────────────────────────────────────────

export const PIANO = { white: 30, whiteH: 128, black: 18, blackH: 80 } as const;

/** The keys drawn: from a white key over 1–3 octaves, ending on the next C (or the start's twin). */
export function pianoKeys(pn: MusicPiano): { midi: number; white: boolean; x: number }[] {
  const start = parsePitch(pn.from) ?? parsePitch("C4")!;
  const first = midi({ ...start, alter: 0 });
  const octaves = Math.max(MUSIC_LIMITS.octaves[0], Math.min(MUSIC_LIMITS.octaves[1], Math.round(pn.octaves || 1)));
  const last = first + 12 * octaves;
  const keys: { midi: number; white: boolean; x: number }[] = [];
  let wx = 0;
  for (let m = first; m <= last; m++) {
    const white = [0, 2, 4, 5, 7, 9, 11].includes(((m % 12) + 12) % 12);
    if (white) {
      keys.push({ midi: m, white, x: wx });
      wx += PIANO.white;
    } else keys.push({ midi: m, white, x: wx - PIANO.black / 2 });
  }
  return keys;
}

export function renderPiano(fig: MusicFigure, extra: string[] = []): Rendered {
  const pn: MusicPiano = fig.piano ?? { from: "C4", octaves: 1, marked: [] };
  const keys = pianoKeys(pn);
  const pad = 10;
  const whites = keys.filter((k) => k.white);
  const width = pad * 2 + whites.length * PIANO.white;
  const labelsRow = pn.labels && pn.labels !== "none" ? 0 : 0;
  const height = pad * 2 + PIANO.whiteH + labelsRow;
  const marked = new Set(pn.marked.map((p) => parsePitch(p)).filter((p): p is Pitch => !!p).map(midi));
  const shown = new Set(extra.map((p) => parsePitch(p)).filter((p): p is Pitch => !!p).map(midi));
  const names = namesOf(fig);
  const lang = langOf(fig);
  const out: string[] = [];
  const dot = (cx: number, cy: number, color: string) => `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="7.5" fill="${color}"/>`;
  const label = (k: { midi: number; white: boolean }) => {
    const p = pitchOfMidi(k.midi);
    return pn.labels === "all" || (pn.labels === "marked" && marked.has(k.midi)) ? pitchName(p, names, lang) : null;
  };
  for (const k of whites) {
    const x = pad + k.x;
    const on = marked.has(k.midi) || shown.has(k.midi);
    const lbl = label(k);
    out.push(
      `<g data-el="key:${k.midi}"><rect x="${x}" y="${pad}" width="${PIANO.white}" height="${PIANO.whiteH}" rx="3" fill="${on ? "#efecfd" : "#ffffff"}" stroke="${INK}" stroke-width="1.3"/>` +
        (on ? dot(x + PIANO.white / 2, pad + PIANO.whiteH - 30, shown.has(k.midi) && !marked.has(k.midi) ? VIOLET : INK) : "") +
        (lbl ? text(x + PIANO.white / 2, pad + PIANO.whiteH - 8, lbl, 10.5, "middle", MUTED, "bold") : "") +
        `</g>`,
    );
  }
  for (const k of keys.filter((kk) => !kk.white)) {
    const x = pad + k.x;
    const on = marked.has(k.midi) || shown.has(k.midi);
    const lbl = label(k);
    out.push(
      `<g data-el="key:${k.midi}"><rect x="${r2(x)}" y="${pad}" width="${PIANO.black}" height="${PIANO.blackH}" rx="2.5" fill="${INK}"/>` +
        (on ? `<circle cx="${r2(x + PIANO.black / 2)}" cy="${pad + PIANO.blackH - 16}" r="6.5" fill="${shown.has(k.midi) && !marked.has(k.midi) ? VIOLET : "#ffffff"}"/>` : "") +
        (lbl ? text(x + PIANO.black / 2, pad + PIANO.blackH - (on ? 30 : 6), lbl, 8.5, "middle", "#ffffff", "bold") : "") +
        `</g>`,
    );
  }
  return { svg: svgDocument(width, height, out.join(""), fig.alt), width, height };
}

// ── Guitar ─────────────────────────────────────────────────────────────────

export const GUITAR = { cell: 34, string: 26, top: 40, left: 34 } as const;

/** The places of a chord box (or neck) in pixels: x of string s and y of the middle of fret f, and the reverse for taps. */
export function guitarGeometry(g: MusicGuitar) {
  const frets = Math.max(MUSIC_LIMITS.frets[0], Math.min(MUSIC_LIMITS.frets[1], Math.round(g.frets || 4)));
  const start = Math.max(MUSIC_LIMITS.start[0], Math.min(MUSIC_LIMITS.start[1], Math.round(g.start || 0)));
  if (g.view === "neck") {
    // Lying down: string 1 at the top, the nut at the left.
    const left = GUITAR.left + 14;
    const top = 22;
    const width = left + frets * GUITAR.cell * 1.3 + 16;
    const height = top + 5 * GUITAR.string + 40;
    return {
      frets, start, width, height, top, left, neck: true,
      stringAt: (s: number) => ({ x: 0, y: top + (s - 1) * GUITAR.string }),
      fretMid: (f: number) => left + (f - start - 0.5) * GUITAR.cell * 1.3,
      fretLine: (k: number) => left + k * GUITAR.cell * 1.3,
    };
  }
  // A chord box: string 6 at the left, the nut at the top.
  const left = GUITAR.left + 12;
  const top = GUITAR.top + 8;
  const width = left + 5 * GUITAR.string + 40;
  const height = top + frets * GUITAR.cell + 18;
  return {
    frets, start, width, height, top, left, neck: false,
    stringAt: (s: number) => ({ x: left + (6 - s) * GUITAR.string, y: 0 }),
    fretMid: (f: number) => top + (f - start - 0.5) * GUITAR.cell,
    fretLine: (k: number) => top + k * GUITAR.cell,
  };
}

export function renderGuitar(fig: MusicFigure, extra: string[] = []): Rendered {
  const g: MusicGuitar = fig.guitar ?? { view: "box", start: 0, frets: 4, marks: [] };
  const G = guitarGeometry(g);
  const out: string[] = [];
  const line = (x1: number, y1: number, x2: number, y2: number, w: number, color = INK) =>
    `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}" stroke="${color}" stroke-width="${w}" stroke-linecap="round"/>`;
  const at = (s: number, f: number) => (G.neck ? { x: G.fretMid(f), y: G.stringAt(s).y } : { x: G.stringAt(s).x, y: G.fretMid(f) });
  const placeDot = (s: number, f: number, label: string | undefined, color: string) => {
    const p = at(s, f);
    return `<circle cx="${r2(p.x)}" cy="${r2(p.y)}" r="10" fill="${color}"/>` + (label ? text(p.x, p.y + 4.5, label, 12, "middle", "#ffffff", "bold") : "");
  };
  const open = new Set(g.open ?? []);
  const muted = new Set(g.muted ?? []);

  if (G.neck) {
    const span = G.fretLine(G.frets);
    // Inlay dots where books draw them.
    for (const f of [3, 5, 7, 9, 12, 15]) {
      if (f > G.start && f <= G.start + G.frets) {
        const x = G.fretMid(f);
        if (f === 12) out.push(`<circle cx="${r2(x)}" cy="${r2(G.top + 1.5 * GUITAR.string)}" r="4" fill="#e5e7eb"/><circle cx="${r2(x)}" cy="${r2(G.top + 3.5 * GUITAR.string)}" r="4" fill="#e5e7eb"/>`);
        else out.push(`<circle cx="${r2(x)}" cy="${r2(G.top + 2.5 * GUITAR.string)}" r="4" fill="#e5e7eb"/>`);
      }
    }
    for (let k = 0; k <= G.frets; k++) out.push(line(G.fretLine(k), G.top, G.fretLine(k), G.top + 5 * GUITAR.string, k === 0 && G.start === 0 ? 5 : 1.3));
    for (let s = 1; s <= 6; s++) out.push(line(G.left, G.stringAt(s).y, span, G.stringAt(s).y, 0.8 + (s - 1) * 0.25));
    for (let k = 1; k <= G.frets; k++) out.push(text(G.fretMid(G.start + k), G.top + 5 * GUITAR.string + 22, String(G.start + k), 11, "middle", MUTED));
    for (let s = 1; s <= 6; s++) {
      const y = G.stringAt(s).y;
      const mark = muted.has(s) ? "✕" : open.has(s) ? "○" : "";
      out.push(`<g data-el="open:${s}"><rect x="2" y="${r2(y - GUITAR.string / 2)}" width="${G.left - 6}" height="${GUITAR.string}" fill="transparent"/>${mark ? text(G.left - 16, y + 5, mark, 15, "middle") : ""}</g>`);
      for (let f = G.start + 1; f <= G.start + G.frets; f++) out.push(`<rect data-el="fret:${s}:${f}" x="${r2(G.fretLine(f - G.start - 1))}" y="${r2(y - GUITAR.string / 2)}" width="${r2(GUITAR.cell * 1.3)}" height="${GUITAR.string}" fill="transparent"/>`);
    }
  } else {
    const bottom = G.fretLine(G.frets);
    const sx6 = G.stringAt(6).x;
    const sx1 = G.stringAt(1).x;
    for (let k = 0; k <= G.frets; k++) out.push(line(sx6, G.fretLine(k), sx1, G.fretLine(k), k === 0 && G.start === 0 ? 6 : 1.3));
    for (let s = 1; s <= 6; s++) out.push(line(G.stringAt(s).x, G.top, G.stringAt(s).x, bottom, 1.4));
    if (G.start > 0) out.push(text(sx6 - 14, G.fretMid(G.start + 1) + 5, `${G.start + 1}`, 14, "end", INK, "bold"));
    for (let s = 1; s <= 6; s++) {
      const x = G.stringAt(s).x;
      const mark = muted.has(s) ? "✕" : open.has(s) ? "○" : "";
      out.push(`<g data-el="open:${s}"><rect x="${r2(x - GUITAR.string / 2)}" y="2" width="${GUITAR.string}" height="${G.top - 6}" fill="transparent"/>${mark ? text(x, G.top - 12, mark, 16, "middle") : ""}</g>`);
      for (let f = G.start + 1; f <= G.start + G.frets; f++) out.push(`<rect data-el="fret:${s}:${f}" x="${r2(x - GUITAR.string / 2)}" y="${r2(G.fretLine(f - G.start - 1))}" width="${GUITAR.string}" height="${GUITAR.cell}" fill="transparent"/>`);
    }
  }
  // Barre: one bar across the strings at a fret.
  if (g.barre && g.barre.f > G.start && g.barre.f <= G.start + G.frets) {
    const a = at(Math.max(g.barre.from, g.barre.to), g.barre.f);
    const b = at(Math.min(g.barre.from, g.barre.to), g.barre.f);
    out.push(`<line x1="${r2(a.x)}" y1="${r2(a.y)}" x2="${r2(b.x)}" y2="${r2(b.y)}" stroke="${INK}" stroke-width="18" stroke-linecap="round"/>`);
  }
  for (const m of g.marks ?? []) if (m.f > G.start && m.f <= G.start + G.frets && m.s >= 1 && m.s <= 6) out.push(placeDot(m.s, m.f, m.label, INK));
  for (const sf of extra) {
    const [s, f] = sf.split(":").map(Number);
    if (f > G.start && f <= G.start + G.frets) out.push(placeDot(s, f, undefined, VIOLET));
  }
  return { svg: svgDocument(r2(G.width), r2(G.height), out.join(""), fig.alt), width: r2(G.width), height: r2(G.height) };
}

/**
 * A music figure drawn, with `extra` notes (a student's answer, or the key on
 * the answer sheet) in violet: chords for a stave, pitches for a piano,
 * "string:fret" for a guitar.
 */
export function renderMusic(fig: MusicFigure, extra: string[][] = fig.extra ?? [], opts: { room?: number } = {}): Rendered {
  if (fig.view === "piano") return renderPiano(fig, extra.flat());
  if (fig.view === "guitar") return renderGuitar(fig, extra.flat());
  return renderStave(fig, extra, opts.room ?? 0);
}
