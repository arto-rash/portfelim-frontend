"use client";

import { seg } from "./controls";

export type SegmentOption<T extends string> = { id: T; icon: React.ReactNode; label: string };

/** One choice among a few, shown as pictures in a joined strip (its name on hover and to screen readers). */
export function IconSegment<T extends string>({ options, value, onChange, label }: { options: SegmentOption<T>[]; value: T | undefined; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex max-w-full overflow-x-auto overflow-y-hidden rounded-xl border border-line [scrollbar-width:none] [&>*+*]:border-l [&>*+*]:border-line">
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} aria-label={o.label} title={o.label} onClick={() => onChange(o.id)} className={seg(value === o.id)}>
          {o.icon}
        </button>
      ))}
    </div>
  );
}
