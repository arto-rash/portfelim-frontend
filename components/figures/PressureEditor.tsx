"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { pressureFacts, renderPressure } from "@/lib/figures/pressure";
import type { PressureFigure } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { HEAD } from "./kit/controls";
import { Choice } from "./kit/Choice";
import { MoreSection } from "./kit/MoreSection";
import { Names } from "./kit/Names";
import { NumberField } from "./NumberField";
import { controlCompactClasses } from "@/components/ui/Field";

/**
 * Pressure in liquids, set up as the problem gives it: connected vessels and
 * a point's depth, a U-tube with two liquids, a hydraulic press. The teacher
 * picks what the student finds; the drawing writes "?" for it.
 */

const STARTS: Record<PressureFigure["setup"], PressureFigure> = {
  vessels: { v: 1, kind: "pressure", setup: "vessels", rho: 1000, depth: 0.3, unknown: "p", show: { values: true } },
  utube: { v: 1, kind: "pressure", setup: "utube", rho1: 800, rho2: 1000, h1: 0.1, unknown: "h2", cm: true, show: { values: true } },
  press: { v: 1, kind: "pressure", setup: "press", f1: 100, s1: 5, s2: 100, unknown: "f2", show: { values: true } },
};
export const PRESSURE_STARTER = STARTS.vessels;

const input = `w-20 ${controlCompactClasses}`;
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);

export function PressureEditor({ figure, onChange }: { figure: PressureFigure; onChange: (next: PressureFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderPressure(figure), [figure]);
  const f = useMemo(() => pressureFacts(figure), [figure]);
  const set = (patch: Partial<PressureFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  const cm = !!figure.cm;
  const unknown = figure.unknown ?? "";
  const lenUnit = cm ? U.cm : U.m;
  type Q = { key: string; book: string; unit: string; get: number; put: (n: number) => Partial<PressureFigure>; length?: boolean };
  const quantities: Q[] =
    f.setup === "vessels"
      ? [{ key: "p", book: "p", unit: U.pa, get: f.p, put: () => ({}) }, { key: "rho", book: "ρ", unit: U.dens, get: f.rho, put: (n) => ({ rho: n }) }, { key: "depth", book: "h", unit: lenUnit, get: f.depth, put: (n) => ({ depth: n }), length: true }]
      : f.setup === "utube"
        ? [{ key: "rho1", book: "ρ₁", unit: U.dens, get: f.rho1, put: (n) => ({ rho1: n }) }, { key: "h1", book: "h₁", unit: lenUnit, get: f.h1, put: (n) => ({ h1: n }), length: true }, { key: "rho2", book: "ρ₂", unit: U.dens, get: f.rho2, put: (n) => ({ rho2: n }) }, { key: "h2", book: "h₂", unit: lenUnit, get: f.h2, put: (n) => ({ h2: n }), length: true }]
        : [{ key: "f1", book: "F₁", unit: U.N, get: f.f1, put: (n) => ({ f1: n }) }, { key: "s1", book: "S₁", unit: U.cm2, get: f.s1, put: (n) => ({ s1: n }) }, { key: "f2", book: "F₂", unit: U.N, get: f.f2, put: (n) => ({ f2: n }) }, { key: "s2", book: "S₂", unit: U.cm2, get: f.s2, put: (n) => ({ s2: n }) }];
  const shown = (q: Q, v: number) => Math.round((q.length && cm ? v * 100 : v) * 10000) / 10000;
  // Vessels: the pressure is what follows; in a U-tube or a press any one of the four.
  const findable = f.setup === "vessels" ? quantities.filter((q) => q.key === "p") : quantities;
  const asked = findable.find((q) => q.key === unknown);

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={f.setup} label={t("phys_tab_pressure")} onChange={(s) => s !== f.setup && onChange(structuredClone({ ...STARTS[s], lang: figure.lang ?? lang }))} options={(["vessels", "utube", "press"] as const).map((id) => ({ id, label: t(`pr_${id}`) }))} />
      <div data-figure-editor="pressure" className="max-w-[480px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />

      {/* Every given; the one asked is worked out, so its field is not typed into. */}
      <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
        {quantities.filter((q) => q.key !== unknown && q.key !== "p").map((q) => (
          <label key={q.key} className="flex items-center gap-1.5">
            <i>{q.book}</i>
            <NumberField value={shown(q, q.get)} min={0} max={1e9} onChange={(n) => n > 0 && set(q.put(q.length && cm ? n / 100 : n))} className={input} ariaLabel={q.book} />
            {q.unit}
          </label>
        ))}
      </div>

      <div className="space-y-1.5">
        <p className={HEAD}>{t("mach_find")}</p>
        <Choice value={asked ? unknown : ""} label={t("mach_find")} onChange={(id) => set({ unknown: id || undefined })} options={[...findable.map((q) => ({ id: q.key, label: <i>{figure.labels?.[q.key]?.trim() || q.book}</i> })), { id: "", label: t("mach_none") }]} />
        {asked && f.value !== null && <p className="text-sm text-ink-secondary">{t("mach_answer")}: <span className="font-medium text-ink">{num(shown(asked, f.value))} {asked.unit}</span></p>}
      </div>

      <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />

      <MoreSection>
        {f.setup !== "press" && <Choice value={cm ? "cm" : "m"} label={t("mach_lengths")} onChange={(v) => set({ cm: v === "cm" || undefined })} options={[{ id: "m", label: U.m }, { id: "cm", label: U.cm }]} />}
        {f.setup === "vessels" && (
          <span className="flex items-center gap-1.5 text-sm text-ink-secondary">
            <i>g</i>
            <Choice value={figure.g === 9.8 ? "9.8" : "10"} label="g" onChange={(v) => set({ g: v === "9.8" ? 9.8 : undefined })} options={[{ id: "10", label: "10" }, { id: "9.8", label: "9.8" }]} />
          </span>
        )}
        <Names quantities={quantities} labels={figure.labels} onChange={(labels) => set({ labels })} />
      </MoreSection>
    </div>
  );
}
