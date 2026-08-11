"use client";

import type { TaxonomyOption } from "@/lib/api";

/** Multi-select as toggleable pills — shorter than a list of checkboxes and it
 *  shows the whole vocabulary at a glance. */
export function TagPicker({
  options,
  selected,
  onToggle,
}: {
  options: TaxonomyOption[];
  selected: string[];
  onToggle: (slug: string) => void;
}) {
  return (
    <div className="mt-1.5 flex flex-wrap gap-1.5">
      {options.map((option) => {
        const on = selected.includes(option.slug);

        return (
          <button
            key={option.slug}
            type="button"
            aria-pressed={on}
            onClick={() => onToggle(option.slug)}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
              on
                ? "bg-brand-600 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:border-slate-300"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
