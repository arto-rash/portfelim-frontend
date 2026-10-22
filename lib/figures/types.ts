import type { Look, LookColor, Marker, Pattern } from "./look";
/**
 * A question's figure, as stored (mirrors backend App\Support\FigureSpec,
 * which cleans whatever is saved). Drawn by render.ts — inline on the web,
 * as a PNG for PDF and Word (app/api/figure).
 */

/** A curve's line as the teacher chose it; without one, each curve gets its own by its place. */
export type LineStyle = "solid" | "dashed" | "dotted" | "dashdot";
export type CurveColor = LookColor;
/**
 * A curve y = expr. Typed as an integral, it keeps the limits (lib/figures/integral):
 * with `to`, the curve is expr and an area under it from `from` to `to` is in areas;
 * without, the curve is F(x) = ∫ from `from` to x of expr.
 */
export type GraphFunction = {
  expr: string;
  label?: string;
  dashed?: boolean;
  line?: LineStyle;
  color?: CurveColor;
  domain?: [number, number];
  integral?: { from: number; to?: number };
};
export type GraphPoint = { x: number; y: number; label?: string; color?: LookColor; marker?: Marker };
export type GraphLine = { axis: "x" | "y"; at: number; label?: string };
/** A broken line through given points: motion graphs (v–t, s–t) and other data. */
export type GraphSegment = { points: [number, number][]; label?: string; dashed?: boolean; line?: LineStyle; color?: CurveColor };
import type { FillName } from "./svg";

export type GraphView = { xmin: number; xmax: number; ymin: number; ymax: number };

/** A letter in the expressions with its value; in explore mode students slide it between min and max. */
export type GraphParam = { name: string; value: number; min: number; max: number };

/** A shaded region: under curve `fn` (index in functions) down to the x-axis, or between it and curve `other`, from x = from to x = to. */
export type GraphArea = { fn: number; other?: number; from: number; to: number; fill?: FillName };

export type GraphFigure = {
  v: 1;
  kind: "graph";
  areas?: GraphArea[];
  params?: GraphParam[];
  /** Students may slide the parameters (graph) or turn the solid in the quiz; paper shows the teacher's figure. */
  explore?: boolean;
  functions?: GraphFunction[];
  segments?: GraphSegment[];
  points?: GraphPoint[];
  lines?: GraphLine[];
  view?: GraphView;
  grid?: boolean;
  xlabel?: string;
  ylabel?: string;
  alt?: string;
};

export type SolidShape =
  | "cube"
  | "cuboid"
  | "cylinder"
  | "cone"
  | "sphere"
  | "hemisphere"
  | "pyramid4"
  | "pyramid3"
  | "prism3"
  | "frustum";

export type SolidFigure = {
  v: 1;
  kind: "solid";
  shape: SolidShape;
  dims?: Partial<Record<"a" | "b" | "c" | "r" | "h" | "r2", number>>;
  labels?: Partial<Record<"a" | "b" | "c" | "r" | "h" | "r2" | "d" | "l", string>>;
  show?: Partial<Record<"hidden" | "radius" | "height" | "diagonal", boolean>>;
  view?: { azimuth: number; elevation: number };
  explore?: boolean;
  fill?: FillName;
  alt?: string;
};

export type PlaneShape = "triangle" | "right_triangle" | "circle" | "rectangle" | "square" | "parallelogram" | "trapezoid" | "polygon";

/**
 * A flat figure. Sized by `dims` (a, b, c: sides; r: radius; h: height;
 * n: sides of a regular polygon; angle: in degrees), or — once a teacher has
 * dragged its corners — by `points`, which then win. Labels go by index:
 * vertex i, the side from vertex i to i+1, the angle at vertex i.
 */
export type ShapeFigure = {
  v: 1;
  kind: "shape";
  shape: PlaneShape;
  dims?: Partial<Record<"a" | "b" | "c" | "r" | "h" | "n" | "angle", number>>;
  points?: [number, number][];
  vertices?: string[];
  sides?: string[];
  angles?: string[];
  show?: Partial<Record<"diagonal" | "radius" | "diameter" | "height" | "chord", boolean>>;
  fill?: FillName;
  alt?: string;
};

/** A picture: our stored copy (backend FigurePictures), with the credit its license asks for. */
export type ImageFigure = {
  v: 1;
  kind: "image";
  file: string;
  width?: number;
  height?: number;
  credit?: { author?: string; license?: string; source_url?: string };
  query?: string;
  alt?: string;
};

/** What a construction object is: a free or built point, a line of some kind, a circle, a mark. */
export type ConstructionType =
  // points
  | "point" | "glider" | "midpoint" | "intersection" | "foot" | "centroid" | "circumcenter" | "incenter" | "orthocenter" | "reflection" | "tangent_point"
  // lines
  | "segment" | "line" | "ray" | "perpendicular" | "parallel" | "bisector" | "perp_bisector" | "tangent"
  // circles and areas
  | "circle" | "circle_r" | "circumcircle" | "incircle" | "polygon"
  // marks
  | "ticks" | "angle_mark" | "right_mark"
  // Physics: forces and bodies, slopes and surfaces, lenses and mirrors.
  | "vector" | "body" | "ball" | "incline" | "ground" | "lens" | "focus" | "mirror";

/**
 * One object of a construction. `refs` name earlier objects it is built
 * from; `x`, `y` place a free point; `value` is a glider's position, a
 * radius, which of two intersections, or how many ticks/arcs.
 */
export type ConstructionObject = {
  id: string;
  type: ConstructionType;
  refs?: string[];
  x?: number;
  y?: number;
  value?: number;
  label?: string;
  style?: { dashed?: boolean; bold?: boolean; hidden?: boolean; arrow?: boolean; fill?: FillName; measure?: boolean; color?: LookColor };
};

/** Olympiad-style geometry: objects built from one another, redrawn when a free point moves. */
export type ConstructionFigure = {
  v: 1;
  kind: "construction";
  objects: ConstructionObject[];
  view?: GraphView;
  /** A physics scene's settings (lib/figures/physicsScene.ts): kept on the figure it built, so it reopens in the physics editor. */
  scene?: import("./physicsScene").PhysicsParams;
  alt?: string;
};

/** A data table drawn as bars or lines: one value per category in each series. */
export type ChartSeries = { label?: string; values: (number | null)[]; look?: Look };
export type ChartFigure = { v: 1; kind: "chart"; chart: "bar" | "line"; categories: string[]; series: ChartSeries[]; xlabel?: string; ylabel?: string; alt?: string; show?: { values?: boolean } };

/** A part of a circuit; a switch may be open. */
export type CircuitPartType = "battery" | "resistor" | "rheostat" | "lamp" | "switch" | "ammeter" | "voltmeter" | "capacitor";
export type CircuitPart = { type: CircuitPartType; label?: string; open?: boolean };
/** Parts in series with the source, a group of parallel branches, voltmeters across named parts ("" = the source). */
export type CircuitFigure = { v: 1; kind: "circuit"; main: CircuitPart[]; branches?: CircuitPart[][]; meters?: { across: string; label?: string }[]; alt?: string };

/**
 * A map (lib/figures/map.ts). `area` is "world", a named area ("europe",
 * "caucasus"…) or a country's two-letter code; with detail "regions", a
 * country is divided into its regions, with "economic" into Azerbaijan's
 * economic regions. Units (countries or regions) are named
 * by id: a country's ISO code ("AZ"), a region's ("AZ-SA"; see public/maps).
 */
export type MapStyle = "political" | "blank" | "physical";
export type MapMarker = { lon: number; lat: number; label?: string; kind?: "capital" | "city" | "point" };
export type MapFigure = {
  v: 1;
  kind: "map";
  area: string;
  detail?: "countries" | "regions" | "economic";
  style?: MapStyle;
  /** Unit names on the map. */
  names?: boolean;
  /** Units the teacher coloured. */
  fills?: { id: string; fill: FillName }[];
  /** Units marked with a number, for "which is number 3?". */
  numbered?: { id: string; n: number }[];
  markers?: MapMarker[];
  /** Every capital in view, as a capital marker: "names" with its name, "dots" only the mark (for "which capital is marked?"). */
  capitals?: "dots" | "names";
  rivers?: boolean;
  lakes?: boolean;
  /** false: no borders between countries or regions, only the land's outline (the coast). */
  borders?: false;
  /** Where the map is looked at, as the teacher left it: its middle and how close (2 = twice, 0.5 = half); none, the whole map. */
  view?: { lon: number; lat: number; k: number };
  /** The language of the names drawn. */
  lang?: "az" | "ru" | "en";
  alt?: string;
};

/**
 * A fraction drawn: a strip ("bar") or a circle cut into `parts` equal parts,
 * the first `shaded` of them shaded; `wholes` strips or circles side by side
 * for a fraction above one (lib/figures/fraction.ts).
 */
export type FractionFigure = { v: 1; kind: "fraction"; shape: "bar" | "circle"; parts: number; shaded: number; wholes?: number; alt?: string };

/**
 * A statistics figure (lib/figures/stats.ts). It holds only what the question
 * gives — raw values, a grouped table, categories, points, or a distribution's
 * parameters — and the drawing works out the rest (quartiles, classes, areas),
 * so it can never disagree with the numbers. `show` turns on each number or
 * mark drawn; whatever the student must find stays off.
 */
export type StatsPlot = "histogram" | "polygon" | "ogive" | "box" | "dot" | "stem" | "pie" | "scatter" | "dist";
export type StatsDist =
  | "normal" | "skew" | "t" | "chi2" | "uniform" | "exponential" | "f" | "lognormal" | "gamma" | "beta"
  | "binomial" | "poisson" | "geometric" | "hypergeometric" | "negbinomial" | "duniform" | "bernoulli";
export type StatsColor = LookColor;
export type StatsPattern = Pattern;
export type StatsShape = "left" | "right" | "symmetric" | "bimodal" | "uniform";
export type StatsParams = {
  mu?: number; sigma?: number; n?: number; p?: number; lambda?: number; df?: number; df2?: number;
  a?: number; b?: number; N?: number; K?: number; r?: number; alpha?: number; beta?: number; shape?: StatsShape;
  /** The significance level α a critical value cuts off (default 0.05). */
  level?: number;
  /** How strongly a skewed shape leans. */
  strength?: "weak" | "medium" | "strong";
  /** Numbers written under a shape's mode, median and mean marks ("Mo = 40"). */
  at?: Partial<Record<"mode" | "median" | "mean", number>>;
};
export type StatsShade = { mode: "between" | "left" | "right" | "tails" | "points"; a?: number; b?: number; k?: number[] };
export type StatsShow = Partial<Record<
  "mean" | "median" | "mode" | "quartiles" | "sigma" | "rule" | "percents" | "values" | "degrees" | "trend" | "outliers" | "polygon" | "critical" | "area" | "relative",
  boolean
>>;
export type StatsFigure = {
  v: 1;
  kind: "stats";
  plot: StatsPlot;
  data?: number[];
  groups?: { label?: string; data: number[]; look?: Look }[];
  /** Classes [from + i·width, from + (i+1)·width) with their counts. */
  freq?: { from: number; width: number; counts: number[] };
  /** Categories; a pie slice may pick its colour and its fill pattern. */
  cats?: { label: string; value: number; color?: StatsColor; pattern?: StatsPattern }[];
  xy?: [number, number][];
  /** Scatter groups, each with its own dots and, when it has a line, joined in x order. */
  series?: { label?: string; points: [number, number][]; look?: Look }[];
  /** The look of the main data (histogram bars, the dot plot's dots, the first scatter group, the curve). */
  look?: Look;
  trendLook?: Look;
  dist?: StatsDist;
  params?: StatsParams;
  /** Up to two more curves drawn dashed over the first (t against the normal, σ = 1 against σ = 2). */
  overlay?: (StatsParams & { dist?: StatsDist; look?: Look })[];
  cumulative?: boolean;
  shade?: StatsShade;
  show?: StatsShow;
  axis?: "x" | "z";
  xlabel?: string;
  ylabel?: string;
  alt?: string;
};

/**
 * Music (lib/figures/music.ts): a stave with notes, a piano keyboard with
 * marked keys, or a guitar fretboard / chord box. Pitches are written as
 * letter + accidental + octave ("G4", "F#5", "Bb3"); names are shown as
 * solfège (do, re, mi…, the default) or letters. Nothing on it names what the
 * student must find: a `slot` is the empty place they fill.
 */
export type MusicDuration = "w" | "h" | "q" | "e" | "s";
export type MusicItem =
  | { t: "note"; p: string[]; d: MusicDuration; dot?: boolean; label?: string }
  | { t: "rest"; d: MusicDuration; dot?: boolean }
  | { t: "bar" }
  | { t: "slot" };
export type MusicTime = "2/4" | "3/4" | "4/4" | "6/8" | "C";
export type MusicStave = { clef: "treble" | "bass"; key: number; time?: MusicTime; items: MusicItem[]; labels?: "none" | "all" };
export type MusicPiano = { from: string; octaves: number; marked: string[]; labels?: "none" | "marked" | "all" };
export type MusicGuitar = {
  view: "box" | "neck";
  /** The first fret shown is start + 1 (0: from the nut). */
  start: number;
  frets: number;
  marks: { s: number; f: number; label?: string }[];
  open?: number[];
  muted?: number[];
  barre?: { f: number; from: number; to: number };
};
export type MusicFigure = {
  v: 1;
  kind: "music";
  view: "stave" | "piano" | "guitar";
  names?: "solfege" | "letters";
  lang?: "az" | "ru" | "en";
  stave?: MusicStave;
  piano?: MusicPiano;
  guitar?: MusicGuitar;
  /** Notes drawn over it in violet: the key on the answer sheet, a student's answer in their results. */
  extra?: string[][];
  alt?: string;
};

/**
 * A Venn diagram (lib/figures/venn.ts): two or three sets as long ovals
 * (room to write, for comparing two characters, two cells…) or circles (sets
 * in maths); words or numbers written in the parts, parts shaded, a box for
 * everything. Parts: "a", "b", "c" (only that set), "ab", "ac", "bc", "abc"
 * (shared), "none" (outside them all).
 */
export type VennRegion = "a" | "b" | "c" | "ab" | "ac" | "bc" | "abc" | "none";
export type VennFigure = {
  v: 1;
  kind: "venn";
  sets: string[];
  shape?: "oval" | "circle";
  regions?: Partial<Record<VennRegion, string[]>>;
  shade?: VennRegion[];
  /** The box around everything, with its name ("Sinif", "U"); absent: no box. */
  universe?: string;
  alt?: string;
};

/**
 * A labelled diagram from the library (lib/figures/diagrams.ts): the heart,
 * the eye, a flower… Parts are numbered (or named, or given an empty box to
 * write in) with leader lines; some can be tinted. Nothing on it names what
 * is asked: numbers or boxes when the names are the answer.
 */
export type DiagramFigure = {
  v: 1;
  kind: "diagram";
  id: string;
  numbered: { part: string; n: number }[];
  labels?: "numbers" | "names" | "blanks";
  lang?: "az" | "ru" | "en";
  /** Names written beside the numbers in violet: the key on the answer sheet, a student's answer in their results. */
  answers?: Record<string, string>;
  alt?: string;
};

/** A mark on one element of the periodic table: a tint, a number to ask about, or hidden ("?"). */
export type PeriodicMark = { z: number; color?: "yellow" | "blue" | "green" | "red"; n?: number; hidden?: boolean };

export type PeriodicFigure = {
  v: 1;
  kind: "periodic";
  /** The whole table, the main groups of periods 1–4, or one element as a big tile. */
  view?: "full" | "main" | "cell";
  /** The element of the "cell" view. */
  z?: number;
  marks?: PeriodicMark[];
  show?: { mass?: boolean; names?: boolean; colors?: boolean };
  /** Group numbers 1–18 or, as Azerbaijani books write them, I A – VIII A. */
  groups?: "arabic" | "roman";
  lang?: "az" | "ru" | "en";
  alt?: string;
};

import type { AtomFigure } from "./atom";
import type { MoleculeFigure } from "./molecule";
import type { SolubilityFigure } from "./solubility";
import type { ActivityFigure } from "./activity";
import type { PhFigure } from "./ph";
export type { AtomFigure, MoleculeFigure, SolubilityFigure, ActivityFigure, PhFigure };

/**
 * A throw (lib/figures/projectile.ts): speed v0 (m/s) at `angle` degrees from
 * height h0 (m), g 9.8 or 10. The path, H and L are worked out from these;
 * `show.values` writes the numbers, otherwise the drawing names them for the
 * student to find. `at` (s) marks the velocity at that moment.
 */
export type ProjectileFigure = {
  v: 1;
  kind: "projectile";
  v0: number;
  angle: number;
  h0?: number;
  g?: 9.8 | 10;
  at?: number;
  show?: { path?: boolean; apex?: boolean; range?: boolean; grid?: boolean; values?: boolean; components?: boolean };
  /** What the drawing calls each quantity ("H", "?"…), when not the book's symbol. */
  labels?: { v0?: string; angle?: string; h0?: string; H?: string; L?: string; v?: string };
  /** The language its units are spelt in (м/с in Russian); SI letters when absent. */
  lang?: "az" | "ru" | "en";
  alt?: string;
};

/**
 * A motion graph (lib/figures/motion.ts): coordinate, speed or acceleration
 * against time, as straight pieces through `points` [t, value] (t rising from
 * the first). `shade` tints the area under it between two times (the distance
 * on a v–t graph); `show.values` draws the guides to each point's values.
 */
export type MotionGraph = "s" | "v" | "a";
export type MotionFigure = {
  v: 1;
  kind: "motion";
  graph: MotionGraph;
  points: [number, number][];
  shade?: [number, number];
  show?: { grid?: boolean; values?: boolean };
  /** The language its units are spelt in (м/с in Russian); SI letters when absent. */
  lang?: "az" | "ru" | "en";
  alt?: string;
};

/**
 * A simple machine or a spring (lib/figures/machine.ts), drawn balanced:
 * - a lever: a beam `length` m long on a pivot at `pivot` m from its left end, forces at `at` m pushing down (or
 *   up, or a load hanging as a box), numbered F₁, F₂… from the left, their arms l₁, l₂…;
 * - pulleys: one fixed, one movable, or a block and tackle with `ropes` ropes holding the load; load mg, pull F;
 * - an inclined plane `length` m long (l) and `height` m high (h), a load pulled up it by F along it;
 * - a wheel and axle: the load's rope on the axle (radius `axle`, r), the pull on the wheel (`radius`, R);
 * - a spring stretched by a force (Hooke's law), hanging or as its F–x graph.
 * `unknown` is what the student finds ("F2", "l1", "effort", "load", "h", "l", "R", "r", "eta", "k", "x",
 * "force"): the drawing writes "?" for it and works it out from the rest, so it always balances. Loads are kept
 * in N; `mass` writes them as masses (m = load / g). `efficiency` (%) is the machine's FİƏ, 100 when ideal.
 * `labels` rename quantities by the same keys ("load" → "P").
 */
export type MachineType = "lever" | "pulley" | "incline" | "wheel" | "spring";
export type MachineFigure = {
  v: 1;
  kind: "machine";
  machine: MachineType;
  length?: number;
  pivot?: number;
  height?: number;
  radius?: number;
  axle?: number;
  forces?: { at: number; size: number; up?: boolean; box?: boolean }[];
  setup?: "fixed" | "movable" | "tackle";
  ropes?: number;
  load?: number;
  efficiency?: number;
  k?: number;
  force?: number;
  view?: "hang" | "graph";
  unknown?: string;
  mass?: boolean;
  g?: 9.8 | 10;
  cm?: boolean;
  labels?: Record<string, string>;
  /** The language the units are spelt in (kq and sm in Azerbaijani, кг and см in Russian); SI letters when absent. */
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean; dims?: boolean };
  alt?: string;
};

/**
 * A wave (lib/figures/wave.ts): transverse, as a sine curve against distance x (its wavelength λ) or against
 * time t (its period T), or longitudinal, as compressions and rarefactions. `length` is λ in m, `period` T in s,
 * `amplitude` A in m. `unknown` ("lambda", "A", "T", "f", "v") is written "?"; f = 1/T and v = λ/T follow.
 */
export type WaveFigure = {
  v: 1;
  kind: "wave";
  wave: "transverse" | "longitudinal";
  axis?: "x" | "t";
  length?: number;
  period?: number;
  amplitude?: number;
  cycles?: number;
  unknown?: string;
  cm?: boolean;
  labels?: Record<string, string>;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean; grid?: boolean; dims?: boolean };
  alt?: string;
};

/**
 * A heating or cooling curve (lib/figures/heating.ts): temperature (°C) against time (min) through corner
 * points; a flat piece is a change of state (melting, boiling; condensing, freezing when cooling). `letters`
 * names the points A, B, C… as books do.
 */
export type HeatingFigure = {
  v: 1;
  kind: "heating";
  points: [number, number][];
  letters?: boolean;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean; grid?: boolean };
  alt?: string;
};

/**
 * Light bending (lib/figures/optics.ts): a ray crossing from a medium n1 into n2 at `angle`° to the normal
 * (reflected back wholly past the critical angle), a ray through a prism with apex angle `apex`° and index `n`,
 * or an object before two thin lenses (`lenses`: place and focal length in cm, − for a diverging one) with the
 * image each makes. `unknown`: "beta" (the refraction angle), "critical", "deviation", "image" (the final image's
 * distance from the second lens).
 */
export type OpticsFigure = {
  v: 1;
  kind: "optics";
  setup: "refraction" | "prism" | "lenses";
  n1?: number;
  n2?: number;
  angle?: number;
  apex?: number;
  n?: number;
  lenses?: { x: number; f: number }[];
  object?: { x: number; h: number };
  unknown?: string;
  labels?: Record<string, string>;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean; reflected?: boolean };
  alt?: string;
};

/**
 * Pressure in liquids (lib/figures/pressure.ts): connected vessels with a point at `depth` m (p = ρgh), a U-tube
 * with two liquids (ρ₁h₁ = ρ₂h₂, heights in m), or a hydraulic press (F₁/S₁ = F₂/S₂, areas in cm²). `unknown`
 * ("p", "rho1", "rho2", "h1", "h2", "f1", "f2", "s1", "s2") is written "?" and worked out from the rest.
 */
export type PressureFigure = {
  v: 1;
  kind: "pressure";
  setup: "vessels" | "utube" | "press";
  rho?: number;
  depth?: number;
  rho1?: number;
  rho2?: number;
  h1?: number;
  h2?: number;
  f1?: number;
  f2?: number;
  s1?: number;
  s2?: number;
  g?: 9.8 | 10;
  unknown?: string;
  cm?: boolean;
  labels?: Record<string, string>;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean };
  alt?: string;
};

/**
 * A circuit with its numbers (lib/figures/ohm.ts): a source of `voltage` V and 1–3 resistors (Ω) in series or in
 * parallel, an ammeter in the main line and a voltmeter across R₁ (series) or the source (parallel). `unknown`
 * ("I", "U", "U1", "R", "R1"…"R3") is written "?"; Ohm's law gives it.
 */
export type OhmFigure = {
  v: 1;
  kind: "ohm";
  wiring: "series" | "parallel";
  resistors: number[];
  voltage: number;
  unknown?: string;
  labels?: Record<string, string>;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean; ammeter?: boolean; voltmeter?: boolean };
  alt?: string;
};

/**
 * A body moving along a track without friction (lib/figures/energy.ts): its mass `mass` kg, the track's points
 * (A, B, C… at heights in m), its speed `speed` m/s at the first; bars of potential and kinetic energy at each
 * point, their sum kept. `unknown` ("EpB", "EkC", "vB", "hC"…) is written "?".
 */
export type EnergyFigure = {
  v: 1;
  kind: "energy";
  mass: number;
  points: { name?: string; h: number }[];
  speed?: number;
  g?: 9.8 | 10;
  unknown?: string;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean; bars?: boolean; track?: boolean };
  alt?: string;
};

/**
 * A magnetic field (lib/figures/magnet.ts): a bar magnet and its field lines, a straight wire's circles (current
 * out of the page, or into it), or a coil and the poles its current makes. `unknown`: "pole" (one end is "?"),
 * "field" (the lines' direction left for the student), "current".
 */
export type MagnetFigure = {
  v: 1;
  kind: "magnet";
  setup: "bar" | "wire" | "coil";
  flip?: boolean;
  compass?: boolean;
  unknown?: string;
  lang?: "az" | "ru" | "en";
  alt?: string;
};

/**
 * Archimedes' force (lib/figures/buoyancy.ts): a body floating with part of it under the surface (the part is
 * ρ_body/ρ_liquid), a body hanging on a dynamometer in air and in a liquid (F_A = P₁ − P₂), or a body lowered into a
 * measuring cylinder (its volume V₂ − V₁). Densities in kg/m³, volumes in cm³, forces in N. `unknown`: "FA", "rho",
 * "V", "P2", "part".
 */
export type BuoyancyFigure = {
  v: 1;
  kind: "buoyancy";
  setup: "float" | "hang" | "cylinder";
  rho?: number;
  liquid?: number;
  volume?: number;
  p1?: number;
  v1?: number;
  g?: 9.8 | 10;
  unknown?: string;
  labels?: Record<string, string>;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean };
  alt?: string;
};

/**
 * A gas changing state (lib/figures/gas.ts): from `start` (p in kPa, V in L, T in K) by up to three steps, each
 * isothermal, isobaric or isochoric to a new V (or T for isochoric), drawn on p–V, V–T or p–T axes with the states
 * numbered. `unknown`: "p2", "V3", "T2"… or "work" (the gas's work over the steps, the area under p–V).
 */
export type GasProcess = "isothermal" | "isobaric" | "isochoric";
export type GasFigure = {
  v: 1;
  kind: "gas";
  axes: "pV" | "VT" | "pT";
  start: { p: number; V: number; T: number };
  steps: { process: GasProcess; to: number }[];
  unknown?: string;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean; grid?: boolean };
  alt?: string;
};

/**
 * Electric charges (lib/figures/charges.ts): 1–3 point charges (q in nC, place in cm) and their field lines, the
 * Coulomb force between the first two; or a uniform field between two plates (U in V, d in cm) with a charge in it.
 * `unknown`: "F" (Coulomb, or qE between the plates), "E", "r".
 */
export type ChargesFigure = {
  v: 1;
  kind: "charges";
  setup: "points" | "plates";
  charges?: { x: number; y: number; q: number }[];
  voltage?: number;
  gap?: number;
  charge?: number;
  unknown?: string;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean; lines?: boolean };
  alt?: string;
};

/**
 * An oscillator (lib/figures/oscillation.ts): a pendulum of `length` m or a mass `mass` kg on a spring of
 * stiffness `k` N/m, drawn beside its x–t graph (amplitude `amplitude` m). T = 2π√(l/g), T = 2π√(m/k).
 * `unknown`: "T", "f", "l", "m", "k", "A".
 */
export type OscillationFigure = {
  v: 1;
  kind: "oscillation";
  setup: "pendulum" | "spring";
  length?: number;
  mass?: number;
  k?: number;
  amplitude?: number;
  g?: 9.8 | 10;
  cycles?: number;
  unknown?: string;
  cm?: boolean;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean; graph?: boolean };
  alt?: string;
};

/**
 * The atom and its nucleus (lib/figures/nucleus.ts): an atom's energy levels (eV, the lowest first) with photon
 * transitions between them; a half-life decay curve (N₀ nuclei, half-life T in `unit`); an α/β decay chain from a
 * nucleus (Z, A). `unknown`: "E" (a transition's photon energy), "N" (nuclei left at `at`), "T", the chain's last
 * nucleus ("Z", "A").
 */
export type NucleusFigure = {
  v: 1;
  kind: "nucleus";
  setup: "levels" | "decay" | "chain";
  levels?: number[];
  transitions?: { from: number; to: number }[];
  n0?: number;
  half?: number;
  unit?: "s" | "min" | "h" | "d" | "y";
  at?: number;
  z?: number;
  a?: number;
  symbol?: string;
  steps?: ("alpha" | "beta")[];
  unknown?: string;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean };
  alt?: string;
};

/**
 * Two bodies colliding along a line (lib/figures/collision.ts): masses kg and velocities m/s (+ to the right)
 * before; after, either elastic (both move on) or they stick together. Momentum kept. `unknown`: "u1", "u2"
 * (a velocity after), "u" (the joined bodies'), "v1", "v2", "m1", "m2", "p" (the total momentum).
 */
export type CollisionFigure = {
  v: 1;
  kind: "collision";
  masses: [number, number];
  before: [number, number];
  after?: [number, number];
  stick?: boolean;
  unknown?: string;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean };
  alt?: string;
};

/**
 * A body going round a circle (lib/figures/circular.ts): radius `radius` m, speed `speed` m/s (or period `period`
 * s); its velocity along the circle and its acceleration toward the centre. `unknown`: "v", "a", "T", "f", "omega",
 * "R".
 */
export type CircularFigure = {
  v: 1;
  kind: "circular";
  radius: number;
  speed?: number;
  period?: number;
  unknown?: string;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean };
  alt?: string;
};

/**
 * A measuring instrument with a real scale (lib/figures/instrument.ts): a measuring cylinder, a dynamometer, a
 * thermometer, an ammeter or voltmeter dial, a ruler against an object, a stopwatch. The scale runs `min`–`max`
 * with numbers every `step` and `minor` divisions between; `value` is what it shows. `unknown`: "reading",
 * "division" (the scale division, step/minor).
 */
export type InstrumentType = "cylinder" | "dynamometer" | "thermometer" | "ammeter" | "voltmeter" | "ruler" | "stopwatch";
export type InstrumentFigure = {
  v: 1;
  kind: "instrument";
  instrument: InstrumentType;
  min?: number;
  max?: number;
  step?: number;
  minor?: number;
  value: number;
  start?: number;
  unknown?: string;
  lang?: "az" | "ru" | "en";
  alt?: string;
};

/**
 * A model of the atom as physics books tell its history (lib/figures/atommodel.ts): Thomson's sphere of positive
 * charge with electrons in it, Rutherford's α-particles scattered by a gold foil's nuclei, Bohr's orbits with an
 * electron jumping between two of them (from `from` to `to`) and the photon it gives off or takes in.
 */
export type AtomModelFigure = {
  v: 1;
  kind: "atommodel";
  model: "thomson" | "rutherford" | "bohr";
  from?: number;
  to?: number;
  orbits?: number;
  lang?: "az" | "ru" | "en";
  alt?: string;
};

/**
 * Magnetic forces and induction (lib/figures/emforce.ts): a current in a magnetic field (F = BIL), a charge moving
 * in one (F = qvB) — the field out of the page (⊙) or into it (×) —, a magnet pushed into or pulled out of a coil
 * with a galvanometer, or a transformer (U₁/U₂ = N₁/N₂). Directions follow the left-hand rule and Lenz's law.
 * `unknown`: "F", "B", "I", "L", "v", "q", "U2", "N2", or "dir" (the force's or the induced current's direction).
 */
export type EmForceFigure = {
  v: 1;
  kind: "emforce";
  setup: "current" | "charge" | "induction" | "transformer";
  field?: "in" | "out";
  dir?: "left" | "right" | "up" | "down";
  b?: number;
  i?: number;
  l?: number;
  q?: number;
  speed?: number;
  pole?: "N" | "S";
  motion?: "in" | "out";
  n1?: number;
  n2?: number;
  u1?: number;
  unknown?: string;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean };
  alt?: string;
};

/**
 * Electric power (lib/figures/power.ts): a lamp on a source (P = UI, W = Pt) or an energy meter's two readings
 * (kW·h) and what the energy costs. `unknown`: "P", "I", "U", "R", "W", "cost".
 */
export type PowerFigure = {
  v: 1;
  kind: "power";
  setup: "lamp" | "meter";
  u?: number;
  i?: number;
  t?: number;
  before?: number;
  after?: number;
  price?: number;
  unknown?: string;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean };
  alt?: string;
};

/**
 * Sound (lib/figures/sound.ts): an echo from a wall `distance` m away heard after `time` s (s = vt/2), or two sound
 * waves side by side (louder: larger amplitude; higher: higher frequency). `unknown`: "s", "t", "v".
 */
export type SoundFigure = {
  v: 1;
  kind: "sound";
  setup: "echo" | "compare";
  distance?: number;
  time?: number;
  speed?: number;
  waves?: { amplitude: number; frequency: number }[];
  unknown?: string;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean };
  alt?: string;
};

/**
 * Heat transfer (lib/figures/heat.ts): conduction, convection or radiation as books picture them, or a calorimeter
 * where a hot and a cold body come to one temperature (c₁m₁(t₁ − t) = c₂m₂(t − t₂)). Masses kg, c in J/(kg·°C).
 * `unknown`: "t" (the final temperature), "Q", "m1", "c1".
 */
export type HeatFigure = {
  v: 1;
  kind: "heat";
  setup: "conduction" | "convection" | "radiation" | "calorimeter";
  bodies?: { m: number; c: number; t: number }[];
  unknown?: string;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean };
  alt?: string;
};

/**
 * Vectors (lib/figures/vectors.ts): two forces (or velocities) from one point added by the parallelogram or the
 * triangle rule, or one split into components, or a boat crossing a river. Sizes and angles (° from the x axis).
 * `unknown`: "R" (the resultant's size), "angle", "x", "y".
 */
export type VectorsFigure = {
  v: 1;
  kind: "vectors";
  setup: "add" | "components" | "river";
  vectors?: { size: number; angle: number }[];
  rule?: "parallelogram" | "triangle";
  quantity?: "F" | "v";
  unknown?: string;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean; grid?: boolean };
  alt?: string;
};

/**
 * The solar system (lib/figures/solar.ts): the planets on their orbits, in
 * order (distances to a log scale), or their sizes side by side to true
 * scale. One planet can be marked "?" (which is it?), and the planets named
 * or numbered.
 */
export type SolarFigure = {
  v: 1;
  kind: "solar";
  view: "orbits" | "sizes";
  labels?: "names" | "numbers";
  /** The planet (1–8 from the Sun) marked "?" for the student to name. */
  mark?: number;
  lang?: "az" | "ru" | "en";
  alt?: string;
};

/**
 * The Moon (lib/figures/moon.ts): its eight positions round the Earth, lit on
 * the side facing the Sun, with how each looks from the Earth; or an eclipse,
 * the umbra and penumbra drawn.
 */
export type MoonFigure = {
  v: 1;
  kind: "moon";
  setup: "phases" | "eclipse";
  /** Which eclipse. */
  eclipse?: "solar" | "lunar";
  /** The position (1 new moon … 8) whose look is asked: drawn "?". */
  mark?: number;
  /** Show the phases as seen from the Earth (an outer ring). */
  seen?: boolean;
  /** The eclipse's name left off: "which eclipse is it?". */
  ask?: boolean;
  lang?: "az" | "ru" | "en";
  alt?: string;
};

/**
 * The Earth and the Sun (lib/figures/earth.ts): the seasons (the Earth at the
 * solstices and equinoxes, its axis tilted 23.5°); day and night on a date at
 * a latitude (cos H = −tg φ·tg δ); or time zones (15° of longitude an hour).
 */
export type EarthFigure = {
  v: 1;
  kind: "earth";
  setup: "seasons" | "daynight" | "zones";
  /** Seasons: the position (1 June, 2 September, 3 December, 4 March) marked "?". */
  mark?: number;
  /** Day and night: the date. */
  date?: "june" | "december" | "equinox";
  /** Day and night: the latitude, degrees (+ north). */
  lat?: number;
  /** Time zones: the two places' longitudes (+ east), their names, A's time in hours (13.5 = 13:30). */
  lonA?: number;
  lonB?: number;
  nameA?: string;
  nameB?: string;
  time?: number;
  /** Time zones: local (solar) time, or each zone's whole hours. */
  rule?: "local" | "zone";
  unknown?: string;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean };
  alt?: string;
};

/**
 * The sky (lib/figures/sky.ts): the Big and Little Dippers and Cassiopeia
 * round Polaris (the pointers drawn); star trails round the pole (15° an
 * hour); or the celestial sphere, a star's daily path and its culmination
 * (h = 90° − φ + δ).
 */
export type SkyFigure = {
  v: 1;
  kind: "sky";
  setup: "dipper" | "trails" | "sphere";
  /** Dipper: how far the sky has turned from the Dipper above the pole, degrees. */
  turn?: number;
  /** Dipper: Polaris drawn "?" (which star?). */
  ask?: boolean;
  /** Trails: the hours the camera was open. */
  hours?: number;
  /** Sphere: the latitude φ and the star's declination δ, degrees. */
  lat?: number;
  dec?: number;
  unknown?: string;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean; names?: boolean };
  alt?: string;
};

/**
 * Kepler's laws (lib/figures/kepler.ts): an orbit with the Sun at a focus
 * (perihelion, aphelion, a, e); equal areas in equal times; or the third law,
 * T² / a³ the same for two bodies round one star.
 */
export type KeplerFigure = {
  v: 1;
  kind: "kepler";
  setup: "orbit" | "areas" | "third";
  /** Orbit: perihelion and aphelion distances, in `unit`. */
  rp?: number;
  ra?: number;
  unit?: "au" | "mkm";
  /** Areas: the eccentricity drawn. */
  e?: number;
  /** Third law: two bodies, a in AU and T in years. */
  a1?: number;
  t1?: number;
  a2?: number;
  t2?: number;
  names?: string[];
  unknown?: string;
  lang?: "az" | "ru" | "en";
  show?: { values?: boolean };
  alt?: string;
};

export type Figure = SolarFigure | MoonFigure | EarthFigure | SkyFigure | KeplerFigure | EmForceFigure | PowerFigure | SoundFigure | HeatFigure | VectorsFigure | InstrumentFigure | AtomModelFigure | OscillationFigure | NucleusFigure | CollisionFigure | CircularFigure | BuoyancyFigure | GasFigure | ChargesFigure | PressureFigure | OhmFigure | EnergyFigure | MagnetFigure | WaveFigure | HeatingFigure | OpticsFigure | MachineFigure | ProjectileFigure | MotionFigure | GraphFigure | SolidFigure | ShapeFigure | ImageFigure | ConstructionFigure | ChartFigure | CircuitFigure | MapFigure | FractionFigure | StatsFigure | MusicFigure | VennFigure | DiagramFigure | PeriodicFigure | AtomFigure | MoleculeFigure | SolubilityFigure | ActivityFigure | PhFigure;

/** A choice's caption that only numbers its figure ("I", "II"…): beside the letter, it would only repeat it. */
export const isNeutralCaption = (text: string) => /^\s*[IVX]+\s*$/.test(text);

/** What a renderer returns: an SVG document and its intrinsic size. */
export type Rendered = { svg: string; width: number; height: number };
