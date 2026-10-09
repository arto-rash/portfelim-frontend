"use client";

import { useMemo } from "react";
import { Plus, X } from "lucide-react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { renderConstruction } from "@/lib/figures/construction";
import { DIRECTIONS, SCENES, SCENE_DEFAULTS, buildScene, type Force, type PhysicsParams } from "@/lib/figures/physicsScene";
import type { ConstructionFigure } from "@/lib/figures/types";
import { NumberField } from "./NumberField";

/**
 * A physics drawing set up the way a teacher thinks of it: which scene (a
 * body on a slope, on a floor, on a thread; a lens; a mirror), which forces
 * act and which way, what the lens and the object are like. The drawing is
 * built from that (lib/figures/physicsScene, the same builder the AI's
 * scenes use); "Sərbəst redaktə" hands it to the construction canvas for
 * anything the templates cannot say.
 */

const input = "rounded border border-slate-200 bg-white px-2 py-1 text-sm text-slate-700 outline-none focus:border-brand-500";

const chip = (on: boolean) =>
  `rounded-full border px-2.5 py-1 text-xs ${on ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"}`;

export function PhysicsEditor({ figure, onChange }: { figure: ConstructionFigure; onChange: (next: ConstructionFigure) => void }) {
  const { t } = useI18n();
  const p: PhysicsParams = figure.scene ?? SCENE_DEFAULTS.incline;
  const rendered = useMemo(() => renderConstruction(figure), [figure]);
  const set = (patch: Partial<PhysicsParams>) => onChange(buildScene({ ...p, ...patch }, figure.alt));
  const forces = p.forces ?? [];
  const body = p.scene === "incline" || p.scene === "floor" || p.scene === "hanging";
  const setForce = (i: number, f: Partial<Force>) => set({ forces: forces.map((x, k) => (k === i ? { ...x, ...f } : x)) });

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap gap-1.5">
        {SCENES.map((scene) => (
          <button key={scene} type="button" onClick={() => onChange(buildScene(SCENE_DEFAULTS[scene], figure.alt))} className={chip(p.scene === scene)}>
            {t(`fig_ph_${scene}` as MessageKey)}
          </button>
        ))}
      </div>

      <div
        data-figure-editor="physics"
        className="max-w-[480px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />

      {body && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
            {p.scene === "incline" && (
              <>
                <label className="flex items-center gap-1">
                  {t("fig_ph_angle")}
                  <NumberField value={p.angle} min={5} max={70} onChange={(angle) => set({ angle })} className="w-14" ariaLabel={t("fig_ph_angle")} />°
                </label>
                <label className="flex items-center gap-1">
                  {t("fig_ph_angle_label")}
                  <input value={p.angle_label ?? ""} onChange={(e) => set({ angle_label: e.target.value })} placeholder="α" className={`${input} w-14`} />
                </label>
              </>
            )}
            <label className="flex items-center gap-1">
              {t("fig_ph_body_label")}
              <input value={p.body_label ?? ""} onChange={(e) => set({ body_label: e.target.value })} placeholder="m" className={`${input} w-14`} />
            </label>
          </div>

          <div>
            <div className="mb-1 text-xs font-semibold text-slate-500">{t("fig_ph_forces")}</div>
            <div className="space-y-1.5">
              {forces.map((f, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <input value={f.label} onChange={(e) => setForce(i, { label: e.target.value })} placeholder="F" className={`${input} w-20`} aria-label={t("fig_ph_force_label")} />
                  <select value={f.direction} onChange={(e) => setForce(i, { direction: e.target.value as Force["direction"] })} className={input}>
                    {DIRECTIONS.filter((d) => p.scene === "incline" || !["normal", "along_up", "along_down"].includes(d)).map((d) => (
                      <option key={d} value={d}>
                        {t(`fig_ph_dir_${d}` as MessageKey)}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1">
                    {t("fig_ph_size")}
                    <input
                      type="range"
                      min={0.6}
                      max={5}
                      step={0.1}
                      value={f.size ?? 2.4}
                      onChange={(e) => setForce(i, { size: Number(e.target.value) })}
                      className="w-24 accent-brand-600"
                    />
                  </label>
                  <button type="button" aria-label={t("fig_remove")} onClick={() => set({ forces: forces.filter((_, k) => k !== i) })} className="text-slate-400 hover:text-red-600">
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
            {forces.length < 6 && (
              <button
                type="button"
                onClick={() => set({ forces: [...forces, { label: "F", direction: "right" }] })}
                className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand-600"
              >
                <Plus size={12} /> {t("fig_ph_add_force")}
              </button>
            )}
          </div>
        </div>
      )}

      {(p.scene === "lens" || p.scene === "mirror") && (
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
          {p.scene === "lens" && (
            <>
              <span className="inline-flex gap-1">
                {(["converging", "diverging"] as const).map((k) => (
                  <button key={k} type="button" onClick={() => set({ lens: k })} className={chip((p.lens ?? "converging") === k)}>
                    {t(`fig_ph_${k}` as MessageKey)}
                  </button>
                ))}
              </span>
              <label className="flex items-center gap-1">
                F
                <NumberField value={p.focal} min={0.5} max={20} onChange={(focal) => set({ focal })} className="w-14" ariaLabel="F" />
              </label>
            </>
          )}
          <label className="flex items-center gap-1">
            {t("fig_ph_distance")}
            <NumberField value={p.distance} min={0.2} max={60} onChange={(distance) => set({ distance })} className="w-14" ariaLabel={t("fig_ph_distance")} />
          </label>
          <label className="flex items-center gap-1">
            {t("fig_ph_height")}
            <NumberField value={p.height} min={0.1} max={30} onChange={(height) => set({ height })} className="w-14" ariaLabel={t("fig_ph_height")} />
          </label>
          <label className="flex items-center gap-1.5 text-sm text-slate-600">
            <input type="checkbox" checked={p.rays !== false} onChange={(e) => set({ rays: e.target.checked })} />
            {t("fig_ph_rays")}
          </label>
          <label className="flex items-center gap-1.5 text-sm text-slate-600">
            <input type="checkbox" checked={!!p.show_image} onChange={(e) => set({ show_image: e.target.checked })} />
            {t("fig_ph_show_image")}
          </label>
        </div>
      )}

      <button
        type="button"
        onClick={() => onChange({ ...figure, scene: undefined })}
        className="text-xs text-slate-500 hover:text-brand-600"
        title={t("fig_ph_free_hint")}
      >
        {t("fig_ph_free")} →
      </button>
    </div>
  );
}
