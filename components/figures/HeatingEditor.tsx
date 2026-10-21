"use client";

import { useMemo } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { HEATING_LIMITS, heatingFacts, renderHeating } from "@/lib/figures/heating";
import type { HeatingFigure } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { HEAD } from "./kit/controls";
import { AddButton } from "./kit/Buttons";
import { NumberField } from "./NumberField";
import { controlCompactClasses } from "@/components/ui/Field";

/**
 * A heating or cooling curve typed in as its corner points (time,
 * temperature). Under it, the flat pieces — the changes of state — with
 * their temperature and how long they last, for the question and its key.
 */

export const HEATING_STARTER: HeatingFigure = { v: 1, kind: "heating", points: [[0, -20], [4, 0], [10, 0], [16, 100], [22, 100]], letters: true };

const input = `w-20 ${controlCompactClasses}`;
const num = (n: number) => formatNumber(Math.round(n * 100) / 100);

export function HeatingEditor({ figure, onChange }: { figure: HeatingFigure; onChange: (next: HeatingFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderHeating(figure), [figure]);
  const { pts, plateaus } = useMemo(() => heatingFacts(figure), [figure]);
  const set = (patch: Partial<HeatingFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  const raw = Array.isArray(figure.points) ? figure.points : pts;
  const setPoint = (i: number, j: 0 | 1, n: number) => set({ points: raw.map((p, k) => (k === i ? ((j === 0 ? [n, p[1]] : [p[0], n]) as [number, number]) : p)) });

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <div
        data-figure-editor="heating"
        className="max-w-[480px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />

      <div className="space-y-1.5">
        <p className={HEAD}>{t("motion_points")}</p>
        {raw.map((p, i) => (
          <div key={i} className="flex items-center gap-2 text-sm text-ink-secondary">
            {figure.letters && <span className="w-4 font-medium text-ink">{"ABCDEFGH"[i]}</span>}
            <i>τ</i>
            <NumberField value={p[0]} min={0} max={HEATING_LIMITS.t[1]} onChange={(n) => setPoint(i, 0, n)} className={input} ariaLabel={`τ ${i + 1}`} />
            <span className="w-8">{U.min}</span>
            <i>t</i>
            <NumberField value={p[1]} min={HEATING_LIMITS.temp[0]} max={HEATING_LIMITS.temp[1]} onChange={(n) => setPoint(i, 1, n)} className={input} ariaLabel={`t ${i + 1}`} />
            <span className="w-6">°C</span>
            {raw.length > 2 && (
              <button type="button" aria-label={t("fig_remove")} onClick={() => set({ points: raw.filter((_, k) => k !== i) })} className="grid h-11 w-11 place-items-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-danger md:h-9 md:w-9">
                <X size={16} aria-hidden />
              </button>
            )}
          </div>
        ))}
        {raw.length < HEATING_LIMITS.points && <AddButton label={t("fig_stats_add_row")} onClick={() => set({ points: [...raw, [pts[pts.length - 1][0] + 4, pts[pts.length - 1][1]]] })} />}
      </div>

      {plateaus.length > 0 && (
        <p className="text-sm text-ink-secondary">
          {t("heat_flat")}: {plateaus.map((p) => `${figure.letters ? `${p.letters[0]}${p.letters[1]} ` : ""}${num(p.temp)} °C (${num(p.from)}–${num(p.to)} ${U.min})`).join(" · ")}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <IconToggle on={!!figure.letters} onChange={(on) => set({ letters: on || undefined })} symbol="AB" label={t("heat_letters")} />
        <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
        <IconToggle on={figure.show?.grid !== false} onChange={(on) => set({ show: { ...figure.show, grid: on ? undefined : false } })} symbol="#" label={t("proj_grid")} />
      </div>
    </div>
  );
}
