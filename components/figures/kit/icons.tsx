/**
 * Small drawings for the editors' choices — what each kind of figure, side
 * of shading or shape looks like — so a teacher picks by picture, not by a
 * word. Stroke in the current colour: they follow the button's state.
 */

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
  prism3: () => (<Svg><path d="M4 8L11 4L18 8L11 11ZM4 8V19L11 22V11M18 8V19L11 22" /></Svg>),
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
