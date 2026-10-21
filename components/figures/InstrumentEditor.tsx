"use client";

import { useMemo } from "react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { INSTRUMENT_SCALES, instrumentFacts, instrumentUnit, renderInstrument } from "@/lib/figures/instrument";
import type { InstrumentFigure, InstrumentType } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { Choice } from "./kit/Choice";
import { Fields } from "./kit/Fields";
import { Finds } from "./kit/Finds";
import { MoreSection } from "./kit/MoreSection";

/** A measuring instrument and what it shows; its scale under "More". The question: the reading or the division. */

export const INSTRUMENT_STARTER: InstrumentFigure = { v: 1, kind: "instrument", instrument: "cylinder", value: 65, unknown: "reading" };
const START_VALUE: Record<InstrumentType, number> = { cylinder: 65, dynamometer: 2.4, thermometer: 23, ammeter: 1.6, voltmeter: 4.5, ruler: 7.4, stopwatch: 37 };
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);

export function InstrumentEditor({ figure, onChange }: { figure: InstrumentFigure; onChange: (next: InstrumentFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderInstrument(figure), [figure]);
  const f = useMemo(() => instrumentFacts(figure), [figure]);
  const set = (patch: Partial<InstrumentFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const unit = instrumentUnit(f.kind, unitsFor(figure.lang ?? lang));
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice<InstrumentType> value={f.kind} label={t("phys_tab_instrument")} onChange={(instrument) => onChange({ v: 1, kind: "instrument", instrument, value: START_VALUE[instrument], start: instrument === "ruler" ? 2 : undefined, unknown: figure.unknown, lang: figure.lang ?? lang })}
        options={(Object.keys(INSTRUMENT_SCALES) as InstrumentType[]).map((id) => ({ id, label: t(`in_${id}` as MessageKey) }))} />
      <div data-figure-editor="instrument" className="max-w-[460px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      <Fields fields={[...(f.kind === "ruler" ? [{ book: t("in_from"), value: f.start, unit, min: f.min, max: f.max, onChange: (start: number) => set({ start }) }] : []), { book: f.kind === "ruler" ? t("in_to") : t("in_shows"), value: f.value, unit, min: f.min, max: f.max, onChange: (value: number) => set({ value }) }]} />
      <Finds value={figure.unknown ?? ""} onChange={(id) => set({ unknown: id || undefined })} answer={f.answer === null ? null : `${num(f.answer)} ${unit}`} options={[{ id: "reading", label: t("in_reading") }, { id: "division", label: t("in_division") }]} />
      <MoreSection>
        <Fields fields={[
          { book: t("in_min"), value: f.min, min: -1e6, max: 1e6, onChange: (min) => set({ min }) },
          { book: t("in_max"), value: f.max, min: -1e6, max: 1e6, onChange: (max) => set({ max }) },
          { book: t("in_step"), value: f.step, onChange: (step) => step > 0 && set({ step }) },
          { book: t("in_minor"), value: f.minor, min: 1, max: 10, onChange: (minor) => set({ minor: Math.round(minor) }) },
        ]} />
      </MoreSection>
    </div>
  );
}
