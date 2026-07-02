type Tone = "brand" | "neutral" | "success" | "warning" | "danger" | "info" | "premium";

const TONES: Record<Tone, string> = {
  brand: "bg-brand-50 text-brand-700",
  neutral: "bg-surface-subtle text-ink-secondary",
  success: "bg-success-bg text-success",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
  info: "bg-info-bg text-info",
  premium: "text-white [background:var(--premium-gradient)]",
};

export function Badge({
  tone = "neutral",
  size = "md",
  icon,
  className = "",
  children,
}: {
  tone?: Tone;
  size?: "sm" | "md";
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium ${
        size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-0.5 text-xs"
      } ${TONES[tone]} ${className}`}
    >
      {icon}
      {children}
    </span>
  );
}
