"use client";

import { Phone } from "lucide-react";
import { DEFAULT_DIAL, flagFor, formatPhone } from "@/lib/phone";

/**
 * A phone field that groups as you type: +994 10 312 06 65.
 *
 * The flag follows the dialling code rather than a country picker. A picker is
 * one more decision on a form that already asks for plenty, and the code is
 * being typed anyway — so the flag is feedback on what was typed, not another
 * control to operate. Until the code matches something known it shows a neutral
 * handset instead of guessing a country.
 *
 * +994 is prefilled on first focus because nearly every number here is
 * Azerbaijani, and it is ordinary text: select it, delete it, type another code
 * and the flag follows. Nothing is locked.
 *
 * Formatting is applied on the way in, so the stored value is the grouped one —
 * which is what the profile displays, and what wa.me links strip anyway.
 */
export function PhoneInput({
  labelText,
  value,
  onChange,
  required = false,
  id,
}: {
  labelText: string;
  value: string;
  onChange: (value: string) => void;
  required?: boolean;
  id?: string;
}) {
  const flag = flagFor(value);

  return (
    <div className="flex items-center gap-3">
      <label htmlFor={id} className="w-24 shrink-0 text-sm text-slate-600">
        {labelText}
        {required && <span className="text-rose-500"> *</span>}
      </label>

      <div className="relative w-full">
        <span
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 flex h-5 w-6 -translate-y-1/2 items-center justify-center text-base leading-none"
        >
          {flag ?? <Phone size={14} className="text-slate-400" />}
        </span>

        <input
          id={id}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required={required}
          value={value}
          // Prefilled only when there is nothing there — never overwriting, and
          // only on focus so an untouched empty field is not silently filled in.
          onFocus={() => {
            if (value.trim() === "") onChange(DEFAULT_DIAL);
          }}
          onChange={(e) => onChange(formatPhone(e.target.value))}
          placeholder="+994 10 312 06 65"
          className="w-full rounded-lg border border-slate-300 py-1.5 pl-11 pr-3 text-sm outline-none focus:border-brand-500"
        />
      </div>
    </div>
  );
}
