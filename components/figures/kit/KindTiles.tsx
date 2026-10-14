"use client";

import { tile } from "./controls";

export type KindTile<T extends string> = { id: T; label: string; icon: React.ReactNode };

/**
 * What to draw, as pictures with a one-word caption. One row; on a phone it
 * scrolls sideways inside itself, never the page.
 */
export function KindTiles<T extends string>({ items, value, onChange, label }: { items: KindTile<T>[]; value: T | undefined; onChange: (id: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
      {items.map((k) => (
        <button key={k.id} type="button" role="radio" aria-checked={value === k.id} onClick={() => onChange(k.id)} className={`${tile(value === k.id)} h-16 min-w-16 gap-0.5 px-2 py-1.5 md:h-14 md:min-w-14`}>
          {k.icon}
          <span className="whitespace-nowrap text-[10.5px] leading-none">{k.label}</span>
        </button>
      ))}
    </div>
  );
}
