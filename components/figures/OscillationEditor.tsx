"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { oscillationFacts, renderOscillation } from "@/lib/figures/oscillation";
import type { OscillationFigure } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { Choice } from "./kit/Choice";
import { Fields } from "./kit/Fields";
import { Finds } from "./kit/Finds";

/** A pendulum or a mass on a spring with its x–t graph; the teacher picks what the student finds. */

export const OSCILLATION_STARTER: OscillationFigure = { v: 1, kind: "oscillation", setup: "pendulum", length: 1, amplitude: 0.05, unknown: "T", show: { values: true } };
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);

export function OscillationEditor({ figure, onChange }: { figure: OscillationFigure; onChange: (next: OscillationFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderOscillation(figure), [figure]);
  const f = useMemo(() => oscillationFacts(figure), [figure]);
  const set = (patch: Partial<OscillationFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  const pos = (put: (n: number) => Partial<OscillationFigure>) => (n: number) => n > 0 && set(put(n));
  const units: Record<string, string> = { T: U.s, f: U.hz, l: U.m, m: U.kg, k: U.k, A: U.m };
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={f.setup} label={t("phys_tab_oscillation")} onChange={(setup) => set({ setup, unknown: "T" })} options={[{ id: "pendulum", label: t("os_pendulum") }, { id: "spring", label: t("os_spring") }]} />
      <div data-figure-editor="oscillation" className="max-w-[540px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      <Fields fields={[...(f.setup === "pendulum" ? [{ book: "l", value: f.length, unit: U.m, onChange: pos((length) => ({ length })) }] : [{ book: "m", value: f.mass, unit: U.kg, onChange: pos((mass) => ({ mass })) }, { book: "k", value: f.k, unit: U.k, onChange: pos((k) => ({ k })) }]), { book: "A", value: f.amplitude, unit: U.m, onChange: pos((amplitude) => ({ amplitude })) }]} />
      <Finds value={figure.unknown ?? ""} onChange={(id) => set({ unknown: id || undefined })} answer={f.value === null ? null : `${num(f.value)} ${units[figure.unknown ?? ""] ?? ""}`} options={[{ id: "T", label: "T" }, { id: "f", label: "ν" }, ...(f.setup === "pendulum" ? [{ id: "l", label: "l" }] : [{ id: "m", label: "m" }, { id: "k", label: "k" }])]} />
      <div className="flex flex-wrap gap-2">
        <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
        <IconToggle on={figure.show?.graph !== false} onChange={(on) => set({ show: { ...figure.show, graph: on ? undefined : false } })} symbol="∿" label={t("os_graph")} />
      </div>
    </div>
  );
}
