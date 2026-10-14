"use client";

import { useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { FillPicker } from "./FillPicker";
import { IconTabs, type EditorTab } from "./kit/IconTabs";
import { IconToggle } from "./kit/IconToggle";
import { KindTiles } from "./kit/KindTiles";
import { PlaneIcon } from "./kit/icons";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { DEFAULT_SHAPE_DIMS, DEFAULT_VERTICES, SHAPE_SIZE, renderShape, repairShape, shapeLayout, shapePoints } from "@/lib/figures/shape";
import { shapeToConstruction } from "@/lib/figures/shapeToConstruction";
import type { ConstructionFigure, PlaneShape, ShapeFigure } from "@/lib/figures/types";
import { controlCompactClasses } from "@/components/ui/Field";

/**
 * Editing a plane figure: pick the shape, size it with sliders, name its
 * corners, write on its sides and angles — or drag a corner anywhere, which
 * frees the shape from its measurements until "Sıfırla" brings them back.
 * The preview is the renderer students and paper get.
 */

type DimKey = "a" | "b" | "c" | "r" | "h" | "n" | "angle";

const SHAPES: PlaneShape[] = ["triangle", "right_triangle", "circle", "rectangle", "square", "parallelogram", "trapezoid", "polygon"];

const DIMS: Record<PlaneShape, DimKey[]> = {
  triangle: ["a", "b", "c"],
  right_triangle: ["a", "b"],
  circle: [],
  rectangle: ["a", "b"],
  square: [],
  parallelogram: ["a", "b", "angle"],
  trapezoid: ["a", "b", "h"],
  polygon: ["n"],
};
const RANGE: Record<DimKey, [number, number, number]> = {
  a: [1, 12, 0.5], b: [1, 12, 0.5], c: [1, 12, 0.5], r: [1, 12, 0.5], h: [1, 12, 0.5], n: [3, 12, 1], angle: [20, 160, 5],
};
/** The marks a shape can show, as the books letter them. */
const SHOW_SYMBOL = { height: "h", diagonal: "d", radius: "r", chord: "AB", diameter: "D" } as const;

const SHOW: Record<PlaneShape, ("height" | "diagonal" | "radius" | "chord" | "diameter")[]> = {
  triangle: ["height"],
  right_triangle: [],
  circle: ["radius", "diameter", "chord"],
  rectangle: ["diagonal"],
  square: ["diagonal"],
  parallelogram: ["height", "diagonal"],
  trapezoid: ["height", "diagonal"],
  polygon: [],
};

const input = `w-full ${controlCompactClasses}`;

export function ShapeEditor({ figure, onChange, onConstruction }: { figure: ShapeFigure; onChange: (next: ShapeFigure) => void; onConstruction?: (next: ConstructionFigure) => void }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);

  const rendered = useMemo(() => renderShape(figure), [figure]);
  const layout = useMemo(() => shapeLayout(figure), [figure]);
  const set = (patch: Partial<ShapeFigure>) => onChange({ ...figure, ...patch });
  const [tab, setTab] = useState<EditorTab>("data");
  const current = tab === "show" && !SHOW[figure.shape].length ? "data" : tab;

  const corners = figure.shape === "circle" ? [] : (shapePoints(figure) ?? []);
  const n = corners.length;
  const dims = { ...DEFAULT_SHAPE_DIMS[figure.shape], ...(figure.dims ?? {}) };
  const names = figure.vertices ?? DEFAULT_VERTICES[figure.shape].slice(0, n || 1);

  function toPx(clientX: number, clientY: number): [number, number] {
    const rect = box.current!.getBoundingClientRect();
    return [((clientX - rect.left) * SHAPE_SIZE.width) / rect.width, ((clientY - rect.top) * SHAPE_SIZE.height) / rect.height];
  }

  function onPointerDown(e: React.PointerEvent) {
    if (!n) return;
    const [x, y] = toPx(e.clientX, e.clientY);
    const hit = corners.findIndex((p) => {
      const [px, py] = layout.px(p);
      return Math.hypot(px - x, py - y) < 16;
    });
    if (hit < 0) return;
    drag.current = hit;
    setDragging(true);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent) {
    if (drag.current === null) return;
    const [x, y] = layout.unpx(toPx(e.clientX, e.clientY));
    const points = corners.map((p, i): [number, number] => (i === drag.current ? [Math.round(x * 10) / 10, Math.round(y * 10) / 10] : p));
    set({ points });
  }

  function onPointerUp() {
    drag.current = null;
    setDragging(false);
  }

  const list = (key: "vertices" | "sides" | "angles", i: number, value: string) => {
    const current = [...(figure[key] ?? (key === "vertices" ? names : []))];
    while (current.length <= i) current.push("");
    current[i] = value;
    set({ [key]: current });
  };

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <div className="relative">
        <div
          ref={box}
          data-figure-editor="shape"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          className={`max-w-[480px] touch-none select-none overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${dragging ? "cursor-grabbing" : n ? "cursor-pointer" : ""}`}
          dangerouslySetInnerHTML={{ __html: rendered?.svg ?? "" }}
        />
        {figure.points && (
          <button
            type="button"
            onClick={() => set({ points: undefined })}
            className="absolute left-2 top-2 inline-flex items-center gap-1 rounded bg-white/90 px-2 py-1 text-xs text-slate-600 shadow-sm hover:text-brand-600"
          >
            <RotateCcw size={12} /> {t("fig_reset_view")}
          </button>
        )}
      </div>
      {n > 0 && <p className="text-xs text-slate-400">{t("fig_shape_hint")}</p>}

      <KindTiles
        label={t("fig_kind")}
        value={figure.shape}
        onChange={(shape) => set({ shape, dims: undefined, points: undefined, vertices: undefined, sides: undefined, angles: undefined, show: undefined })}
        items={SHAPES.map((shape) => ({ id: shape, label: t(`fig_plane_${shape}` as MessageKey), icon: PlaneIcon[shape]() }))}
      />

      <IconTabs value={current} onChange={setTab} tabs={SHOW[figure.shape].length ? ["data", "look", "show"] : ["data", "look"]} />

      {current === "data" && (
      <div className="space-y-3">
      {!figure.points && DIMS[figure.shape].length > 0 && (
        <div className="grid gap-x-4 gap-y-2 sm:grid-cols-3">
          {DIMS[figure.shape].map((key) => {
            const [min, max, step] = RANGE[key];
            return (
              <label key={key} className="block text-xs text-slate-500">
                {t(`fig_pdim_${key}` as MessageKey)}: {dims[key]}
                {key === "angle" ? "°" : ""}
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={step}
                  value={dims[key] ?? min}
                  onChange={(e) => {
                    const next: ShapeFigure = { ...figure, dims: { ...dims, [key]: Number(e.target.value) } };
                    // Sides that cannot close are fixed at once, keeping the one just moved.
                    onChange(key === "a" || key === "b" || key === "c" ? repairShape(next, { side: key }) : next);
                  }}
                  className="mt-1 w-full accent-brand-600"
                />
              </label>
            );
          })}
        </div>
      )}

      {n > 0 && (
        <div className="overflow-x-auto">
          <table className="text-xs text-slate-500">
            <thead>
              <tr>
                <th className="pb-1 pr-2 text-left font-semibold">{t("fig_corner")}</th>
                <th className="pb-1 pr-2 text-left font-semibold">{t("fig_side")}</th>
                <th className="pb-1 text-left font-semibold">{t("fig_angle")}</th>
              </tr>
            </thead>
            <tbody>
              {corners.map((_, i) => (
                <tr key={i}>
                  <td className="pb-1 pr-2">
                    <input value={names[i] ?? ""} onChange={(e) => list("vertices", i, e.target.value)} className={`${input} w-14`} />
                  </td>
                  <td className="pb-1 pr-2">
                    <input
                      value={figure.sides?.[i] ?? ""}
                      onChange={(e) => list("sides", i, e.target.value)}
                      placeholder={`${names[i] ?? ""}${names[(i + 1) % n] ?? ""}`}
                      className={`${input} w-28`}
                    />
                  </td>
                  <td className="pb-1">
                    <input
                      value={figure.angles?.[i] ?? ""}
                      onChange={(e) => {
                        const angles = [...(figure.angles ?? [])];
                        while (angles.length <= i) angles.push("");
                        angles[i] = e.target.value;
                        // An angle that leaves no room for the others takes it from the other written one.
                        onChange(repairShape({ ...figure, angles }, { angle: i }));
                      }}
                      placeholder="α, 60°"
                      className={`${input} w-24`}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-1 text-xs text-slate-400">{t("fig_angle_hint")}</p>
        </div>
      )}

      {figure.shape === "circle" && (
        <div className="grid gap-2 sm:grid-cols-3">
          <label className="text-xs text-slate-500">
            {t("fig_corner")}
            <input value={names[0] ?? ""} onChange={(e) => list("vertices", 0, e.target.value)} className={input} />
          </label>
          <label className="text-xs text-slate-500">
            {t("fig_dim_r")}
            <input value={figure.sides?.[0] ?? ""} onChange={(e) => list("sides", 0, e.target.value)} placeholder="r" className={input} />
          </label>
          <label className="text-xs text-slate-500">
            {t("fig_chord")}
            <input value={figure.sides?.[1] ?? ""} onChange={(e) => list("sides", 1, e.target.value)} placeholder="AB" className={input} />
          </label>
        </div>
      )}

      {onConstruction && (
        <button type="button" onClick={() => onConstruction(shapeToConstruction(figure))} className="inline-flex min-h-11 items-center text-sm text-ink-muted hover:text-brand-600 md:min-h-8">
          {t("fig_to_construction")} →
        </button>
      )}
      </div>
      )}

      {current === "look" && <FillPicker value={figure.fill} onChange={(fill) => set({ fill })} />}

      {current === "show" && SHOW[figure.shape].length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {SHOW[figure.shape].map((key) => (
              <IconToggle key={key} on={!!figure.show?.[key]} onChange={(on) => set({ show: { ...figure.show, [key]: on } })} symbol={SHOW_SYMBOL[key]} label={t(`fig_show_${key}` as MessageKey)} />
            ))}
          </div>
          {(figure.show?.height || figure.show?.diagonal) && n > 0 && (
            <input value={figure.sides?.[n] ?? ""} onChange={(e) => list("sides", n, e.target.value)} placeholder={figure.show?.height ? "h" : "d"} className={`${input} w-24`} />
          )}
        </div>
      )}
    </div>
  );
}
