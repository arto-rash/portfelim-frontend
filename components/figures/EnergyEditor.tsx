"use client";

import { useMemo } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { ENERGY_LIMITS, POINT_NAMES, energyFacts, renderEnergy } from "@/lib/figures/energy";
import type { EnergyFigure } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { HEAD } from "./kit/controls";
import { Choice } from "./kit/Choice";
import { AddButton } from "./kit/Buttons";
import { MoreSection } from "./kit/MoreSection";
import { NumberField } from "./NumberField";
import { controlCompactClasses } from "@/components/ui/Field";

/**
 * A body sliding along a track without friction: its mass, the points'
 * heights, its speed at the start. Under the track, the energy bars; the
 * teacher picks what the student finds at which point.
 */

export const ENERGY_STARTER: EnergyFigure = { v: 1, kind: "energy", mass: 2, points: [{ h: 5 }, { h: 2 }, { h: 0 }], unknown: "vC", show: { values: true } };

const input = `w-20 ${controlCompactClasses}`;
const num = (n: number) => formatNumber(Math.round(n * 100) / 100);

export function EnergyEditor({ figure, onChange }: { figure: EnergyFigure; onChange: (next: EnergyFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderEnergy(figure), [figure]);
  const f = useMemo(() => energyFacts(figure), [figure]);
  const set = (patch: Partial<EnergyFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  const unknown = figure.unknown ?? "";
  const pts = f.points.map((p) => ({ h: p.h }));
  // What is found, at which point: a choice of each.
  const m = /^(Ep|Ek|v|h)([A-D])$/.exec(unknown);
  const what = m ? m[1] : "", where = m ? m[2] : POINT_NAMES[f.points.length - 1];
  const unitOf: Record<string, string> = { Ep: U.J, Ek: U.J, v: U.ms, h: U.m };

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <div data-figure-editor="energy" className="max-w-[480px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />

      <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
        <label className="flex items-center gap-1.5"><i>m</i><NumberField value={f.mass} min={ENERGY_LIMITS.mass[0]} max={ENERGY_LIMITS.mass[1]} onChange={(mass) => mass > 0 && set({ mass })} className={input} ariaLabel="m" />{U.kg}</label>
        <label className="flex items-center gap-1.5"><i>v_A</i><NumberField value={figure.speed ?? 0} min={0} max={ENERGY_LIMITS.speed[1]} onChange={(speed) => set({ speed: speed || undefined })} className={input} ariaLabel={t("en_start_speed")} />{U.ms}</label>
      </div>
      <div className="space-y-1.5 text-sm text-ink-secondary">
        {f.points.map((p, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <span className="w-5 font-medium text-ink">{p.name}</span>
            <i>h</i>
            <NumberField value={p.h} min={0} max={ENERGY_LIMITS.h[1]} onChange={(h) => set({ points: pts.map((q, j) => (j === i ? { h } : q)) })} className={input} ariaLabel={`h ${p.name}`} />
            {U.m}
            {f.points.length > 2 && (
              <button type="button" aria-label={t("fig_remove")} onClick={() => set({ points: pts.filter((_, j) => j !== i), unknown: undefined })} className="grid h-11 w-11 place-items-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-danger md:h-9 md:w-9">
                <X size={16} aria-hidden />
              </button>
            )}
          </div>
        ))}
        {f.points.length < ENERGY_LIMITS.points && <AddButton label={t("en_point")} onClick={() => set({ points: [...pts, { h: 0 }] })} />}
      </div>

      <div className="space-y-1.5">
        <p className={HEAD}>{t("mach_find")}</p>
        <Choice value={what} label={t("mach_find")} onChange={(w) => set({ unknown: w ? `${w}${where}` : undefined })} options={[{ id: "Ek", label: <i>Ek</i> }, { id: "Ep", label: <i>Ep</i> }, { id: "v", label: <i>v</i> }, { id: "h", label: <i>h</i> }, { id: "", label: t("mach_none") }]} />
        {what && <Choice value={where} label={t("en_point")} onChange={(p) => set({ unknown: `${what}${p}` })} options={f.points.map((p) => ({ id: p.name, label: p.name }))} />}
        {what && f.value !== null && <p className="text-sm text-ink-secondary">{t("mach_answer")}: <span className="font-medium text-ink">{num(f.value)} {unitOf[what]}</span></p>}
      </div>

      <div className="flex flex-wrap gap-2">
        <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
        <IconToggle on={figure.show?.track !== false} onChange={(on) => set({ show: { ...figure.show, track: on ? undefined : false } })} symbol="∿" label={t("en_track")} />
        <IconToggle on={figure.show?.bars !== false} onChange={(on) => set({ show: { ...figure.show, bars: on ? undefined : false } })} symbol="▮▮" label={t("en_bars")} />
      </div>

      <MoreSection>
        <span className="flex items-center gap-1.5 text-sm text-ink-secondary">
          <i>g</i>
          <Choice value={figure.g === 9.8 ? "9.8" : "10"} label="g" onChange={(v) => set({ g: v === "9.8" ? 9.8 : undefined })} options={[{ id: "10", label: "10" }, { id: "9.8", label: "9.8" }]} />
        </span>
      </MoreSection>
    </div>
  );
}
