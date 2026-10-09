"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A whole number typed on a phone: digits only, no leading zeros ("010" is
 * never shown — deleting the last digit leaves the field empty, not "0" that
 * the next digit lands after), and the numeric keypad without the spinner.
 * The parent gets a number as soon as the text is one; leaving an empty
 * field puts back the last number (unless `allowEmpty`, for fields whose
 * empty value means "the default").
 */
export function CountInput({
  value,
  onChange,
  min = 0,
  max,
  allowEmpty = false,
  className = "",
  ...rest
}: {
  value: number | "";
  onChange: (n: number | "") => void;
  min?: number;
  max?: number;
  allowEmpty?: boolean;
  className?: string;
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type" | "min" | "max" | "className">) {
  const [text, setText] = useState(String(value));
  const focused = useRef(false);

  // A value changed from outside (a reset, a pre-fill) shows, unless it is being typed.
  useEffect(() => {
    if (!focused.current) setText(String(value));
  }, [value]);

  return (
    <input
      {...rest}
      type="text"
      inputMode="numeric"
      pattern="[0-9]*"
      autoComplete="off"
      value={text}
      onFocus={(e) => {
        focused.current = true;
        // Tapping a number selects it, so typing replaces it.
        e.target.select();
        rest.onFocus?.(e);
      }}
      onChange={(e) => {
        const digits = e.target.value.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
        if (digits === "") {
          setText("");
          if (allowEmpty) onChange("");
          return;
        }
        const n = Math.max(min, max === undefined ? Number(digits) : Math.min(max, Number(digits)));
        setText(String(n) === digits ? digits : String(n));
        onChange(n);
      }}
      onBlur={(e) => {
        focused.current = false;
        setText(String(value));
        rest.onBlur?.(e);
      }}
      className={className}
    />
  );
}
