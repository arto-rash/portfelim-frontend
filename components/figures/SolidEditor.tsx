"use client";

import { useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { FillPicker } from "./FillPicker";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { DEFAULT_DIMS, DEFAULT_VIEW, SOLID_SIZE, renderSolid } from "@/lib/figures/solid";
import type { SolidFigure, SolidShape } from "@/lib/figures/types";

/**
 * Editing a 3D solid: turn it by dragging, size it with sliders, name its
 * dimensions ("5 sm", "r", "h = 8"), choose which lines to show. The preview
 * is the renderer the quiz and the PDF use, so the angle the teacher picks
 * is the angle students see.
 */

type DimKey = "a" | "b" | "c" | "r" | "r2" | "h";
type LabelKey = DimKey | "d" | "l";

const SHAPES: SolidShape[] = ["cube", "cuboid", "cylinder", "cone", "sphere", "hemisphere", "pyramid4", "pyramid3", "prism3", "frustum"];

/** What each shape can be sized by, and what can be written on it. */
const DIMS: Record<SolidShape, DimKey[]> = {
  cube: [],
  cuboid: ["a", "b", "c"],
  cylinder: ["r", "h"],
  cone: ["r", "h"],
  sphere: [],
  hemisphere: [],
  pyramid4: ["a", "h"],
  pyramid3: ["a", "h"],
  prism3: ["a", "h"],
  frustum: ["r", "r2", "h"],
};
const LABELS: Record<SolidShape, LabelKey[]> = {
  cube: ["a", "d"],
  cuboid: ["a", "b", "c", "d"],
  cylinder: ["r", "h"],
  cone: ["r", "h", "l"],
  sphere: ["r"],
  hemisphere: ["r"],
  pyramid4: ["a", "h"],
  pyramid3: ["a", "h"],
  prism3: ["a", "h"],
  frustum: ["r", "r2", "h"],
};
const ROUND: SolidShape[] = ["cylinder", "cone", "frustum", "sphere", "hemisphere"];

const input =
  "w-full rounded border border-slate-200 bg-white px-2 py-1 text-sm text-slate-700 outline-none focus:border-brand-500";

export function SolidEditor({ figure, onChange }: { figure: SolidFigure; onChange: (next: SolidFigure) => void }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; view: { azimuth: number; elevation: number } } | null>(null);
  const [dragging, setDragging] = useState(false);

  const view = figure.view ?? DEFAULT_VIEW;
  const rendered = useMemo(() => renderSolid(figure), [figure]);
  const set = (patch: Partial<SolidFigure>) => onChange({ ...figure, ...patch });

  function onPointerDown(e: React.PointerEvent) {
    drag.current = { x: e.clientX, y: e.clientY, view };
    setDragging(true);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  /** Sideways turns it about its axis, up and down tilts it; half a degree per pixel. */
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    let azimuth = d.view.azimuth - (e.clientX - d.x) * 0.5;
    azimuth = ((((azimuth + 180) % 360) + 360) % 360) - 180;
    const elevation = Math.max(-60, Math.min(85, d.view.elevation + (e.clientY - d.y) * 0.5));
    set({ view: { azimuth: Math.round(azimuth), elevation: Math.round(elevation) } });
  }

  function onPointerUp() {
    drag.current = null;
    setDragging(false);
  }

  const dims = { ...DEFAULT_DIMS[figure.shape], ...(figure.dims ?? {}) };
  const labels = figure.labels ?? {};

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="relative">
        <div
          ref={box}
          data-figure-editor="solid"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={`max-w-[480px] touch-none select-none overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
          style={{ aspectRatio: `${SOLID_SIZE.width} / ${SOLID_SIZE.height}` }}
          dangerouslySetInnerHTML={{ __html: rendered.svg }}
        />
        {figure.view && (
          <button
            type="button"
            onClick={() => set({ view: undefined })}
            className="absolute left-2 top-2 inline-flex items-center gap-1 rounded bg-white/90 px-2 py-1 text-xs text-slate-600 shadow-sm hover:text-brand-600"
          >
            <RotateCcw size={12} /> {t("fig_reset_view")}
          </button>
        )}
      </div>
      <p className="text-xs text-slate-400">{t("fig_solid_hint")}</p>

      <div className="flex flex-wrap gap-1.5">
        {SHAPES.map((shape) => (
          <button
            key={shape}
            type="button"
            onClick={() => set({ shape, dims: undefined, labels: undefined })}
            className={`rounded-full border px-2.5 py-1 text-xs ${
              figure.shape === shape ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
            }`}
          >
            {t(`fig_shape_${shape}` as MessageKey)}
          </button>
        ))}
      </div>

      {DIMS[figure.shape].length > 0 && (
        <div className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
          {DIMS[figure.shape].map((key) => (
            <label key={key} className="block text-xs text-slate-500">
              {t(`fig_dim_${key}` as MessageKey)}
              <input
                type="range"
                min={1}
                max={12}
                step={0.5}
                value={dims[key] ?? 4}
                onChange={(e) => set({ dims: { ...dims, [key]: Number(e.target.value) } })}
                className="mt-1 w-full accent-brand-600"
              />
            </label>
          ))}
        </div>
      )}

      <div>
        <div className="mb-1 text-xs font-semibold text-slate-500">{t("fig_labels")}</div>
        <div className="grid gap-2 sm:grid-cols-2">
          {LABELS[figure.shape].map((key) => (
            <label key={key} className="flex items-center gap-2 text-xs text-slate-500">
              <span className="w-24 shrink-0">{t(`fig_dim_${key}` as MessageKey)}</span>
              <input
                value={labels[key] ?? ""}
                onChange={(e) => set({ labels: { ...labels, [key]: e.target.value || undefined } })}
                placeholder={key === "r2" ? "r" : key}
                className={input}
              />
            </label>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm text-slate-600">
        <Toggle on={figure.show?.hidden !== false} onChange={(v) => set({ show: { ...figure.show, hidden: v } })} label={t("fig_show_hidden")} />
        {ROUND.includes(figure.shape) && (
          <Toggle on={figure.show?.radius ?? labels.r !== undefined} onChange={(v) => set({ show: { ...figure.show, radius: v } })} label={t("fig_show_radius")} />
        )}
        {figure.shape !== "sphere" && figure.shape !== "cube" && figure.shape !== "cuboid" && (
          <Toggle on={figure.show?.height ?? labels.h !== undefined} onChange={(v) => set({ show: { ...figure.show, height: v } })} label={t("fig_show_height")} />
        )}
        {(figure.shape === "cube" || figure.shape === "cuboid") && (
          <Toggle on={figure.show?.diagonal ?? labels.d !== undefined} onChange={(v) => set({ show: { ...figure.show, diagonal: v } })} label={t("fig_show_diagonal")} />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-600">
        <span className="flex items-center gap-2">
          {t("fig_fill")}: <FillPicker value={figure.fill} onChange={(fill) => set({ fill })} />
        </span>
        <Toggle on={!!figure.explore} onChange={(v) => set({ explore: v || undefined })} label={t("fig_explore_solid")} />
      </div>
    </div>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}
