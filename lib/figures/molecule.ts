import { esc, FONT, INK, MUTED, r2, svgDocument, textWidth } from "./svg";
import type { Rendered } from "./types";

/**
 * Molecules as school books draw them (kind "molecule"): a library of common
 * molecules with hand-made coordinates, each drawable as a structural formula
 * (element letters, bonds as one, two or three lines), a ball-and-stick model
 * (CPK colours, shaded spheres, a slight 3D turn) or, for a few small
 * inorganic ones, an electron-dot (Lewis) formula. An atom or a bond can be
 * numbered to ask about it, or an atom hidden behind "?". Every atom and
 * bond is tappable (data-el="atom:i" / "bond:i").
 */

export type MoleculeView = "structural" | "ballstick" | "lewis";
export type MoleculeMark = { atom?: number; bond?: number; n?: number; hidden?: boolean };
export type MoleculeFigure = {
  v: 1;
  kind: "molecule";
  id: string;
  view?: MoleculeView;
  /** Number an atom or a bond to ask about it; `hidden` shows "?" instead of the element letter (or the bond's lines). */
  marks?: MoleculeMark[];
  /** The molecule's name and/or formula under the drawing. */
  show?: { name?: boolean; formula?: boolean };
  lang?: "az" | "ru" | "en";
  alt?: string;
};

/** A bond's order; "d" is a donor–acceptor (dative) bond, drawn as an arrow from `a` to `b`. */
export type BondOrder = 1 | 2 | 3 | "d";
export type MolAtom = { el: string; x: number; y: number };
export type MolBond = { a: number; b: number; order: BondOrder };
export type MoleculeDef = {
  id: string;
  group: "inorganic" | "organic";
  /** As school books write it: "C2H5OH", "C3H5(OH)3". */
  formula: string;
  names: { az: string; ru: string; en: string };
  /** More words a teacher may search by. */
  also?: string[];
  /** Structural formula: positions in bond lengths, y down. */
  atoms: MolAtom[];
  bonds: MolBond[];
  /** Electron-dot positions (same atom order), for the molecules that have one. */
  lewis?: [number, number][];
  /** 3D model anchors (atom → x, y, z); the rest is placed by bond geometry. Default: every non-hydrogen atom where the formula has it. */
  model?: Record<number, [number, number, number]>;
  /** The model anchors are given as seen (after the view turn), not in the model's own frame. */
  seen?: boolean;
  /** Ring atoms: a double bond between two of them is drawn inside the ring. */
  ring?: number[];
  /** Bonds drawn longer than one (a branch below a chain). */
  long?: number[];
  /** Valences that are not the element's usual one (S in H2SO4, N in HNO3). */
  val?: Record<number, number>;
};

// ---------------------------------------------------------------------------
// The library. Atoms: "El x y" separated by "|"; bonds: "0-1" single, "0=1"
// double, "0#1" triple, "2>4" dative (arrow from 2 to 4).

const atomsOf = (s: string): MolAtom[] =>
  s.split("|").map((t) => {
    const [el, x, y] = t.trim().split(/\s+/);
    return { el, x: +x, y: +y };
  });
const bondsOf = (s: string): MolBond[] =>
  s
    .trim()
    .split(/\s+/)
    .map((t) => {
      const m = /^(\d+)([-=#>])(\d+)$/.exec(t);
      if (!m) throw new Error(`bad bond ${t}`);
      return { a: +m[1], b: +m[3], order: m[2] === "-" ? 1 : m[2] === "=" ? 2 : m[2] === "#" ? 3 : "d" };
    });
const ptsOf = (s: string): [number, number][] => atomsOf(s).map((a) => [a.x, a.y]);
/** A zigzag chain in the model: the given atoms 109.5° apart in the drawing plane. */
const zig = (...ids: number[]): Record<number, [number, number, number]> => Object.fromEntries(ids.map((id, i) => [id, [i * 0.8165, i % 2 ? -0.5774 : 0, 0]]));

type Raw = Omit<MoleculeDef, "atoms" | "bonds" | "lewis"> & { atoms: string; bonds: string; lewis?: string | true };
const S = 0.866;

const RAW: Raw[] = [
  // Inorganic
  { id: "h2", group: "inorganic", formula: "H2", names: { az: "Hidrogen", ru: "Водород", en: "Hydrogen" }, atoms: "H 0 0|H 1 0", bonds: "0-1", lewis: true },
  { id: "o2", group: "inorganic", formula: "O2", names: { az: "Oksigen", ru: "Кислород", en: "Oxygen" }, atoms: "O 0 0|O 1 0", bonds: "0=1", lewis: true },
  { id: "n2", group: "inorganic", formula: "N2", names: { az: "Azot", ru: "Азот", en: "Nitrogen" }, atoms: "N 0 0|N 1 0", bonds: "0#1", lewis: true },
  { id: "cl2", group: "inorganic", formula: "Cl2", names: { az: "Xlor", ru: "Хлор", en: "Chlorine" }, atoms: "Cl 0 0|Cl 1 0", bonds: "0-1", lewis: true },
  { id: "hcl", group: "inorganic", formula: "HCl", names: { az: "Hidrogen xlorid", ru: "Хлороводород", en: "Hydrogen chloride" }, also: ["xlorid", "xlorid turşusu"], atoms: "H 0 0|Cl 1 0", bonds: "0-1", lewis: true },
  {
    id: "h2o", group: "inorganic", formula: "H2O", names: { az: "Su", ru: "Вода", en: "Water" },
    atoms: "O 0 0|H -0.79 0.61|H 0.79 0.61", bonds: "0-1 0-2", lewis: "O 0 0|H -1 0|H 1 0",
  },
  { id: "h2o2", group: "inorganic", formula: "H2O2", names: { az: "Hidrogen peroksid", ru: "Пероксид водорода", en: "Hydrogen peroxide" }, atoms: "H 0 0|O 1 0|O 2 0|H 3 0", bonds: "0-1 1-2 2-3" },
  {
    id: "co2", group: "inorganic", formula: "CO2", names: { az: "Karbon qazı", ru: "Углекислый газ", en: "Carbon dioxide" }, also: ["karbon(IV) oksid", "karbon dioksid", "оксид углерода"],
    atoms: "O -1 0|C 0 0|O 1 0", bonds: "1=0 1=2", lewis: true,
  },
  {
    id: "so2", group: "inorganic", formula: "SO2", names: { az: "Kükürd qazı", ru: "Сернистый газ", en: "Sulfur dioxide" }, also: ["kükürd(IV) oksid", "оксид серы"],
    atoms: `S 0 0|O -${S} 0.5|O ${S} 0.5`, bonds: "0=1 0=2", val: { 0: 4 },
  },
  { id: "nh3", group: "inorganic", formula: "NH3", names: { az: "Ammonyak", ru: "Аммиак", en: "Ammonia" }, atoms: "N 0 0|H -1 0|H 1 0|H 0 1", bonds: "0-1 0-2 0-3", lewis: true },
  {
    id: "h2so4", group: "inorganic", formula: "H2SO4", names: { az: "Sulfat turşusu", ru: "Серная кислота", en: "Sulfuric acid" },
    atoms: "S 0 0|O -1 0|O 1 0|O 0 -1|O 0 1|H -2 0|H 2 0", bonds: "0-1 0-2 0=3 0=4 1-5 2-6", model: { 0: [0, 0, 0] }, val: { 0: 6 },
  },
  {
    id: "hno3", group: "inorganic", formula: "HNO3", names: { az: "Nitrat turşusu", ru: "Азотная кислота", en: "Nitric acid" },
    atoms: `H -2 0|O -1 0|N 0 0|O 0.5 -${S}|O 0.5 ${S}`, bonds: "0-1 1-2 2=3 2>4", val: { 2: 4, 4: 1 },
  },
  {
    id: "h3po4", group: "inorganic", formula: "H3PO4", names: { az: "Ortofosfat turşusu", ru: "Ортофосфорная кислота", en: "Phosphoric acid" }, also: ["fosfat turşusu"],
    atoms: "P 0 0|O 1 0|O -1 0|O 0 -1|O 0 1|H -2 0|H 0 -2|H 0 2", bonds: "0=1 0-2 0-3 0-4 2-5 3-6 4-7", model: { 0: [0, 0, 0] }, val: { 0: 5 },
  },

  // Organic: hydrocarbons
  { id: "ch4", group: "organic", formula: "CH4", names: { az: "Metan", ru: "Метан", en: "Methane" }, atoms: "C 0 0|H 0 -1|H -1 0|H 1 0|H 0 1", bonds: "0-1 0-2 0-3 0-4", lewis: true },
  { id: "c2h6", group: "organic", formula: "C2H6", names: { az: "Etan", ru: "Этан", en: "Ethane" }, atoms: "C 0 0|C 1 0|H -1 0|H 0 -1|H 0 1|H 2 0|H 1 -1|H 1 1", bonds: "0-1 0-2 0-3 0-4 1-5 1-6 1-7" },
  {
    id: "c3h8", group: "organic", formula: "C3H8", names: { az: "Propan", ru: "Пропан", en: "Propane" },
    atoms: "C 0 0|C 1 0|C 2 0|H -1 0|H 0 -1|H 0 1|H 1 -1|H 1 1|H 3 0|H 2 -1|H 2 1", bonds: "0-1 1-2 0-3 0-4 0-5 1-6 1-7 2-8 2-9 2-10", model: zig(0, 1, 2),
  },
  {
    id: "c4h10", group: "organic", formula: "C4H10", names: { az: "Butan", ru: "Бутан", en: "Butane" },
    atoms: "C 0 0|C 1 0|C 2 0|C 3 0|H -1 0|H 0 -1|H 0 1|H 1 -1|H 1 1|H 2 -1|H 2 1|H 4 0|H 3 -1|H 3 1",
    bonds: "0-1 1-2 2-3 0-4 0-5 0-6 1-7 1-8 2-9 2-10 3-11 3-12 3-13", model: zig(0, 1, 2, 3),
  },
  {
    id: "isobutane", group: "organic", formula: "C4H10", names: { az: "İzobutan", ru: "Изобутан", en: "Isobutane" }, also: ["2-metilpropan", "2-метилпропан"],
    atoms: "C -1 0|C 0 0|C 1 0|C 0 2|H 0 -1|H -2 0|H -1 -1|H -1 1|H 2 0|H 1 -1|H 1 1|H -1 2|H 1 2|H 0 3",
    bonds: "0-1 1-2 1-3 1-4 0-5 0-6 0-7 2-8 2-9 2-10 3-11 3-12 3-13", model: { 1: [0, 0, 0], 0: [-0.816, -0.286, -0.501], 2: [0.816, -0.286, -0.501], 3: [0, 0.995, 0.097] }, seen: true, long: [2],
  },
  {
    id: "c2h4", group: "organic", formula: "C2H4", names: { az: "Eten (etilen)", ru: "Этилен (этен)", en: "Ethene (ethylene)" }, also: ["etilen"],
    atoms: `C 0 0|C 1 0|H -0.5 -${S}|H -0.5 ${S}|H 1.5 -${S}|H 1.5 ${S}`, bonds: "0=1 0-2 0-3 1-4 1-5",
  },
  { id: "c2h2", group: "organic", formula: "C2H2", names: { az: "Etin (asetilen)", ru: "Ацетилен (этин)", en: "Ethyne (acetylene)" }, also: ["asetilen"], atoms: "H -1 0|C 0 0|C 1 0|H 2 0", bonds: "0-1 1#2 2-3" },
  {
    id: "benzene", group: "organic", formula: "C6H6", names: { az: "Benzol", ru: "Бензол", en: "Benzene" },
    atoms: `C 0 -1|C ${S} -0.5|C ${S} 0.5|C 0 1|C -${S} 0.5|C -${S} -0.5|H 0 -2|H ${2 * S} -1|H ${2 * S} 1|H 0 2|H -${2 * S} 1|H -${2 * S} -1`,
    bonds: "0=1 1-2 2=3 3-4 4=5 5-0 0-6 1-7 2-8 3-9 4-10 5-11", ring: [0, 1, 2, 3, 4, 5],
  },
  { id: "ch3cl", group: "organic", formula: "CH3Cl", names: { az: "Xlormetan", ru: "Хлорметан", en: "Chloromethane" }, atoms: "C 0 0|H 0 -1|H -1 0|Cl 1 0|H 0 1", bonds: "0-1 0-2 0-3 0-4", model: { 0: [0, 0, 0] } },
  {
    id: "ccl4", group: "organic", formula: "CCl4", names: { az: "Tetraxlormetan", ru: "Тетрахлорметан", en: "Carbon tetrachloride" }, also: ["karbon tetraxlorid"],
    atoms: "C 0 0|Cl 0 -1|Cl -1 0|Cl 1 0|Cl 0 1", bonds: "0-1 0-2 0-3 0-4", model: { 0: [0, 0, 0] },
  },

  // Organic: with oxygen and nitrogen
  { id: "ch3oh", group: "organic", formula: "CH3OH", names: { az: "Metanol", ru: "Метанол", en: "Methanol" }, also: ["metil spirti"], atoms: "C 0 0|O 1 0|H 2 0|H -1 0|H 0 -1|H 0 1", bonds: "0-1 1-2 0-3 0-4 0-5" },
  {
    id: "c2h5oh", group: "organic", formula: "C2H5OH", names: { az: "Etanol", ru: "Этанол", en: "Ethanol" }, also: ["etil spirti", "спирт"],
    atoms: "C 0 0|C 1 0|O 2 0|H 3 0|H -1 0|H 0 -1|H 0 1|H 1 -1|H 1 1", bonds: "0-1 1-2 2-3 0-4 0-5 0-6 1-7 1-8", model: zig(0, 1, 2),
  },
  {
    id: "glycerol", group: "organic", formula: "C3H5(OH)3", names: { az: "Qliserin", ru: "Глицерин", en: "Glycerol" }, also: ["propantriol"],
    atoms: "C 0 0|C 0 1|C 0 2|O 1 0|O 1 1|O 1 2|H 2 0|H 2 1|H 2 2|H -1 0|H -1 1|H -1 2|H 0 -1|H 0 3",
    bonds: "0-1 1-2 0-3 1-4 2-5 3-6 4-7 5-8 0-9 1-10 2-11 0-12 2-13", model: zig(0, 1, 2),
  },
  { id: "hcho", group: "organic", formula: "HCHO", names: { az: "Metanal (formaldehid)", ru: "Формальдегид (метаналь)", en: "Methanal (formaldehyde)" }, also: ["formaldehid"], atoms: `C 0 0|O 1 0|H -0.5 -${S}|H -0.5 ${S}`, bonds: "0=1 0-2 0-3" },
  {
    id: "ch3cho", group: "organic", formula: "CH3CHO", names: { az: "Etanal (sirkə aldehidi)", ru: "Уксусный альдегид (этаналь)", en: "Ethanal (acetaldehyde)" }, also: ["asetaldehid"],
    atoms: `C 0 0|C 1 0|O 1.5 -${S}|H 1.5 ${S}|H -1 0|H 0 -1|H 0 1`, bonds: "0-1 1=2 1-3 0-4 0-5 0-6",
  },
  {
    id: "ch3cooh", group: "organic", formula: "CH3COOH", names: { az: "Sirkə turşusu", ru: "Уксусная кислота", en: "Acetic acid" }, also: ["etan turşusu"],
    atoms: `C 0 0|C 1 0|O 1.5 -${S}|O 1.5 ${S}|H 2.5 ${S}|H -1 0|H 0 -1|H 0 1`, bonds: "0-1 1=2 1-3 3-4 0-5 0-6 0-7",
  },
  {
    id: "glycine", group: "organic", formula: "NH2CH2COOH", names: { az: "Aminsirkə turşusu", ru: "Аминоуксусная кислота", en: "Aminoacetic acid (glycine)" }, also: ["qlisin", "глицин"],
    atoms: `N 0 0|H -0.5 -${S}|H -0.5 ${S}|C 1 0|H 1 -1|H 1 1|C 2 0|O 2.5 -${S}|O 2.5 ${S}|H 3.5 ${S}`,
    bonds: "0-1 0-2 0-3 3-4 3-5 3-6 6=7 6-8 8-9", model: zig(0, 3, 6),
  },
  {
    id: "glucose", group: "organic", formula: "C6H12O6", names: { az: "Qlükoza", ru: "Глюкоза", en: "Glucose" },
    atoms:
      `C 0 0|C 0 1|C 0 2|C 0 3|C 0 4|C 0 5|O ${S} -0.5|H -${S} -0.5|` +
      "O 1 1|H 2 1|H -1 1|O -1 2|H -2 2|H 1 2|O 1 3|H 2 3|H -1 3|O 1 4|H 2 4|H -1 4|O 1 5|H 2 5|H -1 5|H 0 6",
    bonds: "0-1 1-2 2-3 3-4 4-5 0=6 0-7 1-8 8-9 1-10 2-11 11-12 2-13 3-14 14-15 3-16 4-17 17-18 4-19 5-20 20-21 5-22 5-23",
    model: zig(0, 1, 2, 3, 4, 5),
  },
];

export const MOLECULES: MoleculeDef[] = RAW.map((r) => ({
  ...r,
  atoms: atomsOf(r.atoms),
  bonds: bondsOf(r.bonds),
  lewis: r.lewis === true ? ptsOf(r.atoms) : r.lewis ? ptsOf(r.lewis) : undefined,
}));

const BY_ID = new Map(MOLECULES.map((m) => [m.id, m]));
export const moleculeDef = (id: string): MoleculeDef | undefined => BY_ID.get(id);
/** The views a molecule can be drawn in. */
export const moleculeViews = (def: MoleculeDef): MoleculeView[] => (def.lewis ? ["structural", "ballstick", "lewis"] : ["structural", "ballstick"]);

/** Valence electrons of the elements in the library. */
const VE: Record<string, number> = { H: 1, C: 4, N: 5, O: 6, S: 6, P: 5, Cl: 7 };
const ord = (o: BondOrder) => (o === "d" ? 1 : o);

/** Lone pairs on an atom: its valence electrons not used in bonds (a dative donor gives two). */
export function lonePairs(def: MoleculeDef, i: number): number {
  let used = 0;
  for (const b of def.bonds) {
    if (b.a !== i && b.b !== i) continue;
    used += b.order === "d" ? (b.a === i ? 2 : 0) : b.order;
  }
  return Math.max(0, Math.floor(((VE[def.atoms[i].el] ?? 4) - used) / 2));
}

// ---------------------------------------------------------------------------
// The 3D model: anchors where the data puts them, every other atom placed
// from its neighbour by VSEPR geometry (linear, trigonal, tetrahedral), the
// free turn chosen to keep atoms apart; then turned a little toward the eye.

type V3 = [number, number, number];
const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]);
  return l < 1e-9 ? [1, 0, 0] : mul(a, 1 / l);
};
/** `v` turned by `t` radians about the unit axis `k` (Rodrigues). */
const rot = (v: V3, k: V3, t: number): V3 => add(add(mul(v, Math.cos(t)), mul(cross(k, v), Math.sin(t))), mul(k, dot(k, v) * (1 - Math.cos(t))));

const TILT_Y = (-24 * Math.PI) / 180;
const TILT_X = (16 * Math.PI) / 180;
/** The view turn: a little from the side and from above, so atoms behind one another come apart. */
const view = (p: V3): V3 => {
  const [x0, y0, z0] = p;
  const x1 = x0 * Math.cos(TILT_Y) + z0 * Math.sin(TILT_Y);
  const z1 = -x0 * Math.sin(TILT_Y) + z0 * Math.cos(TILT_Y);
  return [x1, y0 * Math.cos(TILT_X) - z1 * Math.sin(TILT_X), y0 * Math.sin(TILT_X) + z1 * Math.cos(TILT_X)];
};

const TET = 1 / 3;
const TR = Math.sqrt(8) / 3;
/** The view turned back: a direction as seen, in the model's own frame. */
const unview = (p: V3): V3 => {
  const [x1, y1, z1] = p;
  const y0 = y1 * Math.cos(TILT_X) + z1 * Math.sin(TILT_X);
  const zr = -y1 * Math.sin(TILT_X) + z1 * Math.cos(TILT_X);
  return [x1 * Math.cos(TILT_Y) - zr * Math.sin(TILT_Y), y0, x1 * Math.sin(TILT_Y) + zr * Math.cos(TILT_Y)];
};
/**
 * A tetrahedron as books photograph a model: one corner up, three below
 * turned so that none hides behind the centre (left, right behind, front
 * right), seen a little from above.
 */
const LOOK_DOWN = (25 * Math.PI) / 180;
const TETRA: V3[] = ([[0, -1, 0], ...[195, 315, 75].map((d) => [TR * Math.cos((d * Math.PI) / 180), TET, TR * Math.sin((d * Math.PI) / 180)])] as V3[]).map(([x, y, z]) =>
  unview([x, y * Math.cos(LOOK_DOWN) + z * Math.sin(LOOK_DOWN), -y * Math.sin(LOOK_DOWN) + z * Math.cos(LOOK_DOWN)]),
);
/** Two bonds in the drawing plane opening downward, the two lone pairs above it (water). */
const BENT4: V3[] = [
  [0, -0.577, 0.816],
  [0, -0.577, -0.816],
  [-0.816, 0.577, 0],
  [0.816, 0.577, 0],
];
const TRIG: V3[] = [
  [0, -1, 0],
  [-S, 0.5, 0],
  [S, 0.5, 0],
];

const bondLen = (def: MoleculeDef, a: number, b: number, o: BondOrder) => (def.atoms[a].el === "H" || def.atoms[b].el === "H" ? 0.8 : o === 3 ? 0.86 : o === 2 ? 0.92 : 1);

function permutations<T>(xs: T[], k: number): T[][] {
  if (k === 0) return [[]];
  const out: T[][] = [];
  xs.forEach((x, i) => {
    for (const rest of permutations([...xs.slice(0, i), ...xs.slice(i + 1)], k - 1)) out.push([x, ...rest]);
  });
  return out;
}

const modelCache = new Map<string, V3[]>();

/** Where every atom of the model is, already turned to the view (x right, y down, z toward the eye), in bond lengths. */
export function moleculeModel(def: MoleculeDef): V3[] {
  const hit = modelCache.get(def.id);
  if (hit) return hit;
  const n = def.atoms.length;
  const pos: (V3 | null)[] = Array(n).fill(null);
  const nbr: { j: number; o: BondOrder }[][] = Array.from({ length: n }, () => []);
  for (const b of def.bonds) {
    nbr[b.a].push({ j: b.b, o: b.order });
    nbr[b.b].push({ j: b.a, o: b.order });
  }
  const anchors: Record<number, V3> = def.model ?? Object.fromEntries(def.atoms.flatMap((a, i): [number, V3][] => (a.el === "H" ? [] : [[i, [a.x, a.y, 0]]])));
  for (const [i, p] of Object.entries(anchors)) pos[+i] = def.seen ? unview(p) : p;
  if (!pos.some((p) => p !== null)) pos[0] = [def.atoms[0].x, def.atoms[0].y, 0];

  const hint = (a: number, b: number): [number, number] => {
    const [dx, dy] = [def.atoms[b].x - def.atoms[a].x, def.atoms[b].y - def.atoms[a].y];
    const l = Math.hypot(dx, dy) || 1;
    return [dx / l, dy / l];
  };

  const queue = pos.flatMap((p, i) => (p ? [i] : []));
  for (let qi = 0; qi < queue.length; qi++) {
    const a = queue[qi];
    const A = pos[a]!;
    const placed = nbr[a].filter((x) => pos[x.j]);
    const todo = nbr[a].filter((x) => !pos[x.j]);
    if (!todo.length) continue;
    const lp = lonePairs(def, a);
    const steric = nbr[a].length + lp;
    const us = placed.map((x) => norm(sub(pos[x.j]!, A)));
    const k = us.length;

    // Candidate direction sets for the free places; with k = 0 the set is fixed and lone pairs take its first places.
    let sets: V3[][];
    let fixedLp = 0;
    if (k === 0 && todo.length === 1 && steric !== 2) {
      const [hx, hy] = hint(a, todo[0].j);
      sets = [[[hx, hy, 0]]];
    } else if (k === 0) {
      if (steric <= 2) sets = [[[-1, 0, 0], [1, 0, 0]]];
      else if (steric === 3) sets = [TRIG];
      else sets = [lp === 2 ? BENT4 : TETRA];
      fixedLp = lp;
    } else if (steric <= 2) {
      sets = [[mul(us[0], -1)]];
    } else if (steric === 3) {
      if (k === 1) {
        const axis: V3 = Math.abs(us[0][2]) > 0.9 ? [1, 0, 0] : [0, 0, 1];
        sets = [[norm(rot(us[0], axis, (2 * Math.PI) / 3)), norm(rot(us[0], axis, (-2 * Math.PI) / 3))]];
      } else sets = [[norm(mul(add(us[0], us[1]), -1))]];
    } else if (k === 1) {
      const u = us[0];
      const p0 = norm(Math.abs(u[2]) < 0.9 ? cross(u, [0, 0, 1]) : cross(u, [1, 0, 0]));
      const q0 = cross(u, p0);
      const c = Math.cos((109.47 * Math.PI) / 180);
      const s = Math.sin((109.47 * Math.PI) / 180);
      sets = [];
      for (let f = 0; f < 360; f += 7.5) {
        const set: V3[] = [];
        for (let m = 0; m < 3; m++) {
          const t = ((f + m * 120) * Math.PI) / 180;
          set.push(norm(add(mul(u, c), mul(add(mul(p0, Math.cos(t)), mul(q0, Math.sin(t))), s))));
        }
        sets.push(set);
      }
    } else if (k === 2) {
      const h = mul(add(us[0], us[1]), -0.5);
      const nn = norm(cross(us[0], us[1]));
      const off = Math.sqrt(Math.max(0, 1 - dot(h, h)));
      sets = [[norm(add(h, mul(nn, off))), norm(sub(h, mul(nn, off)))]];
    } else sets = [[norm(mul(us.reduce(add), -1))]];

    let best: { score: number; dirs: V3[] } | null = null;
    for (const set of sets) {
      const free = set.slice(fixedLp);
      for (const perm of permutations(free, Math.min(todo.length, free.length))) {
        const news = perm.map((d, m) => add(A, mul(d, bondLen(def, a, todo[m].j, todo[m].o))));
        let score = 0;
        news.forEach((q, m) => {
          const vq = view(q);
          const others = [...pos.filter((p): p is V3 => !!p), ...news.filter((_, x) => x !== m)];
          for (const o of others) {
            const vo = view(o);
            // Apart in space, and apart on screen: never hidden behind another ball (its own centre included).
            if (o !== A) {
              const d3 = sub(q, o);
              score += 1 / Math.max(0.05, dot(d3, d3));
            }
            score += 0.8 / Math.max(0.02, (vq[0] - vo[0]) ** 2 + (vq[1] - vo[1]) ** 2);
          }
          const [hx, hy] = hint(a, todo[m].j);
          const dv = view(perm[m]);
          score -= 0.35 * (hx * dv[0] + hy * dv[1]);
        });
        if (!best || score < best.score - 1e-9) best = { score, dirs: perm };
      }
    }
    todo.forEach((x, m) => {
      if (!best || !best.dirs[m]) return;
      pos[x.j] = add(A, mul(best.dirs[m], bondLen(def, a, x.j, x.o)));
      queue.push(x.j);
    });
  }

  const raw = pos.map((p, i) => p ?? ([def.atoms[i].x, def.atoms[i].y, 0] as V3));
  const flat = raw.every((p) => Math.abs(p[2]) < 1e-6);
  const out = flat ? raw : raw.map(view);
  modelCache.set(def.id, out);
  return out;
}

// ---------------------------------------------------------------------------
// Layout: every atom and bond in pixels, for the drawing and for taps.

export type LaidAtom = { i: number; el: string; x: number; y: number; z: number; r: number };
export type LaidBond = { i: number; a: number; b: number; order: BondOrder; x1: number; y1: number; x2: number; y2: number };
export type MoleculeLayout = { view: MoleculeView; def: MoleculeDef; width: number; height: number; atoms: LaidAtom[]; bonds: LaidBond[] };

/** Ball radii (px) by element, about as models show them. */
const BALL_R: Record<string, number> = { H: 9.5, C: 14, N: 13.5, O: 13.5, S: 17, P: 16.5, Cl: 17 };
const UNIT = { structural: 44, ballstick: 54, lewis: 46 } as const;
const MIN_W = 240;

export function moleculeOf(fig: MoleculeFigure): MoleculeDef {
  return moleculeDef(fig.id) ?? moleculeDef("h2o")!;
}

export function viewOf(fig: MoleculeFigure): MoleculeView {
  const def = moleculeOf(fig);
  const v = fig.view ?? "structural";
  return v === "lewis" && !def.lewis ? "structural" : v;
}

export function moleculeLayout(fig: MoleculeFigure): MoleculeLayout {
  const def = moleculeOf(fig);
  const v = viewOf(fig);
  const u = UNIT[v];
  const pts: V3[] = v === "ballstick" ? moleculeModel(def) : v === "lewis" ? def.lewis!.map(([x, y]) => [x, y, 0] as V3) : def.atoms.map((a) => [a.x, a.y, 0] as V3);
  const radius = (i: number, z: number) => (v === "ballstick" ? (BALL_R[def.atoms[i].el] ?? 14) * (1 + 0.07 * z) : 14);
  const pad = v === "ballstick" ? 20 : v === "lewis" ? 34 : 24;
  const xs = pts.map((p, i) => [p[0] * u - radius(i, p[2]), p[0] * u + radius(i, p[2])]).flat();
  const ys = pts.map((p, i) => [p[1] * u - radius(i, p[2]), p[1] * u + radius(i, p[2])]).flat();
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const height = Math.max(v === "ballstick" ? 110 : 90, y1 - y0 + 2 * pad);
  // A tall molecule (glucose) gets room at its sides, so a phone shows it smaller rather than very long.
  const width = Math.max(MIN_W, x1 - x0 + 2 * pad, height * 0.8);
  const ox = (width - (x1 - x0)) / 2 - x0;
  const oy = (height - (y1 - y0)) / 2 - y0;
  const atoms = pts.map((p, i) => ({ i, el: def.atoms[i].el, x: r2(p[0] * u + ox), y: r2(p[1] * u + oy), z: p[2], r: r2(radius(i, p[2])) }));
  const bonds = def.bonds.map((b, i) => ({ i, a: b.a, b: b.b, order: b.order, x1: atoms[b.a].x, y1: atoms[b.a].y, x2: atoms[b.b].x, y2: atoms[b.b].y }));
  return { view: v, def, width: r2(width), height: r2(height), atoms, bonds };
}

/** What a tap at (x, y) of the drawing hits: an atom (front first), else a bond near it. */
export function moleculeAt(fig: MoleculeFigure, x: number, y: number): { atom: number } | { bond: number } | null {
  const L = moleculeLayout(fig);
  const atoms = [...L.atoms].sort((p, q) => q.z - p.z);
  const a = atoms.find((p) => Math.hypot(p.x - x, p.y - y) <= Math.max(p.r, 13) + 2);
  if (a) return { atom: a.i };
  let best: { i: number; d: number } | null = null;
  for (const b of L.bonds) {
    const [dx, dy] = [b.x2 - b.x1, b.y2 - b.y1];
    const t = Math.max(0, Math.min(1, ((x - b.x1) * dx + (y - b.y1) * dy) / (dx * dx + dy * dy || 1)));
    const d = Math.hypot(b.x1 + t * dx - x, b.y1 + t * dy - y);
    if (d <= 10 && (!best || d < best.d)) best = { i: b.i, d };
  }
  return best ? { bond: best.i } : null;
}

// ---------------------------------------------------------------------------
// Drawing.

/** CPK colours: the ball's lit side, body, shadow side and rim. */
const CPK: Record<string, [string, string, string, string]> = {
  H: ["#ffffff", "#eef0f3", "#b4bac2", "#8a929c"],
  C: ["#9aa1a9", "#4a5058", "#1f2328", "#1a1d21"],
  N: ["#b3c3ff", "#3d5fd9", "#1d2f80", "#1a2a70"],
  O: ["#ffb3b3", "#e23838", "#9b1c1c", "#7f1717"],
  S: ["#fff4b8", "#f5c518", "#b8860b", "#8f6a08"],
  P: ["#ffd9b0", "#f27a12", "#a84a05", "#8a3d04"],
  Cl: ["#c3f5c9", "#3cb44b", "#1d6b28", "#185a21"],
  "?": ["#ffffff", "#e5e7eb", "#a7adb5", "#7b838d"],
};

/** A formula with real subscripts: "C2H5OH" → C₂H₅OH as tspans. */
export function formulaTspans(formula: string, size: number): string {
  const shift = r2(size * 0.26);
  let out = "";
  let low = false;
  for (const m of formula.matchAll(/(\d+)|([^\d]+)/g)) {
    if (m[1]) {
      out += `<tspan font-size="${r2(size * 0.72)}" dy="${low ? 0 : shift}">${m[1]}</tspan>`;
      low = true;
    } else {
      out += `<tspan${low ? ` dy="-${shift}"` : ""}>${esc(m[2])}</tspan>`;
      low = false;
    }
  }
  return out;
}

/** A short stable hash, so two molecules on one page never share gradient ids. */
function hash(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

const LETTER = 19;
const unitDir = (dx: number, dy: number): [number, number] => {
  const l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l];
};

/** DejaVu Sans advance widths (em) of the letters drawn; others by the usual estimate. */
const GLYPH: Record<string, number> = { H: 0.752, C: 0.698, N: 0.748, O: 0.787, S: 0.635, P: 0.603, Cl: 0.976, "?": 0.531 };
const symWidth = (sym: string, size: number) => (GLYPH[sym] !== undefined ? GLYPH[sym] * size : textWidth(sym, size));

/** How far a bond line stops short of a letter's centre, going in direction (dx, dy). */
function letterGap(sym: string, dx: number, dy: number, size = LETTER): number {
  const hw = symWidth(sym, size) / 2 + 4;
  const hh = size * 0.5 + 0.5;
  return Math.min(Math.abs(dx) > 1e-6 ? hw / Math.abs(dx) : Infinity, Math.abs(dy) > 1e-6 ? hh / Math.abs(dy) : Infinity);
}

const BADGE_R = 9.5;

function badge(x: number, y: number, n: number): string {
  return `<circle cx="${r2(x)}" cy="${r2(y)}" r="${BADGE_R}" fill="#ffffff" stroke="${INK}" stroke-width="1.4"/><text x="${r2(x)}" y="${r2(y + 4.2)}" font-family="${FONT}" font-size="12" font-weight="bold" text-anchor="middle" fill="${INK}">${n}</text>`;
}

/** A "?" on a hidden bond's middle, over a white disc so the dashes stop short of it. */
function bondQuestion(x: number, y: number): string {
  return `<circle cx="${r2(x)}" cy="${r2(y)}" r="8.5" fill="#ffffff"/><text x="${r2(x)}" y="${r2(y + 5)}" font-family="${FONT}" font-size="14" font-weight="bold" text-anchor="middle" fill="${INK}">?</text>`;
}

type Disc = { x: number; y: number; r: number };
type Seg = { x1: number; y1: number; x2: number; y2: number };
const segDist = (s: Seg, x: number, y: number) => {
  const [dx, dy] = [s.x2 - s.x1, s.y2 - s.y1];
  const t = Math.max(0, Math.min(1, ((x - s.x1) * dx + (y - s.y1) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(s.x1 + t * dx - x, s.y1 + t * dy - y);
};

/** Number badges placed one by one where they cover nothing: not an atom, a bond, a dot, another badge. */
class BadgePlacer {
  constructor(
    private discs: Disc[],
    private segs: Seg[],
    private frame: { w: number; h: number },
  ) {}

  place(cands: [number, number][]): [number, number] {
    let best = cands[0];
    let bestCost = Infinity;
    cands.forEach(([x, y], k) => {
      let cost = k * 0.02;
      for (const d of this.discs) cost += Math.max(0, d.r + BADGE_R + 1.5 - Math.hypot(d.x - x, d.y - y)) ** 2;
      for (const s of this.segs) cost += Math.max(0, BADGE_R + 2 - segDist(s, x, y)) ** 2;
      if (x < BADGE_R + 1 || y < BADGE_R + 1 || x > this.frame.w - BADGE_R - 1 || y > this.frame.h - BADGE_R - 1) cost += 1e4;
      if (cost < bestCost) [best, bestCost] = [[x, y], cost];
    });
    this.discs.push({ x: best[0], y: best[1], r: BADGE_R });
    return best;
  }
}

/** Points around (x, y) at these distances: upper right first, then round. */
const around = (x: number, y: number, dists: number[]): [number, number][] =>
  dists.flatMap((d) => [-45, 0, -90, 45, -135, 90, 180, 135, -22, -67, 22, 67, -112, -157, 112, 157].map((deg): [number, number] => [x + d * Math.cos((deg * Math.PI) / 180), y + d * Math.sin((deg * Math.PI) / 180)]));

/** The molecule's name in the figure's language. */
export function moleculeName(def: MoleculeDef, lang: "az" | "ru" | "en" = "az"): string {
  return def.names[lang];
}

export function renderMolecule(fig: MoleculeFigure): Rendered {
  const L = moleculeLayout(fig);
  const { def, view: v } = L;
  const lang = fig.lang ?? "az";
  const atomMark = new Map<number, MoleculeMark>();
  const bondMark = new Map<number, MoleculeMark>();
  for (const m of fig.marks ?? []) {
    if (m.atom !== undefined && m.atom >= 0 && m.atom < L.atoms.length) atomMark.set(m.atom, m);
    else if (m.bond !== undefined && m.bond >= 0 && m.bond < L.bonds.length) bondMark.set(m.bond, m);
  }
  const sym = (i: number) => (atomMark.get(i)?.hidden ? "?" : L.atoms[i].el);
  const dirsAt = (i: number): [number, number][] =>
    L.bonds.filter((b) => b.a === i || b.b === i).map((b) => (b.a === i ? unitDir(b.x2 - b.x1, b.y2 - b.y1) : unitDir(b.x1 - b.x2, b.y1 - b.y2)));
  const out: string[] = [];
  // What a number badge must not cover.
  const discs: Disc[] = [];
  const segs: Seg[] = [];
  const ringCenter = def.ring ? [def.ring.reduce((s, i) => s + L.atoms[i].x, 0) / def.ring.length, def.ring.reduce((s, i) => s + L.atoms[i].y, 0) / def.ring.length] : null;

  if (v === "structural") {
    for (const b of L.bonds) {
      const [ux, uy] = unitDir(b.x2 - b.x1, b.y2 - b.y1);
      const g1 = letterGap(sym(b.a), ux, uy);
      const g2 = letterGap(sym(b.b), ux, uy);
      const [sx, sy, ex, ey] = [b.x1 + ux * g1, b.y1 + uy * g1, b.x2 - ux * g2, b.y2 - uy * g2];
      const [px, py] = [-uy, ux];
      const line = (o: number, shrink = 0, extra = "") =>
        `<line x1="${r2(sx + px * o + ux * shrink)}" y1="${r2(sy + py * o + uy * shrink)}" x2="${r2(ex + px * o - ux * shrink)}" y2="${r2(ey + py * o - uy * shrink)}" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"${extra}/>`;
      const m = bondMark.get(b.i);
      // A see-through wide line under the bond: a finger finds it.
      const parts = [`<line x1="${r2(sx)}" y1="${r2(sy)}" x2="${r2(ex)}" y2="${r2(ey)}" stroke="#ffffff" stroke-opacity="0" stroke-width="14"/>`];
      if (m?.hidden) {
        parts.push(line(0, 0, ` stroke-dasharray="3 4"`), bondQuestion((b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2));
      } else if (b.order === 2) {
        const inRing = ringCenter && def.ring!.includes(b.a) && def.ring!.includes(b.b);
        if (inRing) {
          const [mx, my] = [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2];
          const side = px * (ringCenter![0] - mx) + py * (ringCenter![1] - my) > 0 ? 1 : -1;
          parts.push(line(0), line(5.5 * side, 5));
        } else parts.push(line(-2.8), line(2.8));
      } else if (b.order === 3) parts.push(line(-4.2), line(0), line(4.2));
      else if (b.order === "d") {
        // An arrow from the donor to the acceptor.
        parts.push(`<line x1="${r2(sx)}" y1="${r2(sy)}" x2="${r2(ex - ux * 6)}" y2="${r2(ey - uy * 6)}" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/>`);
        parts.push(`<path d="M${r2(ex)} ${r2(ey)}L${r2(ex - ux * 8 + px * 3.6)} ${r2(ey - uy * 8 + py * 3.6)}L${r2(ex - ux * 8 - px * 3.6)} ${r2(ey - uy * 8 - py * 3.6)}Z" fill="${INK}"/>`);
      } else parts.push(line(0));
      out.push(`<g data-el="bond:${b.i}">${parts.join("")}</g>`);
      segs.push({ x1: sx, y1: sy, x2: ex, y2: ey });
    }
    for (const a of L.atoms) {
      const hidden = atomMark.get(a.i)?.hidden;
      out.push(`<g data-el="atom:${a.i}"><circle cx="${a.x}" cy="${a.y}" r="13" fill="#ffffff" fill-opacity="0"/><text x="${a.x}" y="${r2(a.y + LETTER * 0.35)}" font-family="${FONT}" font-size="${LETTER}"${hidden ? ' font-weight="bold"' : ""} text-anchor="middle" fill="${INK}">${esc(sym(a.i))}</text></g>`);
      discs.push({ x: a.x, y: a.y, r: Math.max(9, symWidth(sym(a.i), LETTER) / 2 + 1) });
    }
  } else if (v === "ballstick") {
    const id = `mol-${def.id}-${hash(JSON.stringify(fig))}`;
    const els = new Set(L.atoms.map((a) => (atomMark.get(a.i)?.hidden ? "?" : a.el)));
    const defs = [...els]
      .map((el) => {
        const [lit, body, dark] = CPK[el] ?? CPK.C;
        return `<radialGradient id="${id}-${el === "?" ? "q" : el}" cx="0.36" cy="0.32" r="0.72" fx="0.3" fy="0.26"><stop offset="0" stop-color="${lit}"/><stop offset="0.48" stop-color="${body}"/><stop offset="1" stop-color="${dark}"/></radialGradient>`;
      })
      .join("");
    out.push(`<defs>${defs}</defs>`);
    // Back to front: a bond sits just behind its nearer atom.
    const items: { z: number; svg: string }[] = [];
    const overlay: string[] = [];
    for (const b of L.bonds) {
      const A = L.atoms[b.a];
      const B = L.atoms[b.b];
      const [ux, uy] = unitDir(B.x - A.x, B.y - A.y);
      const [px, py] = [-uy, ux];
      const m = bondMark.get(b.i);
      const n = m?.hidden ? 1 : ord(b.order);
      const w = n === 1 ? 5.4 : n === 2 ? 3.6 : 2.9;
      const offs = n === 1 ? [0] : n === 2 ? [-3.3, 3.3] : [-4.6, 0, 4.6];
      const dash = m?.hidden ? ' stroke-dasharray="4 4"' : "";
      const stick = offs
        .map((o) => {
          const [x1, y1, x2, y2] = [A.x + px * o, A.y + py * o, B.x + px * o, B.y + py * o];
          const ln = (dx: number, color: string, width: number, extra = "") =>
            `<line x1="${r2(x1 + dx * px)}" y1="${r2(y1 + dx * py)}" x2="${r2(x2 + dx * px)}" y2="${r2(y2 + dx * py)}" stroke="${color}" stroke-width="${r2(width)}" stroke-linecap="round"${extra}/>`;
          return ln(0, "#6b7280", w + 1.6, dash) + ln(0, "#cfd4da", w, dash) + (w > 3 && !m?.hidden ? ln(-w * 0.18, "#f3f4f6", w * 0.3) : "");
        })
        .join("");
      // A hidden bond's "?" goes over everything, never behind a ball.
      if (m?.hidden) overlay.push(`<g data-el="bond:${b.i}">${bondQuestion((A.x + B.x) / 2, (A.y + B.y) / 2)}</g>`);
      items.push({ z: (A.z + B.z) / 2 - 0.001, svg: `<g data-el="bond:${b.i}"><line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="#ffffff" stroke-opacity="0" stroke-width="14"/>${stick}</g>` });
      segs.push({ x1: A.x, y1: A.y, x2: B.x, y2: B.y });
    }
    for (const a of L.atoms) {
      const hidden = atomMark.get(a.i)?.hidden;
      const el = hidden ? "?" : a.el;
      const rim = (CPK[el] ?? CPK.C)[3];
      // A hidden atom's "?" goes over everything too: readable even when its ball is half behind another.
      if (hidden) overlay.push(`<g data-el="atom:${a.i}"><text x="${a.x}" y="${r2(a.y + a.r * 0.42)}" font-family="${FONT}" font-size="${r2(Math.max(13, a.r * 1.15))}" font-weight="bold" text-anchor="middle" fill="${INK}" stroke="#ffffff" stroke-width="2.5" paint-order="stroke">?</text></g>`);
      items.push({ z: a.z, svg: `<g data-el="atom:${a.i}"><circle cx="${a.x}" cy="${a.y}" r="${a.r}" fill="url(#${id}-${el === "?" ? "q" : el})" stroke="${rim}" stroke-width="0.9"/></g>` });
      discs.push({ x: a.x, y: a.y, r: a.r });
    }
    items.sort((p, q) => p.z - q.z);
    out.push(...items.map((x) => x.svg), ...overlay);
  } else {
    // Electron-dot formula: shared pairs between the letters, lone pairs around them.
    const size = 22;
    const dot = (x: number, y: number) => {
      discs.push({ x, y, r: 2.3 });
      return `<circle cx="${r2(x)}" cy="${r2(y)}" r="2.3" fill="${INK}"/>`;
    };
    for (const b of L.bonds) {
      const [ux, uy] = unitDir(b.x2 - b.x1, b.y2 - b.y1);
      const [px, py] = [-uy, ux];
      const [mx, my] = [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2];
      const m = bondMark.get(b.i);
      const n = ord(b.order);
      const along = n === 1 ? [0] : n === 2 ? [-3.6, 3.6] : [-6.6, 0, 6.6];
      const dots = m?.hidden
        ? bondQuestion(mx, my)
        : along.map((t) => dot(mx + ux * t + px * 3.6, my + uy * t + py * 3.6) + dot(mx + ux * t - px * 3.6, my + uy * t - py * 3.6)).join("");
      if (m?.hidden) discs.push({ x: mx, y: my, r: 8.5 });
      out.push(`<g data-el="bond:${b.i}"><circle cx="${r2(mx)}" cy="${r2(my)}" r="9" fill="#ffffff" fill-opacity="0"/>${dots}</g>`);
    }
    for (const a of L.atoms) {
      const hidden = atomMark.get(a.i)?.hidden;
      const s = sym(a.i);
      const taken = dirsAt(a.i);
      const parts = [`<circle cx="${a.x}" cy="${a.y}" r="13" fill="#ffffff" fill-opacity="0"/><text x="${a.x}" y="${r2(a.y + size * 0.36)}" font-family="${FONT}" font-size="${size}"${hidden ? ' font-weight="bold"' : ""} text-anchor="middle" fill="${INK}">${esc(s)}</text>`];
      discs.push({ x: a.x, y: a.y, r: Math.max(10, symWidth(s, size) / 2 + 1) });
      const lp = hidden ? 0 : lonePairs(def, a.i);
      if (lp) {
        // Free sides of the letter: the one facing away from the bonds first, then above, below.
        const free = ([[1, 0], [0, 1], [-1, 0], [0, -1]] as [number, number][]).filter((d) => !taken.some((t) => t[0] * d[0] + t[1] * d[1] > 0.7));
        const mean = taken.reduce<[number, number]>((s2, t) => [s2[0] + t[0], s2[1] + t[1]], [0, 0]);
        const outward = free.find((d) => d[0] * mean[0] + d[1] * mean[1] < -0.7);
        const prefer: ([number, number] | undefined)[] = [outward, [0, -1], [0, 1], [-1, 0], [1, 0]];
        const order: [number, number][] = [];
        for (const d of prefer) if (d && free.some((f) => f[0] === d[0] && f[1] === d[1]) && !order.some((e) => e[0] === d[0] && e[1] === d[1])) order.push(d);
        for (const [dx, dy] of order.slice(0, lp)) {
          const far = dx ? symWidth(s, size) / 2 + 5.5 : 15.5;
          const [cx, cy] = [a.x + dx * far, a.y + dy * far];
          parts.push(dot(cx - dy * 3.6, cy + dx * 3.6) + dot(cx + dy * 3.6, cy - dx * 3.6));
        }
      }
      out.push(`<g data-el="atom:${a.i}">${parts.join("")}</g>`);
    }
  }

  // Number badges, atoms first, each where it covers nothing.
  const placer = new BadgePlacer(discs, segs, { w: L.width, h: L.height });
  const marked = [...atomMark.values(), ...bondMark.values()].filter((m) => m.n !== undefined).sort((p, q) => (p.atom !== undefined ? 0 : 1) - (q.atom !== undefined ? 0 : 1));
  for (const m of marked) {
    if (m.atom !== undefined) {
      const a = L.atoms[m.atom];
      const r = v === "ballstick" ? a.r : v === "lewis" ? 14 : Math.max(9, symWidth(sym(a.i), LETTER) / 2);
      const [x, y] = placer.place(around(a.x, a.y, [r + BADGE_R + 2, r + BADGE_R + 7, r + BADGE_R + 13, r + BADGE_R + 20]));
      out.push(`<g data-el="atom:${a.i}">${badge(x, y, m.n!)}</g>`);
    } else {
      const b = L.bonds[m.bond!];
      const [ux, uy] = unitDir(b.x2 - b.x1, b.y2 - b.y1);
      const [mx, my] = [(b.x1 + b.x2) / 2, (b.y1 + b.y2) / 2];
      const offs = v === "lewis" ? [14, 18, 24] : v === "ballstick" ? [13, 17, 22] : [12, 16, 21];
      const cands: [number, number][] = offs.flatMap((d) => [0, -0.18, 0.18].flatMap((t) => [1, -1].map((s): [number, number] => [mx + ux * t * Math.hypot(b.x2 - b.x1, b.y2 - b.y1) - uy * d * s, my + uy * t * Math.hypot(b.x2 - b.x1, b.y2 - b.y1) + ux * d * s])));
      const [x, y] = placer.place(cands);
      out.push(`<g data-el="bond:${b.i}">${badge(x, y, m.n!)}</g>`);
    }
  }

  // The caption: formula, then name. A wide drawing is shown smaller on a phone, so its caption grows to stay readable.
  const k = Math.max(1, L.width / 330);
  let height = L.height;
  const cx = L.width / 2;
  if (fig.show?.formula) {
    out.push(`<text x="${r2(cx)}" y="${r2(height + 6 * k)}" font-family="${FONT}" font-size="${r2(17 * k)}" text-anchor="middle" fill="${INK}">${formulaTspans(def.formula, 17 * k)}</text>`);
    height += 26 * k;
  }
  if (fig.show?.name) {
    out.push(`<text x="${r2(cx)}" y="${r2(height + (fig.show?.formula ? 0 : 4 * k))}" font-family="${FONT}" font-size="${r2(13.5 * k)}" text-anchor="middle" fill="${fig.show?.formula ? MUTED : INK}">${esc(moleculeName(def, lang))}</text>`);
    height += (fig.show?.formula ? 18 : 22) * k;
  }
  if (fig.show?.formula || fig.show?.name) height += 4 * k;
  return { svg: svgDocument(r2(L.width), r2(height), out.join(""), fig.alt), width: r2(L.width), height: r2(height) };
}
