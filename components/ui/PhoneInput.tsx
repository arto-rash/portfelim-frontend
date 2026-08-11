"use client";

import { useState } from "react";
import { Phone } from "lucide-react";
import { DEFAULT_DIAL, flagFor, formatPhone, isPartial } from "@/lib/phone";
import { useI18n } from "@/lib/i18n";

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
 *
 * A half-typed number is flagged, but only once the field is left: complaining
 * at someone three digits into typing is noise, since every number is
 * incomplete on the way to being complete.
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
  const { t } = useI18n();
  const [touched, setTouched] = useState(false);
  const flag = flagFor(value);
  const showError = touched && isPartial(value);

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
          onBlur={() => setTouched(true)}
          aria-invalid={showError || undefined}
          placeholder="+994 10 312 06 65"
          className={`w-full rounded-lg border py-1.5 pl-11 pr-3 text-sm outline-none ${
            showError
              ? "border-rose-400 focus:border-rose-500"
              : "border-slate-300 focus:border-brand-500"
          }`}
        />

        {showError && <p className="mt-1 text-xs text-rose-600">{t("phone_incomplete")}</p>}
      </div>
    </div>
  );
}
