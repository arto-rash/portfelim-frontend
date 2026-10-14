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
