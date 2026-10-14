"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A number typed as people type it: the field may be empty for a moment, may
 * hold just "-" on the way to "-1", may use a decimal comma. The figure gets
 * a number only when the text is one; leaving the field puts back the last
 * number it had.
 */

/** The number a typed text means, or null while it is not one yet ("", "-", "1,"). */
export function parseNumber(text: string): number | null {
  const t = text.trim().replace(",", ".").replace(/^−/, "-");
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const show = (n: number | undefined) => (n === undefined || !Number.isFinite(n) ? "" : String(n));

export function NumberField({
  value,
  onChange,
  className = "",
  placeholder,
  min,
  max,
  ariaLabel,
  onClear,
}: {
  value: number | undefined;
  onChange: (n: number) => void;
  className?: string;
  placeholder?: string;
  min?: number;
  max?: number;
  ariaLabel?: string;
  /** For an optional number: called when the field is emptied. */
  onClear?: () => void;
}) {
  const [text, setText] = useState(show(value));
  const focused = useRef(false);

  // A value changed from outside (a drag, an undo) shows, unless it is being typed.
  useEffect(() => {
    if (!focused.current) setText(show(value));
  }, [value]);

  return (
    <input
      type="text"
      inputMode="decimal"
      aria-label={ariaLabel}
      value={text}
      placeholder={placeholder}
      onFocus={() => (focused.current = true)}
      onChange={(e) => {
        setText(e.target.value);
        if (onClear && e.target.value.trim() === "") return onClear();
        const n = parseNumber(e.target.value);
        if (n !== null && (min === undefined || n >= min) && (max === undefined || n <= max)) onChange(n);
      }}
      onBlur={() => {
        focused.current = false;
        setText(show(value));
      }}
      className={`rounded border border-slate-200 bg-white px-2 py-1 text-sm text-slate-700 outline-none focus:border-brand-500 ${className}`}
    />
  );
}
