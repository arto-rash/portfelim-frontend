"use client";

import { useMemo } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { OHM_LIMITS, ohmFacts, renderOhm } from "@/lib/figures/ohm";
import type { OhmFigure } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { HEAD } from "./kit/controls";
import { Choice } from "./kit/Choice";
import { AddButton } from "./kit/Buttons";
import { MoreSection } from "./kit/MoreSection";
import { Names } from "./kit/Names";
import { NumberField } from "./NumberField";
import { controlCompactClasses } from "@/components/ui/Field";

/**
 * A circuit with its numbers: the source's voltage and one to three
 * resistors in series or in parallel, an ammeter and a voltmeter. The
 * teacher picks what the student finds; Ohm's law gives the answer.
 */

export const OHM_STARTER: OhmFigure = { v: 1, kind: "ohm", wiring: "series", resistors: [4, 6], voltage: 12, unknown: "I", show: { values: true } };

const input = `w-20 ${controlCompactClasses}`;
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);
const SUB = ["₁", "₂", "₃"];

export function OhmEditor({ figure, onChange }: { figure: OhmFigure; onChange: (next: OhmFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderOhm(figure), [figure]);
  const f = useMemo(() => ohmFacts(figure), [figure]);
  const set = (patch: Partial<OhmFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  const unknown = figure.unknown ?? "";
  const quantities = [
    { key: "I", book: "I", unit: U.A },
    { key: "U", book: "U", unit: U.V },
    ...(f.wiring === "series" ? [{ key: "U1", book: "U₁", unit: U.V }] : []),
    ...(f.resistors.length > 1 ? [{ key: "R", book: "R", unit: U.ohm }] : []),
    ...f.resistors.map((_, i) => ({ key: `R${i + 1}`, book: `R${SUB[i]}`, unit: U.ohm })),
  ];
  const asked = quantities.find((q) => q.key === unknown);

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={f.wiring} label={t("phys_tab_ohm")} onChange={(wiring) => set({ wiring, unknown: wiring === "parallel" && unknown === "U1" ? undefined : unknown || undefined })} options={[{ id: "series", label: t("ohm_series") }, { id: "parallel", label: t("ohm_parallel") }]} />
      <div data-figure-editor="ohm" className="max-w-[480px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />

      <div className="space-y-1.5 text-sm text-ink-secondary">
        <label className="flex items-center gap-1.5">
          <i>U</i>
          <NumberField value={f.voltage} min={OHM_LIMITS.u[0]} max={OHM_LIMITS.u[1]} onChange={(voltage) => voltage > 0 && set({ voltage })} className={input} ariaLabel="U" />
          {U.V}
        </label>
        {f.resistors.map((r, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <i className="w-6">R{SUB[i]}</i>
            <NumberField value={r} min={OHM_LIMITS.r[0]} max={OHM_LIMITS.r[1]} onChange={(n) => n > 0 && set({ resistors: f.resistors.map((x, j) => (j === i ? n : x)) })} className={input} ariaLabel={`R${i + 1}`} />
            {U.ohm}
            {f.resistors.length > 1 && (
              <button type="button" aria-label={t("fig_remove")} onClick={() => set({ resistors: f.resistors.filter((_, j) => j !== i), unknown: undefined })} className="grid h-11 w-11 place-items-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-danger md:h-9 md:w-9">
                <X size={16} aria-hidden />
              </button>
            )}
          </div>
        ))}
        {f.resistors.length < OHM_LIMITS.resistors && <AddButton label={t("ohm_add")} onClick={() => set({ resistors: [...f.resistors, 10] })} />}
      </div>

      <div className="space-y-1.5">
        <p className={HEAD}>{t("mach_find")}</p>
        <Choice value={asked ? unknown : ""} label={t("mach_find")} onChange={(id) => set({ unknown: id || undefined })} options={[...quantities.map((q) => ({ id: q.key, label: <i>{figure.labels?.[q.key]?.trim() || q.book}</i> })), { id: "", label: t("mach_none") }]} />
        {asked && f.value !== null && <p className="text-sm text-ink-secondary">{t("mach_answer")}: <span className="font-medium text-ink">{num(f.value)} {asked.unit}</span></p>}
      </div>

      <div className="flex flex-wrap gap-2">
        <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
        <IconToggle on={figure.show?.ammeter !== false} onChange={(on) => set({ show: { ...figure.show, ammeter: on ? undefined : false } })} symbol="A" label={t("ohm_ammeter")} />
        <IconToggle on={figure.show?.voltmeter !== false} onChange={(on) => set({ show: { ...figure.show, voltmeter: on ? undefined : false } })} symbol="V" label={t("ohm_voltmeter")} />
      </div>

      <MoreSection>
        <Names quantities={quantities} labels={figure.labels} onChange={(labels) => set({ labels })} />
      </MoreSection>
    </div>
  );
}
