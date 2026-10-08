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

export type Figure = GraphFigure | SolidFigure;

/** What a renderer returns: an SVG document and its intrinsic size. */
export type Rendered = { svg: string; width: number; height: number };
