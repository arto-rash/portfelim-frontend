/**
 * The Jabish mark, drawn on the 64-unit grid from logo-assets/. The artwork
 * here is still the winking briefcase from the previous brand — swap the path
 * data when the new mark lands; everything below it is colour plumbing that
 * does not care what the shape is.
 *
 * The three shipped SVGs (violet, white, ink) are one geometry with the body
 * and knockout colours swapped, so they live here as a tone table instead of
 * three copies of the path data. `face` exists because the brand rule is that
 * knockouts take the ground colour on non-white grounds — the shipped white
 * variant hardcodes violet, which is only right on a violet ground.
 *
 * Colours stay literals even though --brand-600 now resolves to the same
 * violet. The token tracks the UI palette and the mark's colour is fixed by the
 * brand; they coincide today, but wiring the mark to the token would let a
 * future palette change silently recolour the logo, which the brand rules
 * forbid.
 */

const TONES = {
  /** Primary. On white and other light grounds. */
  violet: { body: "#4F36DD", face: "#FFFFFF" },
  /** Reversed, for violet and ink grounds. */
  white: { body: "#FFFFFF", face: "#4F36DD" },
  /** One-colour, for print and anywhere colour would compete. */
  ink: { body: "#0F1121", face: "#FFFFFF" },
} as const;

type Tone = keyof typeof TONES;

type LogoMarkProps = {
  tone?: Tone;
  /** Override the knockout colour to match a non-white, non-violet ground. */
  face?: string;
  className?: string;
  /**
   * Accessible name. Omit when the mark sits next to the wordmark or inside an
   * already-labelled link — a second "Jabish" is noise to a screen reader.
   */
  title?: string;
};

export function LogoMark({ tone = "violet", face, className, title }: LogoMarkProps) {
  const { body, face: defaultFace } = TONES[tone];
  const knockout = face ?? defaultFace;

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
      <path
        d="M25 22.75v-2.5a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2.5"
        stroke={body}
        strokeWidth="4.5"
        strokeLinejoin="round"
      />
      <rect x="8" y="22.75" width="48" height="30" rx="7" fill={body} />
      <circle cx="23" cy="33.75" r="4.5" fill={knockout} />
      <path d="M37 33.75h8" stroke={knockout} strokeWidth="4" strokeLinecap="round" />
      <path
        d="M24 42.75c4 4.5 12 4.5 16 0"
        stroke={knockout}
        strokeWidth="4"
        strokeLinecap="round"
      />
    </svg>
  );
}

type LogoProps = {
  tone?: Tone;
  face?: string;
  /** Hide the wordmark and show the mark alone (tight headers, small screens). */
  markOnly?: boolean;
  className?: string;
  markClassName?: string;
};

/**
 * Mark + wordmark. The wordmark is live text in Manrope (--font-manrope, loaded
 * by the root layout) rather than the lockup image: it stays crisp at any size,
 * is selectable, and reads as a heading to assistive tech.
 */
export function Logo({ tone = "violet", face, markOnly, className, markClassName }: LogoProps) {
  const wordmarkColor = tone === "violet" ? "text-ink" : tone === "ink" ? "text-ink" : "text-white";

  return (
    <span className={`flex shrink-0 items-center gap-2 ${className ?? ""}`}>
      <LogoMark
        tone={tone}
        face={face}
        title={markOnly ? "Jabish" : undefined}
        className={markClassName ?? "h-9 w-9"}
      />
      {markOnly ? null : (
        <span className={`font-display font-bold tracking-tight ${wordmarkColor}`}>Jabish</span>
      )}
    </span>
  );
}
