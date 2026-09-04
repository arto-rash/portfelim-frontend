"use client";

import { forwardRef, useId } from "react";

/**
 * A text control with its unit pinned inside the border — "25 | AZN/saat",
 * "60 | dəq". The unit is real text a screen reader announces after the label
 * (aria-describedby), not decoration: it is the whole point of the field.
 *
 * Tokens match `controlClasses` in ./Field so the two sit flush in one form.
 * `className` sizes the wrapper; the inner input always fills it. Prefer
 * `inputMode` over `type="number"`: the numeric keypad without the spinner
 * and the scroll-wheel surprises.
 */
type UnitInputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "className"> & {
  suffix: string;
  invalid?: boolean;
  className?: string;
};

export const UnitInput = forwardRef<HTMLInputElement, UnitInputProps>(function UnitInput(
  { suffix, invalid = false, className = "", "aria-describedby": describedBy, ...props },
  ref,
) {
  const suffixId = useId();

  return (
    <div
      className={`mt-1 flex items-center rounded-[var(--radius-control)] border bg-surface text-sm transition-colors focus-within:ring-2 has-[:disabled]:bg-surface-subtle ${
        invalid
          ? "border-danger focus-within:border-danger focus-within:ring-danger-bg"
          : "border-line-strong focus-within:border-brand-500 focus-within:ring-brand-100"
      } ${className}`}
    >
      <input
        ref={ref}
        type="text"
        autoComplete="off"
        spellCheck={false}
        aria-invalid={invalid || undefined}
        aria-describedby={[suffixId, describedBy].filter(Boolean).join(" ")}
        className="min-w-0 flex-1 bg-transparent px-3 py-2 text-ink outline-none placeholder:text-ink-muted disabled:text-ink-muted"
        {...props}
      />
      <span id={suffixId} className="shrink-0 select-none pr-3 text-ink-muted">
        {suffix}
      </span>
    </div>
  );
});
