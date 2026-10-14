"use client";

import { Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { lookOf } from "@/lib/figures/look";
import { LookSwatch } from "./LookPicker";
import type { FigEl } from "./elements";

/** A square showing an element's look; tapping it opens the picker for it. */
export function SwatchButton({ el, onPick }: { el: FigEl | undefined; onPick: (key: string) => void }) {
  const { t } = useI18n();
  if (!el) return null;
  return (
    <button type="button" aria-label={`${t("fig_stats_style")}: ${el.name}`} title={t("fig_stats_style")} onClick={() => onPick(el.key)} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-line bg-surface hover:border-line-strong md:h-9 md:w-9">
      <LookSwatch look={lookOf(el.look, el.index, el.base)} rows={el.rows} />
    </button>
  );
}

/** "+ Group", "+ Row": add one more. */
export function AddButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="inline-flex min-h-11 items-center gap-1 rounded-xl px-1 text-sm font-medium text-ink-secondary hover:text-brand-600 md:min-h-9">
      <Plus size={15} /> {label}
    </button>
  );
}

/** The figure's parts as a list: a swatch and a name each, one tap to restyle. */
export function ElementList({ elements, active, onPick }: { elements: FigEl[]; active: string | null; onPick: (key: string) => void }) {
  const { t } = useI18n();
  if (!elements.length) return null;
  return (
    <div className="space-y-1">
      {elements.map((el) => (
        <button key={el.key} type="button" onClick={() => onPick(el.key)} className={`flex min-h-11 w-full items-center gap-2.5 rounded-xl border px-2.5 text-left text-sm md:min-h-10 ${active === el.key ? "border-brand-500 bg-brand-50" : "border-line bg-surface hover:border-line-strong"}`}>
          <LookSwatch look={lookOf(el.look, el.index, el.base)} rows={el.rows} />
          <span className="truncate text-ink">{el.name}</span>
        </button>
      ))}
      <p className="text-xs text-ink-muted">{t("fig_look_hint")}</p>
    </div>
  );
}
