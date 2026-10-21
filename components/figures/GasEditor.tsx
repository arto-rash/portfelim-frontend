"use client";

import { useMemo } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { GAS_LIMITS, gasFacts, renderGas } from "@/lib/figures/gas";
import type { GasFigure, GasProcess } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { HEAD } from "./kit/controls";
import { Choice } from "./kit/Choice";
import { AddButton } from "./kit/Buttons";
import { NumberField } from "./NumberField";
import { controlCompactClasses } from "@/components/ui/Field";

/** A gas's first state and up to three steps (isothermal, isobaric, isochoric), on the axes the teacher picks. */

export const GAS_STARTER: GasFigure = { v: 1, kind: "gas", axes: "pV", start: { p: 100, V: 2, T: 300 }, steps: [{ process: "isobaric", to: 6 }], unknown: "work" };

const input = `w-20 ${controlCompactClasses}`;
const num = (n: number) => formatNumber(Math.round(n * 100) / 100);

export function GasEditor({ figure, onChange }: { figure: GasFigure; onChange: (next: GasFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderGas(figure), [figure]);
  const f = useMemo(() => gasFacts(figure), [figure]);
  const set = (patch: Partial<GasFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  const steps = (figure.steps ?? []).slice(0, GAS_LIMITS.steps);
  const unknown = figure.unknown ?? "";
  const m = /^([pVT])([1-4])$/.exec(unknown);
  const what = unknown === "work" ? "work" : m ? m[1] : "", which = m ? m[2] : String(f.states.length);
  const unitOf: Record<string, string> = { p: U.kpa, V: U.l, T: U.K, work: U.J };

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={figure.axes} label={t("phys_tab_gas")} onChange={(axes) => set({ axes })} options={[{ id: "pV", label: "p–V" }, { id: "VT", label: "V–T" }, { id: "pT", label: "p–T" }]} />
      <div data-figure-editor="gas" className="max-w-[480px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
        <span className="font-medium text-ink">1</span>
        {(["p", "V", "T"] as const).map((k) => (
          <label key={k} className="flex items-center gap-1.5">
            <i>{k}</i>
            <NumberField value={f.states[0][k]} min={0} max={1e6} onChange={(n) => n > 0 && set({ start: { ...f.states[0], [k]: n } })} className={input} ariaLabel={`${k}1`} />
            {unitOf[k]}
          </label>
        ))}
      </div>
      <div className="space-y-1.5 text-sm text-ink-secondary">
        {steps.map((s, i) => (
          <div key={i} className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-ink">{i + 1}→{i + 2}</span>
            <Choice<GasProcess> value={s.process} label={t("gas_process")} onChange={(process) => set({ steps: steps.map((x, j) => (j === i ? { process, to: process === "isochoric" ? f.states[i].T * 2 : f.states[i].V * 2 } : x)) })} options={(["isothermal", "isobaric", "isochoric"] as const).map((id) => ({ id, label: t(`gas_${id}`) }))} />
            <i>{s.process === "isochoric" ? "T" : "V"}</i>
            <NumberField value={s.to} min={0} max={1e6} onChange={(to) => to > 0 && set({ steps: steps.map((x, j) => (j === i ? { ...x, to } : x)) })} className={input} ariaLabel={`${i + 2}`} />
            {s.process === "isochoric" ? U.K : U.l}
            {steps.length > 1 && (
              <button type="button" aria-label={t("fig_remove")} onClick={() => set({ steps: steps.filter((_, j) => j !== i), unknown: undefined })} className="grid h-11 w-11 place-items-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-danger md:h-9 md:w-9">
                <X size={16} aria-hidden />
              </button>
            )}
          </div>
        ))}
        {steps.length < GAS_LIMITS.steps && <AddButton label={t("gas_step")} onClick={() => set({ steps: [...steps, { process: "isochoric", to: f.states[f.states.length - 1].T / 2 }] })} />}
      </div>
      <div className="space-y-1.5">
        <p className={HEAD}>{t("mach_find")}</p>
        <Choice value={what} label={t("mach_find")} onChange={(w) => set({ unknown: w === "work" ? "work" : w ? `${w}${which}` : undefined })} options={[{ id: "p", label: <i>p</i> }, { id: "V", label: <i>V</i> }, { id: "T", label: <i>T</i> }, { id: "work", label: <i>A</i> }, { id: "", label: t("mach_none") }]} />
        {what && what !== "work" && <Choice value={which} label={t("en_point")} onChange={(n) => set({ unknown: `${what}${n}` })} options={f.states.map((_, i) => ({ id: String(i + 1), label: String(i + 1) }))} />}
        {what && f.value !== null && <p className="text-sm text-ink-secondary">{t("mach_answer")}: <span className="font-medium text-ink">{num(f.value)} {unitOf[what]}</span></p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
        <IconToggle on={figure.show?.grid !== false} onChange={(on) => set({ show: { ...figure.show, grid: on ? undefined : false } })} symbol="#" label={t("proj_grid")} />
      </div>
    </div>
  );
}
