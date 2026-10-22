/**
 * Small drawings for the editors' choices — what each kind of figure, side
 * of shading or shape looks like — so a teacher picks by picture, not by a
 * word. Stroke in the current colour: they follow the button's state.
 */

import { GLYPHS, type GlyphName } from "@/lib/figures/musicGlyphs";

const Svg = ({ children, size = 24 }: { children: React.ReactNode; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    {children}
  </svg>
);

const BELL = "M2 20C6 20 7 5 12 5S18 20 22 20";

export const KindIcon = {
  histogram: () => (
    <Svg>
      <path d="M3 20H21M5 20V13H9V8H13V11H17V16H19V20" />
    </Svg>
  ),
  box: () => (
    <Svg>
      <path d="M3 12H7M17 12H21M3 9V15M21 9V15" />
      <rect x="7" y="8" width="10" height="8" rx="1" />
      <path d="M11 8V16" />
    </Svg>
  ),
  dot: () => (
    <Svg>
      <path d="M3 20H21" />
      {[[6, 17], [12, 17], [12, 12], [12, 7], [18, 17], [18, 12]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="1.8" fill="currentColor" />
      ))}
    </Svg>
  ),
  stem: () => (
    <Svg>
      <path d="M9 4V20M4 7H6M4 12H6M4 17H6M12 7H20M12 12H17M12 17H19" />
    </Svg>
  ),
  pie: () => (
    <Svg>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3V12L19.5 17" />
    </Svg>
  ),
  scatter: () => (
    <Svg>
      <path d="M3 3V21H21" />
      {[[7, 16], [10, 12], [13, 14], [16, 8], [19, 6]].map(([x, y]) => (
        <circle key={`${x}${y}`} cx={x} cy={y} r="1.6" fill="currentColor" />
      ))}
    </Svg>
  ),
  normal: () => (
    <Svg>
      <path d={BELL} />
    </Svg>
  ),
  skew: () => (
    <Svg>
      <path d="M2 20C4 20 5 5 8 5S13 15 22 19" />
    </Svg>
  ),
  more: () => (
    <Svg>
      <circle cx="6" cy="12" r="1.4" fill="currentColor" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" />
      <circle cx="18" cy="12" r="1.4" fill="currentColor" />
    </Svg>
  ),
  bar: () => (
    <Svg>
      <path d="M3 20H21M5 20V11H8V20M10 20V6H13V20M15 20V14H18V20" />
    </Svg>
  ),
  line: () => (
    <Svg>
      <path d="M3 18L8 11L13 14L20 5" />
      <circle cx="8" cy="11" r="1.6" fill="currentColor" />
      <circle cx="13" cy="14" r="1.6" fill="currentColor" />
    </Svg>
  ),
};

/** Shading of a curve: none, between, left, right, both tails — the curve with that part filled. */
export function ShadeIcon({ mode }: { mode: "none" | "between" | "left" | "right" | "tails" | "points" }) {
  const fill = {
    none: "",
    between: "M9 20V8.5C10 5.5 14 5.5 15 8.5V20Z",
    left: "M2 20C5 20 6.5 13 8 9V20Z",
    right: "M16 9C17.5 13 19 20 22 20H16Z",
    tails: "M2 20C4 20 5 16 6 13V20ZM18 13C19 16 20 20 22 20H18Z",
    points: "",
  }[mode];
  return (
    <Svg>
      {fill && <path d={fill} fill="currentColor" fillOpacity={0.5} stroke="none" />}
      <path d={BELL} />
    </Svg>
  );
}

/** Shading of a bar chart: one k, up to a, from a, a to b. */
export function BarShadeIcon({ mode }: { mode: "none" | "points" | "left" | "right" | "between" }) {
  const on: number[] = ({ none: [], points: [2], left: [0, 1, 2], right: [2, 3, 4], between: [1, 2, 3] } as Record<string, number[]>)[mode];
  const hs = [6, 11, 15, 10, 5];
  return (
    <Svg>
      <path d="M2 21H22" />
      {hs.map((h, i) => (
        <rect key={i} x={3 + i * 4} y={21 - h} width="3" height={h} rx="0.5" fill={on.includes(i) ? "currentColor" : "none"} fillOpacity={on.includes(i) ? 0.45 : 0} />
      ))}
    </Svg>
  );
}

/** A distribution's shape. */
export function ShapeIcon({ shape }: { shape: "right" | "left" | "symmetric" | "bimodal" | "uniform" }) {
  const d = {
    right: "M2 20C4 20 5 5 8 5S13 15 22 19",
    left: "M22 20C20 20 19 5 16 5S11 15 2 19",
    symmetric: BELL,
    bimodal: "M2 20C4 20 5 6 7.5 6S10.5 14 12 14S14 6 16.5 6S20 20 22 20",
    uniform: "M3 20V8H21V20",
  }[shape];
  return (
    <Svg>
      <path d={d} />
    </Svg>
  );
}

/** Histogram family: bars, the polygon through them, the cumulative curve. */
export function ClassPlotIcon({ plot }: { plot: "histogram" | "polygon" | "ogive" }) {
  if (plot === "histogram") return KindIcon.histogram();
  return (
    <Svg>
      <path d="M3 20H21" />
      {plot === "polygon" ? <path d="M3 20L7 13L11 7L15 11L19 15L21 20" /> : <path d="M3 19C9 19 9 6 21 5" />}
    </Svg>
  );
}

/** The kinds of figure, for the "+ Fiqur" picker: what each one draws. */
export const FigureKindIcon: Record<string, () => React.ReactElement> = {
  // A DNA double helix: biology's own picture.
  biology: () => (
    <Svg>
      <path d="M7 2.5C7 8 17 8 17 12S7 16 7 21.5" />
      <path d="M17 2.5C17 8 7 8 7 12S17 16 17 21.5" />
      <path d="M8.6 5.2H15.4M10.3 8.4H13.7M10.3 15.6H13.7M8.6 18.8H15.4" strokeWidth={1.3} />
    </Svg>
  ),
  // A ringed planet and a star: astronomy.
  astronomy: () => (
    <Svg>
      <circle cx="11" cy="13" r="5.5" />
      <path d="M3.4 16.6C1.6 18.6 2.4 19.8 5.6 19.1C9.6 18.2 16.2 14.4 18.6 11C20.2 8.7 19.4 7.6 16.6 8.3" />
      <path d="M19 2.5V5.5M17.5 4H20.5" strokeWidth={1.4} />
    </Svg>
  ),
  // A conical flask with a liquid and bubbles: chemistry.
  chemistry: () => (
    <Svg>
      <path d="M9.5 3H14.5M10.3 3V9.5L4.6 19.2C4 20.3 4.8 21.5 6 21.5H18C19.2 21.5 20 20.3 19.4 19.2L13.7 9.5V3" />
      <path d="M6.8 15.5H17.2L19.4 19.2C20 20.3 19.2 21.5 18 21.5H6C4.8 21.5 4 20.3 4.6 19.2Z" fill="currentColor" fillOpacity={0.3} stroke="none" />
      <circle cx="10.5" cy="12.6" r="0.9" fill="currentColor" stroke="none" />
      <circle cx="13.2" cy="11" r="0.7" fill="currentColor" stroke="none" />
    </Svg>
  ),
  venn: () => (
    <Svg>
      <ellipse cx="9" cy="12" rx="6.5" ry="5.5" />
      <ellipse cx="15" cy="12" rx="6.5" ry="5.5" />
      <path d="M12 7.6C13.4 8.7 14 10.3 14 12S13.4 15.3 12 16.4C10.6 15.3 10 13.7 10 12S10.6 8.7 12 7.6Z" fill="currentColor" fillOpacity={0.35} stroke="none" />
    </Svg>
  ),
  music: () => (
    <Svg>
      <path d="M2 7H22M2 10.5H22M2 14H22M2 17.5H22" strokeWidth={0.9} />
      <G name="gClef" x={4.6} y={14.6} k={2.4} />
      <G name="noteheadBlack" x={13.5} y={12.25} k={3.5} />
      <path d="M17.55 12V3.5" strokeWidth={1.2} />
    </Svg>
  ),
  graph: () => (
    <Svg>
      <path d="M3 12H21M12 3V21" strokeWidth={1.3} />
      <path d="M5 4C8 18 16 18 19 4" />
    </Svg>
  ),
  solid: () => (
    <Svg>
      <ellipse cx="12" cy="6" rx="7" ry="2.5" />
      <path d="M5 6V18C5 19.4 8.1 20.5 12 20.5S19 19.4 19 18V6" />
    </Svg>
  ),
  shape: () => (
    <Svg>
      <path d="M4 19L12 5L20 19Z" />
    </Svg>
  ),
  construction: () => (
    <Svg>
      <circle cx="10" cy="13" r="6" />
      <path d="M4 20L20 4M16 4H20V8" />
    </Svg>
  ),
  chart: () => KindIcon.bar(),
  stats: () => KindIcon.box(),
  fraction: () => (
    <Svg>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5V20.5M12 12H20.5" />
      <path d="M12 3.5A8.5 8.5 0 0 1 20.5 12H12Z" fill="currentColor" fillOpacity={0.45} stroke="none" />
    </Svg>
  ),
  circuit: () => (
    <Svg>
      <path d="M3 8V18H21V8H15M9 8H3M9 5V11M11 6.5V9.5" />
      <path d="M13 8H15M9 8H9.5" />
      <rect x="9.5" y="15.5" width="5" height="5" rx="0.5" fill="var(--color-surface, #fff)" />
    </Svg>
  ),
  physics: () => (
    <Svg>
      <path d="M3 20H21L3 9Z" />
      <rect x="8" y="9" width="4" height="4" transform="rotate(31 10 11)" />
      <path d="M10 11L16 7.5M14.5 6.6L16 7.5L15.2 9" />
    </Svg>
  ),
  map: () => (
    <Svg>
      <path d="M3 6L9 4L15 6L21 4V18L15 20L9 18L3 20Z" />
      <path d="M9 4V18M15 6V20" />
    </Svg>
  ),
  image: () => (
    <Svg>
      <rect x="3" y="4" width="18" height="16" rx="2" />
      <circle cx="9" cy="10" r="1.8" />
      <path d="M21 16L15.5 11L6 20" />
    </Svg>
  ),
};

/** Plane shapes, for the shape editor. */
export const PlaneIcon: Record<string, () => React.ReactElement> = {
  triangle: () => (<Svg><path d="M3 19L10 5L21 19Z" /></Svg>),
  right_triangle: () => (<Svg><path d="M4 4V20H20Z" /><path d="M4 16H8V20" strokeWidth={1.2} /></Svg>),
  circle: () => (<Svg><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="1" fill="currentColor" /></Svg>),
  rectangle: () => (<Svg><rect x="3" y="7" width="18" height="10" rx="0.5" /></Svg>),
  square: () => (<Svg><rect x="5" y="5" width="14" height="14" rx="0.5" /></Svg>),
  parallelogram: () => (<Svg><path d="M7 6H21L17 18H3Z" /></Svg>),
  trapezoid: () => (<Svg><path d="M8 6H16L21 18H3Z" /></Svg>),
  polygon: () => (<Svg><path d="M12 3L21 9.5L17.5 20H6.5L3 9.5Z" /></Svg>),
};

/** Solids, for the solid editor: hidden edges dashed, as the books draw them. */
export const SolidIcon: Record<string, () => React.ReactElement> = {
  cube: () => (<Svg><path d="M4 8H15V19H4ZM4 8L9 4H20V15L15 19M15 8L20 4" /></Svg>),
  cuboid: () => (<Svg><path d="M2 10H16V19H2ZM2 10L7 6H22V15L16 19M16 10L22 6" /></Svg>),
  cylinder: () => FigureKindIcon.solid(),
  cone: () => (<Svg><path d="M12 3L4.5 18M12 3L19.5 18" /><ellipse cx="12" cy="18" rx="7.5" ry="2.5" /></Svg>),
  sphere: () => (<Svg><circle cx="12" cy="12" r="8.5" /><ellipse cx="12" cy="12" rx="8.5" ry="2.8" strokeDasharray="2 2" /></Svg>),
  hemisphere: () => (<Svg><path d="M3.5 12A8.5 8.5 0 0 0 20.5 12" /><ellipse cx="12" cy="12" rx="8.5" ry="2.8" /></Svg>),
  pyramid4: () => (<Svg><path d="M12 3L3 16L9 20L20 16ZM12 3L9 20" /><path d="M3 16L14 13L20 16M12 3L14 13" strokeDasharray="2 2" /></Svg>),
  pyramid3: () => (<Svg><path d="M12 3L3 18L20 17ZM12 3L13 20L3 18M13 20L20 17" /></Svg>),
  // Lying on its side with a triangle in front: reads as a triangular prism at a glance (hidden edges left out at this size).
  prism3: () => (<Svg><path d="M2 20H13L7.5 10.5ZM7.5 10.5L15.5 5.5L21 15L13 20" /></Svg>),
  frustum: () => (<Svg><ellipse cx="12" cy="6" rx="4.5" ry="1.6" /><path d="M7.5 6L4 18M16.5 6L20 18" /><ellipse cx="12" cy="18" rx="8" ry="2.5" /></Svg>),
};

/** Fraction pictures: a strip or a circle in equal parts. */
export const FractionIcon: Record<"bar" | "circle", () => React.ReactElement> = {
  bar: () => (<Svg><rect x="2" y="8" width="20" height="8" /><path d="M7 8V16M12 8V16M17 8V16" /><rect x="2" y="8" width="10" height="8" fill="currentColor" fillOpacity={0.45} stroke="none" /></Svg>),
  circle: () => FigureKindIcon.fraction(),
};

/** Physics scenes. */
export const SceneIcon: Record<"incline" | "floor" | "hanging" | "lens" | "mirror", () => React.ReactElement> = {
  incline: () => FigureKindIcon.physics(),
  floor: () => (<Svg><path d="M2 18H22" /><path d="M4 21L6 18M9 21L11 18M14 21L16 18M19 21L21 18" strokeWidth={1.2} /><rect x="8" y="10" width="7" height="8" /><path d="M15 14H21M19 12L21 14L19 16" /></Svg>),
  hanging: () => (<Svg><path d="M4 3H20" /><path d="M6 1L8 3M11 1L13 3M16 1L18 3" strokeWidth={1.2} /><path d="M12 3V11" /><rect x="8.5" y="11" width="7" height="7" /></Svg>),
  lens: () => (<Svg><path d="M2 12H22" strokeWidth={1.2} /><path d="M12 3C14.5 7 14.5 17 12 21C9.5 17 9.5 7 12 3Z" /></Svg>),
  mirror: () => (<Svg><path d="M14 3V21" strokeWidth={2.4} /><path d="M17 5L15 7M17 10L15 12M17 15L15 17M17 20L15 22" strokeWidth={1.2} /><path d="M4 16L11 9" /><path d="M3 18V14" /></Svg>),
};

/** A converging (convex) or diverging (concave) lens. */
export function LensIcon({ kind }: { kind: "converging" | "diverging" }) {
  return (
    <Svg>
      {kind === "converging" ? <path d="M12 3C15 7 15 17 12 21C9 17 9 7 12 3Z" /> : <path d="M8 3H16C13.5 7 13.5 17 16 21H8C10.5 17 10.5 7 8 3Z" />}
    </Svg>
  );
}

/** Construction tools and their groups: the figure each one makes, its new part in the current colour. */
const Dot = ({ x, y }: { x: number; y: number }) => <circle cx={x} cy={y} r="1.7" fill="currentColor" stroke="none" />;
const TRI = "M4 19L12 5L20 19Z";
export const ToolIcon: Record<string, () => React.ReactElement> = {
  move: () => (<Svg><path d="M5 3L5 18L9 14L12 20L14.5 19L11.5 13H17Z" /></Svg>),
  // Groups
  g_shapes: () => (<Svg><path d="M3 20L9 8L15 20Z" /><circle cx="17" cy="8" r="4" /></Svg>),
  g_point: () => (<Svg><Dot x={12} y={12} /><path d="M7 12H9M15 12H17M12 7V9M12 15V17" strokeWidth={1.2} /></Svg>),
  g_line: () => (<Svg><path d="M3 19L21 5" /><Dot x={7} y={16} /><Dot x={17} y={8} /></Svg>),
  g_circle: () => (<Svg><circle cx="12" cy="12" r="8" /><Dot x={12} y={12} /></Svg>),
  g_triangle: () => (<Svg><path d={TRI} /><path d="M12 5V19" strokeDasharray="2 2" /></Svg>),
  g_mark: () => (<Svg><path d="M4 18H20M4 18L14 6" /><path d="M9 18A5 5 0 0 0 7.2 14.3" /><path d="M11 10.5L13 12.5" /></Svg>),
  g_physics: () => (<Svg><rect x="5" y="9" width="8" height="8" /><path d="M9 13H20M17 10L20 13L17 16" /></Svg>),
  // Points
  point: () => (<Svg><circle cx="12" cy="12" r="2.6" fill="currentColor" /></Svg>),
  midpoint: () => (<Svg><path d="M3 12H21" strokeWidth={1.2} /><Dot x={3} y={12} /><Dot x={21} y={12} /><circle cx="12" cy="12" r="2.4" fill="currentColor" /></Svg>),
  intersection: () => (<Svg><path d="M3 5L21 19M3 19L21 5" strokeWidth={1.2} /><circle cx="12" cy="12" r="2.4" fill="currentColor" /></Svg>),
  foot: () => (<Svg><path d="M3 19H21" strokeWidth={1.2} /><path d="M12 4V19" strokeDasharray="2 2" /><Dot x={12} y={4} /><circle cx="12" cy="19" r="2.4" fill="currentColor" /></Svg>),
  reflection: () => (<Svg><path d="M12 3V21" strokeWidth={1.2} /><Dot x={6} y={9} /><circle cx="18" cy="9" r="2.4" fill="currentColor" /><path d="M7.5 9H16" strokeDasharray="2 2" /></Svg>),
  // Lines
  segment: () => (<Svg><path d="M5 18L19 6" /><Dot x={5} y={18} /><Dot x={19} y={6} /></Svg>),
  line: () => (<Svg><path d="M2 20L22 4" /><Dot x={8} y={15} /><Dot x={16} y={9} /></Svg>),
  ray: () => (<Svg><path d="M5 18L22 4" /><Dot x={5} y={18} /></Svg>),
  perpendicular: () => (<Svg><path d="M3 18H21M12 18V4" /><path d="M12 14H16V18" strokeWidth={1.2} /></Svg>),
  parallel: () => (<Svg><path d="M3 9L21 5M3 19L21 15" /></Svg>),
  bisector: () => (<Svg><path d="M4 19H21M4 19L16 4" /><path d="M4 19L21 11" strokeDasharray="2 2" /></Svg>),
  perp_bisector: () => (<Svg><path d="M4 16H20" /><Dot x={4} y={16} /><Dot x={20} y={16} /><path d="M12 3V21" strokeDasharray="2 2" /></Svg>),
  tangent: () => (<Svg><circle cx="11" cy="13" r="6" /><path d="M2 7L22 7" /><Dot x={11} y={7} /></Svg>),
  polygon: () => (<Svg><path d="M5 18L4 9L11 4L19 8L18 17Z" /></Svg>),
  // Circles
  circle: () => (<Svg><circle cx="12" cy="12" r="8" /><Dot x={12} y={12} /><path d="M12 12H20" strokeWidth={1.2} /></Svg>),
  circle_pt: () => (<Svg><circle cx="12" cy="12" r="8" /><Dot x={12} y={12} /><Dot x={17.6} y={6.4} /></Svg>),
  circumcircle: () => (<Svg><circle cx="12" cy="12" r="9" /><path d="M5 16.5L12 3L19.5 15Z" strokeWidth={1.3} /></Svg>),
  incircle: () => (<Svg><path d={TRI} strokeWidth={1.3} /><circle cx="12" cy="14.3" r="4.4" /></Svg>),
  // Triangle elements
  bisector_seg: () => (<Svg><path d={TRI} strokeWidth={1.3} /><path d="M4 19L15.7 11.5" /></Svg>),
  median_seg: () => (<Svg><path d={TRI} strokeWidth={1.3} /><path d="M4 19L16 12" /><Dot x={16} y={12} /></Svg>),
  altitude_seg: () => (<Svg><path d={TRI} strokeWidth={1.3} /><path d="M12 5V19" /><path d="M12 16H14.5V19" strokeWidth={1} /></Svg>),
  centroid: () => (<Svg><path d={TRI} strokeWidth={1.3} /><path d="M4 19L16 12M20 19L8 12M12 5V19" strokeWidth={0.9} strokeDasharray="1.5 1.5" /><circle cx="12" cy="14.3" r="2" fill="currentColor" /></Svg>),
  orthocenter: () => (<Svg><path d="M4 19L9 5L20 19Z" strokeWidth={1.3} /><path d="M9 5V19M4 19L15 9" strokeWidth={0.9} strokeDasharray="1.5 1.5" /><circle cx="9" cy="13" r="2" fill="currentColor" /></Svg>),
  incenter: () => (<Svg><path d={TRI} strokeWidth={1.3} /><circle cx="12" cy="14.3" r="4.4" strokeWidth={0.9} strokeDasharray="1.5 1.5" /><circle cx="12" cy="14.3" r="2" fill="currentColor" /></Svg>),
  circumcenter: () => (<Svg><circle cx="12" cy="12" r="9" strokeWidth={0.9} strokeDasharray="1.5 1.5" /><path d="M5 16.5L12 3L19.5 15Z" strokeWidth={1.3} /><circle cx="12" cy="12" r="2" fill="currentColor" /></Svg>),
  // Marks
  ticks: () => (<Svg><path d="M3 12H21" /><path d="M10 8L10 16M14 8L14 16" /></Svg>),
  angle_mark: () => (<Svg><path d="M4 19H21M4 19L15 5" /><path d="M11 19A7 7 0 0 0 8.4 13.4" /></Svg>),
  right_mark: () => (<Svg><path d="M4 20H21M4 20V3" /><path d="M4 14H10V20" /></Svg>),
  // Physics
  vector: () => (<Svg><path d="M4 18L19 6M14 6H19V11" /></Svg>),
  body: () => (<Svg><rect x="6" y="7" width="12" height="10" /><path d="M3 17H21" /></Svg>),
  ball: () => (<Svg><circle cx="12" cy="11" r="6" /><path d="M3 17H21" /></Svg>),
  incline: () => (<Svg><path d="M3 19H21V6Z" /><path d="M8 19A5 5 0 0 0 7.6 17" /></Svg>),
  ground: () => (<Svg><path d="M2 12H22" /><path d="M4 16L6 12M9 16L11 12M14 16L16 12M19 16L21 12" strokeWidth={1.2} /></Svg>),
  lens: () => SceneIcon.lens(),
  mirror: () => SceneIcon.mirror(),
};

/** Map styles: coloured countries, bare outlines, the relief. */
export const MapStyleIcon: Record<"political" | "blank" | "physical", () => React.ReactElement> = {
  political: () => (<Svg><path d="M3 6L9 4L15 6L21 4V18L15 20L9 18L3 20Z" /><path d="M9 4V18L3 20Z" fill="currentColor" fillOpacity={0.25} stroke="none" /><path d="M15 6L21 4V18L15 20Z" fill="currentColor" fillOpacity={0.45} stroke="none" /><path d="M9 4V18M15 6V20" /></Svg>),
  blank: () => FigureKindIcon.map(),
  physical: () => (<Svg><path d="M2 19L8 9L12 15L15 11L22 19Z" /><path d="M6.5 11.5L8 9L9.5 11.5" strokeWidth={1.2} /></Svg>),
};

/** A Bravura symbol (lib/figures/musicGlyphs.ts) at (x, y) in the 24-unit box, one stave space = `k` units. */
const G = ({ name, x, y, k = 4 }: { name: GlyphName; x: number; y: number; k?: number }) => (
  <path d={GLYPHS[name].d} transform={`translate(${x} ${y}) scale(${k})`} fill="currentColor" stroke="none" />
);
/** A note of a value: head, stem, flags — as it looks on the stave. */
const NoteIcon = ({ d }: { d: "w" | "h" | "q" | "e" | "s" }) => (
  <Svg>
    <G name={d === "w" ? "noteheadWhole" : d === "h" ? "noteheadHalf" : "noteheadBlack"} x={d === "w" ? 5 : 5.6} y={d === "w" ? 12 : 18.2} k={d === "w" ? 8.4 : 5.4} />
    {d !== "w" && <path d="M11.6 17.6V2.6" strokeWidth={1.3} />}
    {d === "e" && <G name="flag8thUp" x={11} y={2.6} k={4} />}
    {d === "s" && <G name="flag16thUp" x={11} y={2.6} k={4} />}
  </Svg>
);
/** Music: the three views, clefs, note values, signs. */
export const MusicIcon: Record<string, () => React.ReactElement> = {
  stave: () => (
    <Svg>
      <path d="M2 7H22M2 10.5H22M2 14H22M2 17.5H22" strokeWidth={1} />
      <G name="noteheadBlack" x={13} y={12.25} k={3.5} />
      <path d="M17.05 12V3" strokeWidth={1.2} />
    </Svg>
  ),
  piano: () => (
    <Svg>
      <rect x="2.5" y="4" width="19" height="16" rx="1.5" strokeWidth={1.4} />
      <path d="M7.25 4V20M12 4V20M16.75 4V20" strokeWidth={1.2} />
      <path d="M5.6 4H8.9V13H5.6ZM10.4 4H13.6V13H10.4ZM15.1 4H18.4V13H15.1Z" fill="currentColor" strokeWidth={0} />
    </Svg>
  ),
  guitar: () => (
    <Svg>
      <path d="M5 4.5H19" strokeWidth={2.6} />
      <path d="M5 9H19M5 13.5H19M5 18H19" strokeWidth={1} />
      <path d="M5 4.5V20M7.8 4.5V20M10.6 4.5V20M13.4 4.5V20M16.2 4.5V20M19 4.5V20" strokeWidth={1} />
      <circle cx="10.6" cy="11.2" r="1.9" fill="currentColor" stroke="none" />
      <circle cx="16.2" cy="6.8" r="1.9" fill="currentColor" stroke="none" />
    </Svg>
  ),
  treble: () => (
    <Svg>
      <G name="gClef" x={8.3} y={15.6} k={2.6} />
    </Svg>
  ),
  bass: () => (
    <Svg>
      <G name="fClef" x={5.8} y={8.5} k={3.6} />
    </Svg>
  ),
  w: () => <NoteIcon d="w" />,
  h: () => <NoteIcon d="h" />,
  q: () => <NoteIcon d="q" />,
  e: () => <NoteIcon d="e" />,
  s: () => <NoteIcon d="s" />,
  rest: () => (
    <Svg>
      <G name="restQuarter" x={8.8} y={12} k={6.2} />
    </Svg>
  ),
  dot: () => (
    <Svg>
      <G name="noteheadBlack" x={3.5} y={13} k={5.4} />
      <circle cx="17.5" cy="13" r="2" fill="currentColor" stroke="none" />
    </Svg>
  ),
  sharp: () => (
    <Svg>
      <G name="accidentalSharp" x={9} y={12} k={5.6} />
    </Svg>
  ),
  flat: () => (
    <Svg>
      <G name="accidentalFlat" x={9.4} y={15.5} k={5.6} />
    </Svg>
  ),
  natural: () => (
    <Svg>
      <G name="accidentalNatural" x={10} y={12} k={5.6} />
    </Svg>
  ),
  bar: () => (
    <Svg>
      <path d="M2 7H22M2 10.5H22M2 14H22M2 17.5H22" strokeWidth={1} />
      <path d="M12 7V17.5" strokeWidth={2} />
    </Svg>
  ),
  slot: () => (
    <Svg>
      <rect x="6" y="3.5" width="12" height="17" rx="2.5" strokeDasharray="2.5 2" strokeWidth={1.5} />
      <path d="M10 9.5C10 7 14 7 14 9.5C14 11.5 12 11.5 12 13.5" strokeWidth={1.6} />
      <circle cx="12" cy="16.6" r="0.9" fill="currentColor" stroke="none" />
    </Svg>
  ),
};

/** Venn diagrams: two or three sets, long ovals or circles. */
export const VennIcon: Record<string, () => React.ReactElement> = {
  two: () => (
    <Svg>
      <ellipse cx="9" cy="12" rx="6.5" ry="5.5" />
      <ellipse cx="15" cy="12" rx="6.5" ry="5.5" />
    </Svg>
  ),
  three: () => (
    <Svg>
      <circle cx="9" cy="9.5" r="5" />
      <circle cx="15" cy="9.5" r="5" />
      <circle cx="12" cy="15" r="5" />
    </Svg>
  ),
  oval: () => (
    <Svg>
      <ellipse cx="8.5" cy="12" rx="7" ry="4.6" />
      <ellipse cx="15.5" cy="12" rx="7" ry="4.6" />
    </Svg>
  ),
  circle: () => (
    <Svg>
      <circle cx="9" cy="12" r="6" />
      <circle cx="15" cy="12" r="6" />
    </Svg>
  ),
};
