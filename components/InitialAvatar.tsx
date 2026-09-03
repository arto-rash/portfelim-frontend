/**
 * Fallback avatar for teachers without a photo: their initials on a colour
 * picked deterministically from the name. A directory of grey silhouette
 * icons reads as "nobody is here yet"; a spread of coloured initials reads
 * as people. Real photos always win — callers render this only when
 * `has_avatar` is false.
 *
 * Kept identical in the landing and app repos.
 */

// Tint background + 700-weight foreground, all from Tailwind's palette so
// they sit naturally next to the brand tokens. Amber is fine here — this is
// an avatar ground, not the retired premium gold badge.
const HUES: { bg: string; fg: string }[] = [
  { bg: "#ede9fe", fg: "#6d28d9" }, // violet
  { bg: "#dbeafe", fg: "#1d4ed8" }, // blue
  { bg: "#ccfbf1", fg: "#0f766e" }, // teal
  { bg: "#dcfce7", fg: "#15803d" }, // green
  { bg: "#fef3c7", fg: "#b45309" }, // amber
  { bg: "#ffe4e6", fg: "#be123c" }, // rose
  { bg: "#ffedd5", fg: "#c2410c" }, // orange
  { bg: "#cffafe", fg: "#0e7490" }, // cyan
];

function hueFor(name: string): { bg: string; fg: string } {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) | 0;

  return HUES[Math.abs(hash) % HUES.length];
}

function initialsOf(name: string): string {
  // First letter of the first two words; localeUpperCase so ə→Ə and i→İ
  // behave as Azerbaijani expects.
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toLocaleUpperCase("az"))
    .join("");
}

export function InitialAvatar({ name, size = 56 }: { name: string; size?: number }) {
  const { bg, fg } = hueFor(name);

  return (
    <span
      aria-hidden
      className="grid h-full w-full select-none place-items-center font-display font-bold"
      style={{ background: bg, color: fg, fontSize: Math.round(size * 0.34) }}
    >
      {initialsOf(name)}
    </span>
  );
}
