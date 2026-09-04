"use client";

import { useRef } from "react";

/**
 * Single-select pill chips — the premium alternative to a dropdown for ≤6
 * options. Semantically a radio group: Tab lands on the selected chip (or the
 * first, before anything is chosen), arrow keys move the selection, and Tab
 * leaves the group in one step.
 */
export function Chips<T extends string>({
  options,
  value,
  onChange,
  size = "md",
  ariaLabel,
}: {
  options: { id: T; label: string; hint?: string }[];
  value: T;
  onChange: (v: T) => void;
  size?: "sm" | "md";
  /** Accessible name for the group. Pair it with a visible label. */
  ariaLabel?: string;
}) {
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = options.findIndex((o) => o.id === value);
  const tabStop = selected === -1 ? 0 : selected;

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, i: number) => {
    let to: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") to = i + 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") to = i - 1;
    else if (e.key === "Home") to = 0;
    else if (e.key === "End") to = options.length - 1;
    if (to === null) return;

    e.preventDefault();
    const next = (to + options.length) % options.length;
    onChange(options[next].id);
    refs.current[next]?.focus();
  };

  return (
    <div role="radiogroup" aria-label={ariaLabel} className="flex flex-wrap gap-1.5">
      {options.map((o, i) => {
        const active = o.id === value;
        return (
          <button
            key={o.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={i === tabStop ? 0 : -1}
            title={o.hint}
            onClick={() => onChange(o.id)}
            onKeyDown={(e) => onKeyDown(e, i)}
            className={`rounded-full border font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-100 focus-visible:ring-offset-1 ${
              size === "sm" ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm"
            } ${
              active
                ? "border-brand-600 bg-brand-600 text-white"
                : "border-line bg-surface text-ink-secondary hover:border-brand-300 hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
