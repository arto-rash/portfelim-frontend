"use client";

import { NumberField } from "../NumberField";
import { controlCompactClasses } from "@/components/ui/Field";

/** A row of named number fields (symbol, value, unit), as a problem's givens are written. */
export function Fields({ fields }: { fields: { book: string; value: number; unit?: string; min?: number; max?: number; onChange: (n: number) => void }[] }) {
  return (
    <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
      {fields.map((f) => (
        <label key={f.book} className="flex items-center gap-1.5">
          <i>{f.book}</i>
          <NumberField value={Math.round(f.value * 10000) / 10000} min={f.min ?? 0} max={f.max ?? 1e9} onChange={f.onChange} className={`w-20 ${controlCompactClasses}`} ariaLabel={f.book} />
          {f.unit}
        </label>
      ))}
    </div>
  );
}
