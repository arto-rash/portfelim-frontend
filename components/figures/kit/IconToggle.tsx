"use client";

import { tile } from "./controls";

/**
 * An on/off symbol ("x̄", "%", "Q"…) with a tiny caption under it: phones
 * have no hover, so the symbol never has to explain itself alone.
 */
export function IconToggle({ on, onChange, symbol, label }: { on: boolean; onChange: (on: boolean) => void; symbol: React.ReactNode; label: string }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} title={label} onClick={() => onChange(!on)} className={`${tile(on)} h-16 min-w-16 gap-0.5 px-2 py-1.5 md:h-14 md:min-w-14`}>
      <span className="font-display text-[17px] font-semibold leading-none">{symbol}</span>
      <span className="whitespace-nowrap text-[10.5px] leading-none">{label}</span>
    </button>
  );
}
