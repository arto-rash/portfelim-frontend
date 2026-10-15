import type { MusicDuration, MusicItem, MusicTime } from "./types";

/**
 * Music facts every part shares — the drawing, the editor, the student's
 * note input and its grading — mirrored in backend/app/Support/MusicMath.php
 * (which also checks the AI's answer keys). Pitches are written as letter +
 * accidental + octave ("G4", "F#5", "Bb3", "Cx4" double sharp, "Dbb4").
 */

export type Lang = "az" | "ru" | "en";
export type Names = "solfege" | "letters";
/** step 0..6 = C D E F G A B; alter −2..2 (flats to sharps); octave as in "C4" = middle C. */
export type Pitch = { step: number; alter: number; octave: number };

const LETTERS = ["C", "D", "E", "F", "G", "A", "B"];
const SEMITONE = [0, 2, 4, 5, 7, 9, 11];

export function parsePitch(text: string): Pitch | null {
  const m = /^\s*([A-Ga-g])(##|#|x|bb|b|♯♯|♯|♭♭|♭|𝄪|𝄫)?(-?\d)\s*$/.exec(text);
  if (!m) return null;
  const acc = m[2] ?? "";
  const alter = { "": 0, "#": 1, "♯": 1, "##": 2, x: 2, "♯♯": 2, "𝄪": 2, b: -1, "♭": -1, bb: -2, "♭♭": -2, "𝄫": -2 }[acc] ?? 0;
  const octave = Number(m[3]);
  if (octave < 0 || octave > 8) return null;
  return { step: LETTERS.indexOf(m[1].toUpperCase()), alter, octave };
}

export function formatPitch(p: Pitch): string {
  return `${LETTERS[p.step]}${{ "-2": "bb", "-1": "b", "0": "", "1": "#", "2": "x" }[String(p.alter)]}${p.octave}`;
}

/** The pitch written the standard way ("f#4" → "F#4"), or null. */
export const normalizePitch = (text: string) => {
  const p = parsePitch(text);
  return p ? formatPitch(p) : null;
};

/** MIDI key number: C4 = 60. */
export const midi = (p: Pitch) => 12 * (p.octave + 1) + SEMITONE[p.step] + p.alter;
/** Steps counted on the stave: C4 = 28, D4 = 29 … (octave × 7 + step). */
export const diatonic = (p: Pitch) => p.octave * 7 + p.step;

/** The piano key a MIDI number is, spelled with sharps ("C#4"). */
export function pitchOfMidi(n: number): Pitch {
  const pc = ((n % 12) + 12) % 12;
  const octave = Math.floor(n / 12) - 1;
  const step = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][pc];
  return { step, alter: pc - SEMITONE[step], octave };
}

// ── Names ──────────────────────────────────────────────────────────────────

const SOLFEGE: Record<Lang, string[]> = {
  az: ["do", "re", "mi", "fa", "sol", "lya", "si"],
  ru: ["до", "ре", "ми", "фа", "соль", "ля", "си"],
  en: ["do", "re", "mi", "fa", "sol", "la", "ti"],
};
const ALTER_WORD: Record<Lang, Record<string, string>> = {
  az: { "-2": "dubl-bemol", "-1": "bemol", "1": "diyez", "2": "dubl-diyez" },
  ru: { "-2": "дубль-бемоль", "-1": "бемоль", "1": "диез", "2": "дубль-диез" },
  en: { "-2": "double flat", "-1": "flat", "1": "sharp", "2": "double sharp" },
};
const ALTER_SIGN: Record<string, string> = { "-2": "𝄫", "-1": "♭", "0": "", "1": "♯", "2": "𝄪" };

/**
 * A note's name. `short` is what fits on a key or under a note ("fa♯", "F♯");
 * the long form is how a sentence says it ("fa diyez", "F sharp").
 */
export function pitchName(p: Pitch, names: Names = "solfege", lang: Lang = "az", short = true): string {
  const base = names === "letters" ? LETTERS[p.step] : SOLFEGE[lang][p.step];
  if (!p.alter) return base;
  return short ? `${base}${ALTER_SIGN[String(p.alter)]}` : `${base} ${ALTER_WORD[lang][String(p.alter)]}`;
}

/** "Sol (G4)": the name, then the written pitch, for an answer shown to people. */
export function pitchLabel(p: Pitch, names: Names = "solfege", lang: Lang = "az"): string {
  const name = pitchName(p, names, lang, false);
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} (${LETTERS[p.step]}${ALTER_SIGN[String(p.alter)]}${p.octave})`;
}

// ── Intervals ──────────────────────────────────────────────────────────────

export type Quality = "P" | "M" | "m" | "A" | "d";
export type Interval = { number: number; quality: Quality; semitones: number };

/** The interval from the lower to the higher of two pitches. */
export function interval(a: Pitch, b: Pitch): Interval | null {
  let [lo, hi] = [a, b];
  if (diatonic(b) < diatonic(a) || (diatonic(b) === diatonic(a) && midi(b) < midi(a))) [lo, hi] = [b, a];
  const steps = diatonic(hi) - diatonic(lo);
  const semitones = midi(hi) - midi(lo);
  const simple = steps % 7;
  const expected = SEMITONE[simple] + 12 * Math.floor(steps / 7);
  const diff = semitones - expected;
  const perfect = [0, 3, 4].includes(simple);
  const quality: Quality | undefined = perfect
    ? ({ "-1": "d", "0": "P", "1": "A" } as Record<string, Quality>)[String(diff)]
    : ({ "-2": "d", "-1": "m", "0": "M", "1": "A" } as Record<string, Quality>)[String(diff)];
  return quality ? { number: steps + 1, quality, semitones } : null;
}

const INTERVAL_NAMES: Record<Lang, string[]> = {
  az: ["prima", "sekunda", "tersiya", "kvarta", "kvinta", "seksta", "septima", "oktava"],
  ru: ["прима", "секунда", "терция", "кварта", "квинта", "секста", "септима", "октава"],
  en: ["unison", "second", "third", "fourth", "fifth", "sixth", "seventh", "octave"],
};
const QUALITY_NAMES: Record<Lang, Record<Quality, string>> = {
  az: { P: "xalis", M: "böyük", m: "kiçik", A: "artırılmış", d: "azaldılmış" },
  ru: { P: "чистая", M: "большая", m: "малая", A: "увеличенная", d: "уменьшенная" },
  en: { P: "perfect", M: "major", m: "minor", A: "augmented", d: "diminished" },
};

/** "böyük tersiya", "xalis kvinta"; null past an octave (school tests stay within one). */
export function intervalName(iv: Interval, lang: Lang = "az"): string | null {
  if (iv.number > 8) return null;
  return `${QUALITY_NAMES[lang][iv.quality]} ${INTERVAL_NAMES[lang][iv.number - 1]}`;
}

// ── Triads ─────────────────────────────────────────────────────────────────

export type TriadQuality = "major" | "minor" | "augmented" | "diminished";

/** The triad three pitches make (any order or octave), with its root; null for anything else. */
export function triad(pitches: Pitch[]): { root: Pitch; quality: TriadQuality; inversion: 0 | 1 | 2 } | null {
  if (pitches.length !== 3) return null;
  const sorted = [...pitches].sort((a, b) => diatonic(a) - diatonic(b));
  for (let r = 0; r < 3; r++) {
    const root = sorted[r];
    const others = sorted.filter((_, i) => i !== r);
    // Within the octave above the root: a third and a fifth by letter.
    const rel = others.map((p) => ({ p, steps: (((diatonic(p) - diatonic(root)) % 7) + 7) % 7, semis: (((midi(p) - midi(root)) % 12) + 12) % 12 }));
    const third = rel.find((x) => x.steps === 2);
    const fifth = rel.find((x) => x.steps === 4);
    if (!third || !fifth) continue;
    const key = `${third.semis},${fifth.semis}`;
    const quality = ({ "4,7": "major", "3,7": "minor", "4,8": "augmented", "3,6": "diminished" } as Record<string, TriadQuality>)[key];
    if (!quality) continue;
    const bass = sorted[0];
    const inversion = bass === root ? 0 : bass === third.p ? 1 : 2;
    return { root, quality, inversion };
  }
  return null;
}

const TRIAD_NAMES: Record<Lang, Record<TriadQuality, string>> = {
  az: { major: "major üçsəsi", minor: "minor üçsəsi", augmented: "artırılmış üçsəs", diminished: "azaldılmış üçsəs" },
  ru: { major: "мажорное трезвучие", minor: "минорное трезвучие", augmented: "увеличенное трезвучие", diminished: "уменьшенное трезвучие" },
  en: { major: "major triad", minor: "minor triad", augmented: "augmented triad", diminished: "diminished triad" },
};
export const triadName = (q: TriadQuality, lang: Lang = "az") => TRIAD_NAMES[lang][q];

// ── Keys ───────────────────────────────────────────────────────────────────

/** The order sharps (and, reversed, flats) are written in a key signature. */
export const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6]; // F C G D A E B
export const FLAT_ORDER = [6, 2, 5, 1, 4, 0, 3]; // B E A D G C F

/** How a key signature of `key` (−7 flats … +7 sharps) alters each step. */
export function keyAlters(key: number): number[] {
  const alters = [0, 0, 0, 0, 0, 0, 0];
  const n = Math.max(-7, Math.min(7, Math.round(key)));
  if (n > 0) SHARP_ORDER.slice(0, n).forEach((s) => (alters[s] = 1));
  if (n < 0) FLAT_ORDER.slice(0, -n).forEach((s) => (alters[s] = -1));
  return alters;
}

/** The major and minor keys a signature means (key = number of sharps, negative for flats). */
export function keyOf(key: number): { major: Pitch; minor: Pitch } {
  const n = Math.max(-7, Math.min(7, Math.round(key)));
  // Up a fifth per sharp from C: 4 steps up and the alteration the key gives that step.
  const step = (((n * 4) % 7) + 7) % 7;
  const alters = keyAlters(n);
  const major = { step, alter: alters[step], octave: 4 };
  const mstep = (step + 5) % 7;
  return { major, minor: { step: mstep, alter: alters[mstep], octave: 4 } };
}

const MODE_NAMES: Record<Lang, { major: string; minor: string }> = {
  az: { major: "major", minor: "minor" },
  ru: { major: "мажор", minor: "минор" },
  en: { major: "major", minor: "minor" },
};
/** "Sol major", "Mi minor". */
export function keyName(tonic: Pitch, mode: "major" | "minor", names: Names = "solfege", lang: Lang = "az"): string {
  const name = pitchName(tonic, names, lang, false);
  return `${name.charAt(0).toUpperCase()}${name.slice(1)} ${MODE_NAMES[lang][mode]}`;
}

// ── Rhythm ─────────────────────────────────────────────────────────────────

const QUARTERS: Record<MusicDuration, number> = { w: 4, h: 2, q: 1, e: 0.5, s: 0.25 };
/** A note's or rest's length in quarter notes (a dot adds half). */
export const quarters = (d: MusicDuration, dot = false) => QUARTERS[d] * (dot ? 1.5 : 1);
/** A bar's length in quarter notes for a time signature. */
export function barQuarters(time: MusicTime | undefined): number | null {
  if (!time) return null;
  if (time === "C") return 4;
  const [n, d] = time.split("/").map(Number);
  return (n * 4) / d;
}
/** The length of each bar the items make (bar lines split them; a trailing bar line adds nothing). */
export function barLengths(items: MusicItem[]): number[] {
  const out: number[] = [];
  let sum = 0;
  let open = false;
  for (const it of items) {
    if (it.t === "bar") {
      out.push(sum);
      sum = 0;
      open = false;
    } else if (it.t === "note" || it.t === "rest") {
      sum += quarters(it.d, it.dot);
      open = true;
    }
  }
  if (open) out.push(sum);
  return out;
}

// ── Answers written as notes ───────────────────────────────────────────────

export type MusicInput = "stave" | "piano" | "guitar";

/** Standard tuning, string 1 (high E) to string 6 (low E). */
export const GUITAR_TUNING = ["E4", "B3", "G3", "D3", "A2", "E2"].map((t) => midi(parsePitch(t)!));

/**
 * An answer as written ("G4", "C4 E4 G4", "C4+E4+G4" for notes sounded
 * together, "6:3 5:2" string:fret) read into its parts; null when it does not
 * read.
 */
export function parseAnswer(mode: MusicInput, text: string): string[][] | null {
  const tokens = text.trim().split(/[\s,]+/).filter(Boolean);
  if (!tokens.length) return null;
  if (mode === "guitar") {
    const out: string[][] = [];
    for (const t of tokens) {
      const m = /^([1-6]):(\d{1,2})$/.exec(t);
      if (!m || Number(m[2]) > 24) return null;
      out.push([`${m[1]}:${Number(m[2])}`]);
    }
    return out;
  }
  const out: string[][] = [];
  for (const t of tokens) {
    const chord = t.split("+").map(normalizePitch);
    if (chord.some((p) => p === null)) return null;
    out.push(chord as string[]);
  }
  return out;
}

/**
 * Whether a student's notes are the key's. On a stave the spelling counts
 * (F♯ is not G♭) and so does the order, except within one chord; on a piano
 * the key pressed counts, in any order; on a guitar the same places, or the
 * same notes sounding.
 */
export function sameAnswer(mode: MusicInput, given: string, key: string): boolean {
  const a = parseAnswer(mode, given);
  const b = parseAnswer(mode, key);
  if (!a || !b) return false;
  if (mode === "stave") {
    return a.length === b.length && a.every((chord, i) => [...chord].sort().join() === [...b[i]].sort().join());
  }
  if (mode === "piano") {
    const keys = (x: string[][]) => [...new Set(x.flat().map((p) => midi(parsePitch(p)!)))].sort((m, n) => m - n).join();
    return keys(a) === keys(b);
  }
  const places = (x: string[][]) => [...new Set(x.flat())].sort().join();
  if (places(a) === places(b)) return true;
  const sounds = (x: string[][]) => x.flat().map((sf) => { const [s, f] = sf.split(":").map(Number); return GUITAR_TUNING[s - 1] + f; }).sort((m, n) => m - n).join();
  return sounds(a) === sounds(b);
}

/** An answer as people read it: "Sol (G4)", "Do, Mi, Sol", "6-cı sim, 3-cü lad". */
export function answerLabel(mode: MusicInput, text: string, names: Names = "solfege", lang: Lang = "az"): string {
  const parsed = parseAnswer(mode, text);
  if (!parsed) return text;
  if (mode === "guitar") {
    const words = { az: ["sim", "lad"], ru: ["струна", "лад"], en: ["string", "fret"] }[lang];
    return parsed.map(([sf]) => { const [s, f] = sf.split(":"); return `${s} ${words[0]} – ${f} ${words[1]}`; }).join("; ");
  }
  // A piano's keys read low to high, however they were tapped.
  if (mode === "piano") parsed.sort((x, y) => midi(parsePitch(x[0])!) - midi(parsePitch(y[0])!));
  const one = (p: string) => pitchLabel(parsePitch(p)!, names, lang);
  if (parsed.length === 1 && parsed[0].length === 1) return one(parsed[0][0]);
  return parsed.map((chord) => chord.map((p) => pitchName(parsePitch(p)!, names, lang)).join("+")).join(", ");
}
