"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { heatFacts, renderHeat } from "@/lib/figures/heat";
import type { HeatFigure } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { Choice } from "./kit/Choice";
import { Fields } from "./kit/Fields";
import { Finds } from "./kit/Finds";

/** Conduction, convection, radiation pictures, or a calorimeter's heat balance. */

export const HEAT_STARTER: HeatFigure = { v: 1, kind: "heat", setup: "calorimeter", bodies: [{ m: 0.2, c: 4200, t: 80 }, { m: 0.3, c: 4200, t: 20 }], unknown: "t", show: { values: true } };
const num = (n: number) => formatNumber(Math.round(n * 100) / 100);

export function HeatEditor({ figure, onChange }: { figure: HeatFigure; onChange: (next: HeatFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderHeat(figure), [figure]);
  const f = useMemo(() => heatFacts(figure), [figure]);
  const set = (patch: Partial<HeatFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  const body = (i: number, patch: Partial<{ m: number; c: number; t: number }>) => set({ bodies: f.bodies.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={figure.setup} label={t("phys_tab_heatflow")} onChange={(setup) => set({ setup, bodies: setup === "calorimeter" ? f.bodies : undefined, unknown: setup === "calorimeter" ? "t" : undefined })} options={(["conduction", "convection", "radiation", "calorimeter"] as const).map((id) => ({ id, label: t(`he_${id}`) }))} />
      <div data-figure-editor="heat" className="max-w-[440px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      {figure.setup === "calorimeter" && (
        <>
          {f.bodies.map((b, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2 text-sm"><span className="w-4 font-medium text-ink">{i + 1}</span>
              <Fields fields={[{ book: "m", value: b.m, unit: U.kg, onChange: (m) => m > 0 && body(i, { m }) }, { book: "c", value: b.c, unit: U.c, onChange: (c) => c > 0 && body(i, { c }) }, { book: "t", value: b.t, unit: "°C", min: -273, onChange: (tt) => body(i, { t: tt }) }]} />
            </div>
          ))}
          <Finds value={figure.unknown ?? ""} onChange={(id) => set({ unknown: id || undefined })} answer={f.value === null ? null : figure.unknown === "Q" ? `${num(f.value)} ${U.J}` : `${num(f.value)} °C`} options={[{ id: "t", label: "t" }, { id: "Q", label: "Q" }]} />
          <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
        </>
      )}
    </div>
  );
}
