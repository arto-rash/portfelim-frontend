"use client";

import { tile } from "./controls";

/** One choice of a few, as a row of tiles (radio buttons a thumb can hit). */
export function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: React.ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)} className={`${tile(value === o.id)} min-h-11 px-3 text-sm md:min-h-9`}>
          <span className="whitespace-nowrap">{o.label}</span>
        </button>
      ))}
    </div>
  );
}
