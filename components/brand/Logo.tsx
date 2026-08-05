/**
 * The Jabish mark — spectacles and a moustache, after the "Bizim Cəbiş
 * müəllim" (1969) poster. 64-unit grid, from jabish-logo-assets/.
 *
 * One colour, always. The brand rule is that the wire and the moustache are a
 * single ink and the lenses are never filled, so there is no knockout here —
 * unlike the previous mark, this needs no second colour to match its ground.
 *
 * Three builds of the same geometry, picked by rendered size. Stroke weight is
 * the only real difference: a 1.9-unit wire that reads well at 40px disappears
 * at 16px, which is what the heavier builds exist to fix.
 *
 *   primary  sw 1.9   >=28px   the identity; use it wherever it fits
 *   tile     sw 2.6   20-32px  app icons, tight headers
 *   favicon  sw 4.4   16-48px  only — temple stubs dropped, they turn to mush
 *
 * Colours are literals rather than brand tokens. --brand-600 resolves to the
 * same violet today, but the token tracks the UI palette while the mark's
 * colour is fixed by the brand; binding them would let a palette change
 * silently recolour the logo.
 */

const TONES = {
  /** Primary. On white and other light grounds. */
  violet: "#4F36DD",
  /** Reversed, for violet and ink grounds. */
  white: "#FFFFFF",
  /** One-colour print, and anywhere colour would compete. */
  ink: "#0F1121",
} as const;

type Tone = keyof typeof TONES;
type Build = "primary" | "tile" | "favicon";

const BUILDS = {
  primary: {
    lensCx: 17,
    lensR: 10,
    stroke: 1.9,
    bridge: "M26.7 18 C29.5 15.8, 34.5 15.8, 37.3 18",
    bridgeStroke: 1.9,
    temples: true,
    moustache: { x: 29.2, y: 42, w: 5.6, h: 12, rx: 0.8 },
  },
  tile: {
    lensCx: 17,
    lensR: 10,
    stroke: 2.6,
    bridge: "M26.7 18 C29.5 15.8, 34.5 15.8, 37.3 18",
    bridgeStroke: 2.6,
    temples: true,
    moustache: { x: 28.8, y: 42, w: 6.4, h: 12, rx: 1 },
  },
  favicon: {
    lensCx: 16.5,
    lensR: 10.5,
    stroke: 4.4,
    bridge: "M26.5 17.5 C29.5 15.2, 34.5 15.2, 37.5 17.5",
    bridgeStroke: 4,
    temples: false,
    moustache: { x: 27.6, y: 41, w: 8.8, h: 14, rx: 1.6 },
  },
} as const;

type LogoMarkProps = {
  tone?: Tone;
  build?: Build;
  className?: string;
  /**
   * Accessible name. Omit when the mark sits beside the wordmark or inside an
   * already-labelled link — a second "Jabish" is noise to a screen reader.
   */
  title?: string;
};

export function LogoMark({ tone = "violet", build = "primary", className, title }: LogoMarkProps) {
  const c = TONES[tone];
  const g = BUILDS[build];

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {title ? <title>{title}</title> : null}
      <circle cx={g.lensCx} cy={22} r={g.lensR} stroke={c} strokeWidth={g.stroke} />
      <circle cx={64 - g.lensCx} cy={22} r={g.lensR} stroke={c} strokeWidth={g.stroke} />
      <path d={g.bridge} stroke={c} strokeWidth={g.bridgeStroke} strokeLinecap="round" />
      {g.temples ? (
        <>
          <path d="M7 21.5 L1.8 20.8" stroke={c} strokeWidth={g.stroke} strokeLinecap="round" />
          <path d="M57 21.5 L62.2 20.8" stroke={c} strokeWidth={g.stroke} strokeLinecap="round" />
        </>
      ) : null}
      <rect
        x={g.moustache.x}
        y={g.moustache.y}
        width={g.moustache.w}
        height={g.moustache.h}
        rx={g.moustache.rx}
        fill={c}
      />
    </svg>
  );
}

type LogoProps = {
  tone?: Tone;
  build?: Build;
  /** Hide the wordmark and show the mark alone (tight headers, small screens). */
  markOnly?: boolean;
  className?: string;
  markClassName?: string;
};

/**
 * Mark + wordmark. The wordmark is live text in Manrope (--font-manrope, loaded
 * by the root layout) rather than the lockup image: it stays crisp at any size,
 * is selectable, and reads as text to assistive tech.
 */
export function Logo({ tone = "violet", build, markOnly, className, markClassName }: LogoProps) {
  const wordmarkColor = tone === "white" ? "text-white" : "text-ink";

  return (
    <span className={`flex shrink-0 items-center gap-2 ${className ?? ""}`}>
      <LogoMark
        tone={tone}
        build={build}
        title={markOnly ? "Jabish" : undefined}
        className={markClassName ?? "h-9 w-9"}
      />
      {markOnly ? null : (
        <span className={`font-display font-bold tracking-tight ${wordmarkColor}`}>Jabish</span>
      )}
    </span>
  );
}
