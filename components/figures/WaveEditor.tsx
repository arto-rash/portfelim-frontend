"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { WAVE_LIMITS, renderWave, waveFacts } from "@/lib/figures/wave";
import type { WaveFigure } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { HEAD } from "./kit/controls";
import { Choice } from "./kit/Choice";
import { MoreSection } from "./kit/MoreSection";
import { NumberField } from "./NumberField";
import { controlCompactClasses } from "@/components/ui/Field";

/**
 * A wave set up as the problem gives it: transverse or longitudinal, its
 * wavelength, amplitude and period. The teacher picks what the student finds
 * (λ, A, T, frequency, speed); the drawing writes "?" for it and the editor
 * shows what it comes to.
 */

export const WAVE_STARTER: WaveFigure = { v: 1, kind: "wave", wave: "transverse", axis: "x", length: 4, amplitude: 0.5, period: 2, unknown: "v", show: { values: true } };

const input = `w-20 ${controlCompactClasses}`;
const nameInput = `w-16 ${controlCompactClasses}`;
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);

export function WaveEditor({ figure, onChange }: { figure: WaveFigure; onChange: (next: WaveFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderWave(figure), [figure]);
  const w = useMemo(() => waveFacts(figure), [figure]);
  const set = (patch: Partial<WaveFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  const cm = !!figure.cm;
  const unknown = figure.unknown ?? "";
  const longitudinal = figure.wave === "longitudinal";
  const byTime = figure.axis === "t" && !longitudinal;
  const len = (v: number) => Math.round((cm ? v * 100 : v) * 10000) / 10000;
  const lenUnit = cm ? U.cm : U.m;

  // What can be found, by the kind of drawing; f and v need the period.
  const quantities = [
    ...(byTime ? [] : [{ key: "lambda", book: "λ", unit: lenUnit, value: (v: number) => len(v) }]),
    ...(longitudinal ? [] : [{ key: "A", book: "A", unit: lenUnit, value: (v: number) => len(v) }]),
    { key: "T", book: "T", unit: U.s, value: (v: number) => v },
    { key: "f", book: "f", unit: U.hz, value: (v: number) => v },
    ...(byTime ? [] : [{ key: "v", book: "v", unit: U.ms, value: (v: number) => v }]),
  ];
  const asked = quantities.find((q) => q.key === unknown);
  const named = (q: { key: string; book: string }) => figure.labels?.[q.key]?.trim() || q.book;
  const setName = (key: string, text: string) => {
    const labels = { ...figure.labels, [key]: text.slice(0, 12) };
    if (!text.trim()) delete labels[key];
    set({ labels: Object.keys(labels).length ? labels : undefined });
  };

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={longitudinal ? "longitudinal" : "transverse"} label={t("phys_tab_wave")} onChange={(v) => set({ wave: v, axis: v === "longitudinal" ? undefined : figure.axis })} options={[{ id: "transverse", label: t("wave_transverse") }, { id: "longitudinal", label: t("wave_longitudinal") }]} />
      {!longitudinal && <Choice value={byTime ? "t" : "x"} label={t("phys_tab_wave")} onChange={(v) => set({ axis: v })} options={[{ id: "x", label: t("wave_by_x") }, { id: "t", label: t("wave_by_t") }]} />}

      <div
        data-figure-editor="wave"
        className="max-w-[520px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />

      <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
        {!byTime && (
          <label className="flex items-center gap-1.5">
            <i>λ</i>
            <NumberField value={len(w.length)} min={0} max={len(WAVE_LIMITS.length[1])} onChange={(n) => n > 0 && set({ length: cm ? n / 100 : n })} className={input} ariaLabel="λ" />
            {lenUnit}
          </label>
        )}
        {!longitudinal && (
          <label className="flex items-center gap-1.5">
            <i>A</i>
            <NumberField value={len(w.amplitude)} min={0} max={len(WAVE_LIMITS.amplitude[1])} onChange={(n) => n > 0 && set({ amplitude: cm ? n / 100 : n })} className={input} ariaLabel="A" />
            {lenUnit}
          </label>
        )}
        <label className="flex items-center gap-1.5">
          <i>T</i>
          <NumberField value={w.period ?? 0} min={0} max={WAVE_LIMITS.period[1]} onChange={(n) => set({ period: n > 0 ? n : undefined })} className={input} ariaLabel="T" />
          {U.s}
        </label>
        <label className="flex items-center gap-1.5">
          {t("wave_cycles")}
          <NumberField value={figure.cycles ?? 2} min={WAVE_LIMITS.cycles[0]} max={WAVE_LIMITS.cycles[1]} onChange={(n) => set({ cycles: Math.round(n) })} className={input} ariaLabel={t("wave_cycles")} />
        </label>
      </div>

      <div className="space-y-1.5">
        <p className={HEAD}>{t("mach_find")}</p>
        <Choice value={asked ? unknown : ""} label={t("mach_find")} onChange={(id) => set({ unknown: id || undefined })} options={[...quantities.map((q) => ({ id: q.key, label: <i>{named(q)}</i> })), { id: "", label: t("mach_none") }]} />
        {asked && <p className="text-sm text-ink-secondary">{w.value !== null ? <>{t("mach_answer")}: <span className="font-medium text-ink">{num(asked.value(w.value))} {asked.unit}</span></> : <span className="text-danger">{t("wave_need_t")}</span>}</p>}
      </div>

      <div className="flex flex-wrap gap-2">
        <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
        {!longitudinal && <IconToggle on={figure.show?.grid !== false} onChange={(on) => set({ show: { ...figure.show, grid: on ? undefined : false } })} symbol="#" label={t("proj_grid")} />}
      </div>

      <MoreSection>
        <Choice value={cm ? "cm" : "m"} label={t("mach_lengths")} onChange={(v) => set({ cm: v === "cm" || undefined })} options={[{ id: "m", label: U.m }, { id: "cm", label: U.cm }]} />
        <IconToggle on={figure.show?.dims !== false} onChange={(on) => set({ show: { ...figure.show, dims: on ? undefined : false } })} symbol="↔" label={t("mach_dims")} />
        <div className="space-y-1.5">
          <p className={HEAD}>{t("mach_names")}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-ink-secondary">
            {quantities.map((q) => (
              <label key={q.key} className="flex items-center gap-1.5">
                <i className="min-w-6">{q.book}</i>→
                <input type="text" value={figure.labels?.[q.key] ?? ""} placeholder={q.book} maxLength={12} onChange={(e) => setName(q.key, e.target.value)} className={nameInput} aria-label={`${t("mach_names")}: ${q.book}`} />
              </label>
            ))}
          </div>
        </div>
      </MoreSection>
    </div>
  );
}
