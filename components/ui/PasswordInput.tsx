"use client";

import { forwardRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";

const INPUT =
  "w-full rounded-[var(--radius-control)] border border-line-strong bg-surface px-3 py-2 pr-10 text-sm text-ink outline-none transition-colors placeholder:text-ink-muted focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

/**
 * Password field with a show/hide eye toggle. Drop-in replacement for a
 * <input type="password">. Renders its own wrapper so the toggle stays
 * centered; pass `className` to tweak the input.
 */
export const PasswordInput = forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "type">
>(function PasswordInput({ className = "", ...props }, ref) {
  const [show, setShow] = useState(false);

  return (
    <div className="relative mt-1">
      <input ref={ref} type={show ? "text" : "password"} className={`${INPUT} ${className}`} {...props} />
      <button
        type="button"
        tabIndex={-1}
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "Hide password" : "Show password"}
        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted transition-colors hover:text-ink"
      >
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
});
