"use client";

import { useState } from "react";
import { useI18n } from "@/lib/i18n";

/**
 * Naming the numbered parts of a diagram: a row per number, the names as
 * chips under them. Tap a number (the first empty one is already chosen),
 * then a name — it goes there and the next empty number is chosen. Tapping a
 * filled number takes its name off. Each name is used once.
 *
 * The answer is the matching wire format: for each number (left row), the
 * display position of the name chosen, or -1.
 */
export function DiagramMatchInput({ left, options, value, onChange }: { left: string[]; options: string[]; value: number[] | undefined; onChange: (next: number[]) => void }) {
  const { t } = useI18n();
  const chosen = left.map((_, i) => value?.[i] ?? -1);
  const firstEmpty = () => chosen.findIndex((c) => c < 0);
  const [active, setActive] = useState<number>(() => Math.max(0, firstEmpty()));

  const place = (option: number) => {
    const next = chosen.map((c) => (c === option ? -1 : c));
    next[active] = option;
    onChange(next);
    const empty = next.findIndex((c, i) => c < 0 && i > active);
    const anyEmpty = next.findIndex((c) => c < 0);
    setActive(empty >= 0 ? empty : anyEmpty >= 0 ? anyEmpty : active);
  };

  return (
    <div className="mt-3 space-y-3">
      <div className="grid gap-1.5 sm:grid-cols-2">
        {left.map((label, i) => {
          const c = chosen[i];
          const on = i === active;
          return (
            <button
              key={i}
              type="button"
              aria-pressed={on}
              onClick={() => {
                if (c >= 0) onChange(chosen.map((x, j) => (j === i ? -1 : x)));
                setActive(i);
              }}
              className={`flex min-h-12 items-center gap-2.5 rounded-xl border px-2.5 py-1.5 text-left text-[15px] transition-colors ${
                on ? "border-brand-500 bg-brand-50 ring-2 ring-brand-200" : "border-line bg-white hover:border-line-strong"
              }`}
            >
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border-2 border-ink text-sm font-bold text-ink">{label}</span>
              {c >= 0 ? (
                <span className="min-w-0 flex-1 font-medium text-brand-700">{options[c]}</span>
              ) : (
                <span className="min-w-0 flex-1 text-ink-muted">{on ? t("diag_match_pick") : "…"}</span>
              )}
              {c >= 0 && (
                <span aria-hidden className="text-ink-muted">
                  ×
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {options.map((name, oi) => {
          const used = chosen.includes(oi);
          return (
            <button
              key={oi}
              type="button"
              onClick={() => place(oi)}
              className={`min-h-11 rounded-full border px-3.5 text-[15px] transition-colors md:min-h-10 ${
                used ? "border-line bg-surface-subtle text-ink-muted" : "border-brand-200 bg-white text-ink hover:border-brand-500 hover:bg-brand-50"
              }`}
            >
              {name}
            </button>
          );
        })}
      </div>
      <p className="text-xs text-ink-muted">{t("diag_match_hint")}</p>
    </div>
  );
}
