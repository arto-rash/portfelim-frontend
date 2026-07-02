const SIZES = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-lg",
  xl: "h-20 w-20 text-2xl",
} as const;

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function Avatar({
  name,
  src,
  size = "md",
  hue,
  className = "",
}: {
  name: string;
  src?: string | null;
  size?: keyof typeof SIZES;
  /** Optional hue (0-360) for a per-person tinted fallback. */
  hue?: number;
  className?: string;
}) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        className={`${SIZES[size]} shrink-0 rounded-full object-cover ${className}`}
      />
    );
  }

  const style =
    hue !== undefined
      ? { backgroundColor: `hsl(${hue} 70% 92%)`, color: `hsl(${hue} 55% 38%)` }
      : undefined;

  return (
    <span
      style={style}
      className={`${SIZES[size]} grid shrink-0 place-items-center rounded-full font-semibold ${
        hue === undefined ? "bg-brand-100 text-brand-700" : ""
      } ${className}`}
    >
      {initials(name) || "?"}
    </span>
  );
}
