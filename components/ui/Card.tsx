const PADDING = {
  none: "",
  md: "p-5",
  lg: "p-6",
} as const;

export function Card({
  hover = false,
  padding = "md",
  className = "",
  children,
}: {
  hover?: boolean;
  padding?: keyof typeof PADDING;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-[var(--radius-card)] border border-line bg-surface shadow-card ${
        hover ? "transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lift" : ""
      } ${PADDING[padding]} ${className}`}
    >
      {children}
    </div>
  );
}
