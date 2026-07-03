"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "premium";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-brand-600 text-white hover:bg-brand-700 shadow-card",
  secondary:
    "border border-line-strong bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink",
  ghost: "text-ink-secondary hover:bg-surface-subtle hover:text-ink",
  danger: "bg-danger text-white hover:brightness-110",
  premium:
    "text-white shadow-card [background:var(--premium-gradient)] hover:brightness-105",
};

const SIZES: Record<Size, string> = {
  sm: "px-3 py-1.5 text-sm gap-1.5",
  md: "px-4 py-2 text-sm gap-2",
  lg: "px-5 py-2.5 text-base gap-2",
};

type ButtonProps = {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  iconLeft?: React.ReactNode;
  href?: string;
  className?: string;
  children: React.ReactNode;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">;

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  iconLeft,
  href,
  className = "",
  children,
  disabled,
  type = "button",
  ...rest
}: ButtonProps) {
  const classes = `inline-flex items-center justify-center rounded-[var(--radius-control)] font-semibold transition-all duration-150 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-55 ${VARIANTS[variant]} ${SIZES[size]} ${className}`;

  if (href && !disabled && !loading) {
    return (
      <Link href={href} className={classes}>
        {iconLeft}
        {children}
      </Link>
    );
  }

  return (
    <button type={type} disabled={disabled || loading} className={classes} {...rest}>
      {loading ? <Loader2 size={15} className="animate-spin" /> : iconLeft}
      {children}
    </button>
  );
}
