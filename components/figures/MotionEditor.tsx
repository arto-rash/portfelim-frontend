"use client";

import { useMemo } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { MOTION_LIMITS, areaUnder, motionPoints, renderMotion, slopes } from "@/lib/figures/motion";
import type { MotionFigure, MotionGraph } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { HEAD, tile } from "./kit/controls";
import { AddButton } from "./kit/Buttons";
import { NumberField } from "./NumberField";
import { controlCompactClasses } from "@/components/ui/Field";

/**
 * A motion graph typed in as its corner points (time, value): s–t, v–t or
 * a–t. Under it, what the pieces mean (speeds or accelerations), and on a
 * v–t graph the distance over a stretch, shaded on the drawing.
 */

export const MOTION_STARTER: MotionFigure = { v: 1, kind: "motion", graph: "v", points: [[0, 0], [4, 8], [10, 8], [12, 0]] };

const input = `w-20 ${controlCompactClasses}`;
const num = (n: number) => formatNumber(Math.round(n * 100) / 100);


export function MotionEditor({ figure, onChange }: { figure: MotionFigure; onChange: (next: MotionFigure) => void }) {
  const { t, lang } = useI18n();
  const U = unitsFor(figure.lang ?? lang);
  const UNIT: Record<MotionGraph, string> = { s: U.m, v: U.ms, a: U.ms2 };
  const rendered = useMemo(() => renderMotion(figure), [figure]);
  const pts = useMemo(() => motionPoints(figure), [figure]);
  const show = figure.show ?? {};
  // The units are spelt in the teacher's language from the first change on.
  const set = (patch: Partial<MotionFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const raw = Array.isArray(figure.points) ? figure.points : pts;
  const setPoint = (i: number, j: 0 | 1, n: number) => set({ points: raw.map((p, k) => (k === i ? ((j === 0 ? [n, p[1]] : [p[0], n]) as [number, number]) : p)) });
  const tEnd = pts[pts.length - 1][0];

  // What the pieces mean: the speed on each piece of an s–t graph, the acceleration on a v–t graph.
  const meaning = figure.graph === "a" ? null : slopes(pts).map((k, i) => `${num(pts[i][0])}–${num(pts[i + 1][0])} ${U.s}: ${num(k)} ${figure.graph === "s" ? U.ms : U.ms2}`);

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <div
        data-figure-editor="motion"
        className="max-w-[480px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />

      <div role="radiogroup" aria-label={t("motion_graph")} className="flex flex-wrap gap-2">
        {(["s", "v", "a"] as const).map((g) => (
          <button key={g} type="button" role="radio" aria-checked={figure.graph === g} onClick={() => set({ graph: g, shade: g === "v" ? figure.shade : undefined })} className={`${tile(figure.graph === g)} min-h-11 px-4 text-sm font-semibold md:min-h-9`}>
            <span className="whitespace-nowrap"><i>{g}</i>–<i>t</i></span>
          </button>
        ))}
      </div>

      <div className="space-y-1.5">
        <p className={HEAD}>{t("motion_points")}</p>
        <div className="space-y-1.5">
          {raw.map((p, i) => (
            <div key={i} className="flex items-center gap-2 text-sm text-ink-secondary">
              <i>t</i>
              <NumberField value={p[0]} min={0} max={MOTION_LIMITS.t[1]} onChange={(n) => setPoint(i, 0, n)} className={input} ariaLabel={`t ${i + 1}`} />
              <span className="w-6">{U.s}</span>
              <i>{figure.graph}</i>
              <NumberField value={p[1]} min={MOTION_LIMITS.value[0]} max={MOTION_LIMITS.value[1]} onChange={(n) => setPoint(i, 1, n)} className={input} ariaLabel={`${figure.graph} ${i + 1}`} />
              <span className="w-10">{UNIT[figure.graph]}</span>
              {raw.length > 2 && (
                <button type="button" aria-label={t("fig_remove")} onClick={() => set({ points: raw.filter((_, k) => k !== i) })} className="grid h-11 w-11 place-items-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-danger md:h-9 md:w-9">
                  <X size={16} aria-hidden />
                </button>
              )}
            </div>
          ))}
        </div>
        {raw.length < MOTION_LIMITS.points && (
          <AddButton label={t("fig_stats_add_row")} onClick={() => set({ points: [...raw, [Math.round(tEnd + 2), pts[pts.length - 1][1]]] })} />
        )}
      </div>

      {meaning && <p className="text-sm text-ink-secondary">{t(figure.graph === "s" ? "motion_speeds" : "motion_accels")}: {meaning.join(" · ")}</p>}

      <div className="flex flex-wrap gap-2">
        <IconToggle on={!!show.values} onChange={(on) => set({ show: { ...show, values: on } })} symbol="12" label={t("proj_values")} />
        <IconToggle on={show.grid !== false} onChange={(on) => set({ show: { ...show, grid: on } })} symbol="#" label={t("proj_grid")} />
        {figure.graph === "v" && <IconToggle on={!!figure.shade} onChange={(on) => set({ shade: on ? [pts[0][0], tEnd] : undefined })} symbol="S" label={t("motion_area")} />}
      </div>

      {figure.graph === "v" && figure.shade && (
        <div className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
          <NumberField value={figure.shade[0]} min={0} max={tEnd} onChange={(n) => set({ shade: [n, figure.shade![1]] })} className={input} ariaLabel={t("motion_from")} />
          –
          <NumberField value={figure.shade[1]} min={0} max={tEnd} onChange={(n) => set({ shade: [figure.shade![0], n] })} className={input} ariaLabel={t("motion_to")} />
          {U.s}: <span className="font-medium text-ink">S = {num(areaUnder(pts, figure.shade[0], figure.shade[1]))} {U.m}</span>
        </div>
      )}
    </div>
  );
}
