"use client";

import { useMemo, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { autoView, paramValues } from "@/lib/figures/graph";
import { renderFigure } from "@/lib/figures/render";
import { DEFAULT_VIEW } from "@/lib/figures/solid";
import type { GraphFigure, SolidFigure } from "@/lib/figures/types";

/**
 * A figure the student may play with in the quiz, when the teacher allowed
 * it: a graph's parameters on sliders (the window stays put, so the curve
 * is seen to move), a solid turned by dragging. Nothing is saved; "Sıfırla"
 * brings back the teacher's figure, which is also what paper shows.
 */
export function ExploreFigure({ figure, className = "" }: { figure: GraphFigure | SolidFigure; className?: string }) {
  return figure.kind === "graph" ? <ExploreGraph figure={figure} className={className} /> : <ExploreSolid figure={figure} className={className} />;
}

const frame = "max-w-[480px] overflow-hidden rounded-lg border border-line bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full";

function ExploreGraph({ figure, className }: { figure: GraphFigure; className: string }) {
  const { t } = useI18n();
  const start = useMemo(() => paramValues(figure), [figure]);
  const view = useMemo(() => figure.view ?? autoView(figure), [figure]);
  const [values, setValues] = useState(start);
  const params = useMemo(() => figure.params ?? [], [figure]);
  const rendered = useMemo(() => renderFigure({ ...figure, view, params: params.map((p) => ({ ...p, value: values[p.name] ?? p.value })) }), [figure, view, params, values]);
  const changed = params.some((p) => values[p.name] !== start[p.name]);

  return (
    <div className={className} data-figure="graph" data-explore>
      <div className={frame} dangerouslySetInnerHTML={{ __html: rendered?.svg ?? "" }} />
      <div className="mt-2 max-w-[480px] space-y-1.5">
        {params.map((p) => (
          <label key={p.name} className="flex items-center gap-3 text-sm text-ink">
            <span className="w-20 shrink-0 font-medium italic">
              {p.name} = {values[p.name]}
            </span>
            <input
              type="range"
              min={p.min}
              max={p.max}
              step={(p.max - p.min) / 100}
              value={values[p.name] ?? p.value}
              onChange={(e) => setValues({ ...values, [p.name]: Math.round(Number(e.target.value) * 100) / 100 })}
              className="w-full accent-brand-600"
            />
          </label>
        ))}
        <div className="flex items-center justify-between text-xs text-ink-muted">
          <span>{t("fig_explore_hint")}</span>
          {changed && (
            <button type="button" onClick={() => setValues(start)} className="inline-flex items-center gap-1 hover:text-brand-600">
              <RotateCcw size={12} /> {t("fig_reset_view")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function ExploreSolid({ figure, className }: { figure: SolidFigure; className: string }) {
  const { t } = useI18n();
  const start = figure.view ?? DEFAULT_VIEW;
  const [view, setView] = useState(start);
  const drag = useRef<{ x: number; y: number; view: typeof start } | null>(null);
  const [dragging, setDragging] = useState(false);
  const rendered = useMemo(() => renderFigure({ ...figure, view }), [figure, view]);

  return (
    <div className={className} data-figure="solid" data-explore>
      <div
        className={`${frame} touch-none select-none ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
        onPointerDown={(e) => {
          drag.current = { x: e.clientX, y: e.clientY, view };
          setDragging(true);
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d) return;
          let azimuth = d.view.azimuth - (e.clientX - d.x) * 0.5;
          azimuth = ((((azimuth + 180) % 360) + 360) % 360) - 180;
          setView({ azimuth: Math.round(azimuth), elevation: Math.round(Math.max(-60, Math.min(85, d.view.elevation + (e.clientY - d.y) * 0.5))) });
        }}
        onPointerUp={() => {
          drag.current = null;
          setDragging(false);
        }}
        onPointerCancel={() => {
          drag.current = null;
          setDragging(false);
        }}
        dangerouslySetInnerHTML={{ __html: rendered?.svg ?? "" }}
      />
      <div className="mt-1 flex max-w-[480px] items-center justify-between text-xs text-ink-muted">
        <span>{t("fig_explore_turn")}</span>
        {(view.azimuth !== start.azimuth || view.elevation !== start.elevation) && (
          <button type="button" onClick={() => setView(start)} className="inline-flex items-center gap-1 hover:text-brand-600">
            <RotateCcw size={12} /> {t("fig_reset_view")}
          </button>
        )}
      </div>
    </div>
  );
}
