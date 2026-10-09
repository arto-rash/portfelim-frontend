"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { clampZoom, renderMap, type MapZoom } from "@/lib/figures/map";
import type { MapFigure } from "@/lib/figures/types";
import { useI18n } from "@/lib/i18n";

/**
 * A map on screen that can be looked at closely: the wheel (after a click on
 * the map, so scrolling the page past it still scrolls) or a trackpad pinch,
 * two fingers on a phone, or the + and − buttons zoom in about the pointer;
 * dragging moves around. Each view is drawn again (lib/figures/map), so names
 * appear as places grow and lines stay fine. A tap that did not drag is a
 * click, for the editor (onTap), in the current view's coordinates.
 */

const START: MapZoom = { k: 1, x: 0, y: 0 };

type Props = {
  figure: MapFigure;
  className?: string;
  /** A click on the map (not a drag), at a point of the drawn view. */
  onTap?: (x: number, y: number, zoom: MapZoom) => void;
  /** The pointer over the map, or null when it leaves. */
  onHover?: (point: { x: number; y: number; zoom: MapZoom } | null) => void;
  /** Redraws when this changes (map data that just arrived). */
  version?: number;
  "data-figure-editor"?: string;
};

export function ZoomableMap({ figure, className = "", onTap, onHover, version = 0, ...rest }: Props) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState<MapZoom>(START);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` redraws once the data is in
  const rendered = useMemo(() => renderMap(figure, zoom), [figure, zoom, version]);
  const size = useRef({ w: 1, h: 1 });
  useEffect(() => {
    if (rendered) size.current = { w: rendered.width, h: rendered.height };
  }, [rendered]);

  // A new map (another area, detail or style) starts whole.
  const shape = `${figure.area}|${figure.detail ?? ""}|${figure.style ?? ""}`;
  const [shapeSeen, setShapeSeen] = useState(shape);
  if (shapeSeen !== shape) {
    setShapeSeen(shape);
    setZoom(START);
  }

  const zoomRef = useRef(zoom);
  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);
  const figureRef = useRef(figure);
  useEffect(() => {
    figureRef.current = figure;
  }, [figure]);

  const toPx = (e: { clientX: number; clientY: number }): [number, number] => {
    const r = box.current!.getBoundingClientRect();
    return [((e.clientX - r.left) * size.current.w) / r.width, ((e.clientY - r.top) * size.current.h) / r.height];
  };

  /** `factor` closer about a point of the view, which stays under the pointer. */
  const about = (z: MapZoom, [sx, sy]: [number, number], factor: number): MapZoom => {
    const k = z.k * factor;
    return clampZoom(figureRef.current, { k, x: z.x + sx / z.k - sx / k, y: z.y + sy / z.k - sy / k });
  };

  const engaged = useRef(false);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !engaged.current) return;
      e.preventDefault();
      setZoom(about(zoomRef.current, toPx(e), Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!rendered]);

  const pointers = useRef(new Map<number, [number, number]>());
  const gesture = useRef<{ kind: "drag"; at: [number, number]; from: MapZoom; moved: boolean } | { kind: "pinch"; d: number; mid: [number, number]; from: MapZoom } | null>(null);

  function onPointerDown(e: React.PointerEvent) {
    engaged.current = true;
    const p = toPx(e);
    pointers.current.set(e.pointerId, p);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current = { kind: "pinch", d: Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], from: zoom };
    } else {
      gesture.current = { kind: "drag", at: p, from: zoom, moved: false };
    }
  }

  function onPointerMove(e: React.PointerEvent) {
    const p = toPx(e);
    const g = gesture.current;
    if (pointers.current.has(e.pointerId)) pointers.current.set(e.pointerId, p);
    if (g?.kind === "pinch" && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const mid: [number, number] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      // Zoom about where the fingers began, then follow their middle.
      const k = g.from.k * (d / g.d);
      const anchor = [g.from.x + g.mid[0] / g.from.k, g.from.y + g.mid[1] / g.from.k];
      setZoom(clampZoom(figure, { k, x: anchor[0] - mid[0] / k, y: anchor[1] - mid[1] / k }));
      return;
    }
    if (g?.kind === "drag") {
      const [dx, dy] = [p[0] - g.at[0], p[1] - g.at[1]];
      if (!g.moved && Math.hypot(dx, dy) > 5) g.moved = true;
      if (g.moved && g.from.k > 1) setZoom(clampZoom(figure, { ...g.from, x: g.from.x - dx / g.from.k, y: g.from.y - dy / g.from.k }));
      return;
    }
    onHover?.({ x: p[0], y: p[1], zoom });
  }

  function onPointerUp(e: React.PointerEvent) {
    const g = gesture.current;
    pointers.current.delete(e.pointerId);
    if (g?.kind === "drag" && !g.moved && e.type === "pointerup") {
      const p = toPx(e);
      onTap?.(p[0], p[1], zoom);
    }
    gesture.current = null;
  }

  if (!rendered) return null;
  const close = zoom.k > 1.01;
  const step = (factor: number) => setZoom(about(zoom, [rendered.width / 2, rendered.height / 2], factor));

  return (
    <div className={`relative ${className}`}>
      <div
        ref={box}
        {...rest}
        data-zoom={zoom.k.toFixed(2)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onPointerLeave={() => {
          engaged.current = false;
          onHover?.(null);
        }}
        // Up close, one finger moves the map; at full size it scrolls the page as usual.
        style={{ touchAction: close ? "none" : "pan-y" }}
        className={`select-none overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${
          onTap ? "cursor-crosshair" : close ? "cursor-grab active:cursor-grabbing" : ""
        }`}
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />
      <div className="absolute right-1.5 top-1.5 flex flex-col overflow-hidden rounded-md border border-slate-200 bg-white/90 shadow-sm">
        <button type="button" title={t("fig_c_zoom_in")} aria-label={t("fig_c_zoom_in")} onClick={() => step(1.5)} className="p-1 text-slate-600 hover:bg-slate-100">
          <Plus size={14} />
        </button>
        <button type="button" title={t("fig_c_zoom_out")} aria-label={t("fig_c_zoom_out")} onClick={() => step(1 / 1.5)} disabled={!close} className="border-t border-slate-200 p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-40">
          <Minus size={14} />
        </button>
        {close && (
          <button type="button" title={t("fig_map_whole")} aria-label={t("fig_map_whole")} onClick={() => setZoom(START)} className="border-t border-slate-200 p-1 text-slate-600 hover:bg-slate-100">
            <RotateCcw size={14} />
          </button>
        )}
      </div>
    </div>
  );
}
