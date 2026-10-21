"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { buoyancyFacts, renderBuoyancy } from "@/lib/figures/buoyancy";
import type { BuoyancyFigure } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { HEAD } from "./kit/controls";
import { Choice } from "./kit/Choice";
import { MoreSection } from "./kit/MoreSection";
import { Names } from "./kit/Names";
import { NumberField } from "./NumberField";
import { controlCompactClasses } from "@/components/ui/Field";

/** Archimedes' force set up as the problem gives it: floating, on a dynamometer, or in a measuring cylinder. */

const STARTS: Record<BuoyancyFigure["setup"], BuoyancyFigure> = {
  float: { v: 1, kind: "buoyancy", setup: "float", rho: 600, liquid: 1000, volume: 200, unknown: "FA", show: { values: true } },
  hang: { v: 1, kind: "buoyancy", setup: "hang", p1: 5.4, liquid: 1000, volume: 200, unknown: "P2", show: { values: true } },
  cylinder: { v: 1, kind: "buoyancy", setup: "cylinder", v1: 100, volume: 40, unknown: "V" },
};
export const BUOYANCY_STARTER = STARTS.float;

const input = `w-20 ${controlCompactClasses}`;
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);

export function BuoyancyEditor({ figure, onChange }: { figure: BuoyancyFigure; onChange: (next: BuoyancyFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderBuoyancy(figure), [figure]);
  const f = useMemo(() => buoyancyFacts(figure), [figure]);
  const set = (patch: Partial<BuoyancyFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  const unknown = figure.unknown ?? "";
  const field = (book: string, value: number, put: (n: number) => Partial<BuoyancyFigure>, unit: string) => (
    <label key={book} className="flex items-center gap-1.5">
      <i>{book}</i>
      <NumberField value={Math.round(value * 1000) / 1000} min={0} max={1e9} onChange={(n) => n > 0 && set(put(n))} className={input} ariaLabel={book} />
      {unit}
    </label>
  );
  const finds = f.setup === "float" ? [["FA", "F_A", U.N], ["part", "V₁/V", ""], ["rho", "ρ", U.dens]] : f.setup === "hang" ? [["FA", "F_A", U.N], ["P2", "P₂", U.N], ["V", "V", U.cm3], ["rho", "ρ", U.dens]] : [["V", "V", U.cm3]];
  const asked = finds.find(([k]) => k === unknown);

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={f.setup} label={t("phys_tab_buoyancy")} onChange={(s) => s !== f.setup && onChange(structuredClone({ ...STARTS[s], lang: figure.lang ?? lang }))} options={(["float", "hang", "cylinder"] as const).map((id) => ({ id, label: t(`bu_${id}`) }))} />
      <div data-figure-editor="buoyancy" className="max-w-[480px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
        {f.setup === "float" && [field("ρ", f.rho, (rho) => ({ rho }), U.dens), field("ρ_m", f.liquid, (liquid) => ({ liquid }), U.dens), field("V", f.volume, (volume) => ({ volume }), U.cm3)]}
        {f.setup === "hang" && [field("P₁", f.p1, (p1) => ({ p1 }), U.N), field("V", f.volume, (volume) => ({ volume }), U.cm3), field("ρ_m", f.liquid, (liquid) => ({ liquid }), U.dens)]}
        {f.setup === "cylinder" && [field("V₁", f.v1, (v1) => ({ v1 }), U.cm3), field("V", f.volume, (volume) => ({ volume }), U.cm3)]}
      </div>
      <div className="space-y-1.5">
        <p className={HEAD}>{t("mach_find")}</p>
        <Choice value={asked ? unknown : ""} label={t("mach_find")} onChange={(id) => set({ unknown: id || undefined })} options={[...finds.map(([k, book]) => ({ id: k, label: <i>{figure.labels?.[k]?.trim() || book}</i> })), { id: "", label: t("mach_none") }]} />
        {asked && f.value !== null && <p className="text-sm text-ink-secondary">{t("mach_answer")}: <span className="font-medium text-ink">{num(f.value)} {asked[2]}</span></p>}
      </div>
      <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
      <MoreSection>
        <span className="flex items-center gap-1.5 text-sm text-ink-secondary">
          <i>g</i>
          <Choice value={figure.g === 9.8 ? "9.8" : "10"} label="g" onChange={(v) => set({ g: v === "9.8" ? 9.8 : undefined })} options={[{ id: "10", label: "10" }, { id: "9.8", label: "9.8" }]} />
        </span>
        <Names quantities={finds.map(([key, book]) => ({ key, book }))} labels={figure.labels} onChange={(labels) => set({ labels })} />
      </MoreSection>
    </div>
  );
}
