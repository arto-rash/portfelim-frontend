/**
 * A question's figure, as stored (mirrors backend App\Support\FigureSpec,
 * which cleans whatever is saved). Drawn by render.ts — inline on the web,
 * as a PNG for PDF and Word (app/api/figure).
 */

export type GraphFunction = { expr: string; label?: string; dashed?: boolean; domain?: [number, number] };
export type GraphPoint = { x: number; y: number; label?: string };
export type GraphLine = { axis: "x" | "y"; at: number; label?: string };
export type GraphView = { xmin: number; xmax: number; ymin: number; ymax: number };

export type GraphFigure = {
  v: 1;
  kind: "graph";
  functions?: GraphFunction[];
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

export type Figure = GraphFigure | SolidFigure | ShapeFigure | ImageFigure;

/** A choice's caption that only numbers its figure ("I", "II"…): beside the letter, it would only repeat it. */
export const isNeutralCaption = (text: string) => /^\s*[IVX]+\s*$/.test(text);

/** What a renderer returns: an SVG document and its intrinsic size. */
export type Rendered = { svg: string; width: number; height: number };
