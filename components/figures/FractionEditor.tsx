"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { FRACTION_LIMITS, fractionParts, renderFraction } from "@/lib/figures/fraction";
import type { FractionFigure } from "@/lib/figures/types";
import { NumberField } from "./NumberField";
import { controlCompactClasses } from "@/components/ui/Field";

/** A strip or a circle cut into equal parts, some shaded: three numbers and a choice of shape. */

export const FRACTION_STARTER: FractionFigure = { v: 1, kind: "fraction", shape: "bar", parts: 4, shaded: 3 };

const input = `w-16 ${controlCompactClasses}`;

export function FractionEditor({ figure, onChange }: { figure: FractionFigure; onChange: (next: FractionFigure) => void }) {
  const { t } = useI18n();
  const rendered = useMemo(() => renderFraction(figure), [figure]);
  const { parts, wholes, shaded } = fractionParts(figure);
  // Fewer parts than are shaded: the shaded count follows down.
  const set = (patch: Partial<FractionFigure>) => {
    const next = { ...figure, ...patch };
    const fixed = fractionParts(next);
    onChange({ ...next, parts: fixed.parts, shaded: fixed.shaded, ...(fixed.wholes > 1 ? { wholes: fixed.wholes } : { wholes: undefined }) });
  };

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div
        data-figure-editor="fraction"
        className="max-w-[360px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />
      <div className="flex gap-1.5">
        {(["bar", "circle"] as const).map((shape) => (
          <button
            key={shape}
            type="button"
            onClick={() => set({ shape })}
            className={`rounded-full border px-2.5 py-1 text-xs ${figure.shape === shape ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`}
          >
            {t(shape === "bar" ? "fig_fraction_bar" : "fig_fraction_circle")}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-3 text-xs text-slate-500">
        <label className="flex items-center gap-1.5">
          {t("fig_fraction_parts")}
          <NumberField value={parts} min={FRACTION_LIMITS.parts[0]} max={FRACTION_LIMITS.parts[1]} onChange={(n) => set({ parts: n })} className={input} ariaLabel={t("fig_fraction_parts")} />
        </label>
        <label className="flex items-center gap-1.5">
          {t("fig_fraction_shaded")}
          <NumberField value={shaded} min={0} max={parts * wholes} onChange={(n) => set({ shaded: n })} className={input} ariaLabel={t("fig_fraction_shaded")} />
        </label>
        <label className="flex items-center gap-1.5">
          {t("fig_fraction_wholes")}
          <NumberField value={wholes} min={FRACTION_LIMITS.wholes[0]} max={FRACTION_LIMITS.wholes[1]} onChange={(n) => set({ wholes: n })} className={input} ariaLabel={t("fig_fraction_wholes")} />
        </label>
      </div>
    </div>
  );
}
