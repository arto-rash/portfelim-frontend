"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Maximize2, Plus, X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { ExpressionInput } from "./ExpressionInput";
import { FillPicker } from "./FillPicker";
import { Switch } from "@/components/ui/Switch";
import { lookOf } from "@/lib/figures/look";
import { IconTabs, type EditorTab } from "./kit/IconTabs";
import { IconToggle } from "./kit/IconToggle";
import { StyleSheet } from "./kit/StyleSheet";
import { ElementList } from "./kit/Buttons";
import { graphElements, withGraphLook } from "./kit/elements";
import { NumberField } from "./NumberField";
import { paramsIn } from "@/lib/figures/expr";
import { formulaText, readFormula, typeFormula, withArea, withoutArea } from "@/lib/figures/integral";
import { resolveCurves, withoutFunction } from "@/lib/figures/curves";
import { GRAPH_SIZE, autoView, graphLayout, paramStep, renderGraph } from "@/lib/figures/graph";
import type { GraphFigure, GraphView } from "@/lib/figures/types";
import { controlCompactClasses } from "@/components/ui/Field";

/**
 * Editing a function graph, directly on the picture: drag the paper to move
 * it, scroll (or pinch) to zoom, drag a point to put it somewhere else; and
 * beside it, the functions and points as text, checked as they are typed.
 *
 * Every change is a new spec handed up at once — the parent owns the figure,
 * this only shapes it. The preview is the same renderer the quiz and the PDF
 * use, so what the teacher arranges here is what students and paper get.
 */

const MAX_FUNCTIONS = 5;

/** "(0; 0) (4; 12,5)" — points as Azerbaijani textbooks write them, decimal commas allowed. */
export function parsePoints(text: string): [number, number][] {
  return [...text.matchAll(/\(\s*(-?\d+(?:[.,]\d+)?)\s*;\s*(-?\d+(?:[.,]\d+)?)\s*\)/g)].map((m) => [Number(m[1].replace(",", ".")), Number(m[2].replace(",", "."))]);
}

/**
 * The parameters follow the expressions: a letter like a, b, k used in them
 * gets a value (1 to start) and a range; one no longer used goes. Without
 * any, nothing can be explored.
 */
function withParams(fig: GraphFigure): GraphFigure {
  const names = [...new Set((fig.functions ?? []).flatMap((f) => paramsIn(f.expr)))];
  if (!names.length) return { ...fig, params: undefined, explore: undefined };
  const old = new Map((fig.params ?? []).map((p) => [p.name, p]));
  return { ...fig, params: names.map((name) => old.get(name) ?? { name, value: 1, min: -5, max: 5 }) };
}

const formatPoints = (pts: [number, number][]) => pts.map(([x, y]) => `(${x}; ${y})`).join(" ");
const MAX_POINTS = 30;

/** The same box without a width of its own: for fields that sit side by side in a row. */
const fieldBox = "rounded border border-slate-200 bg-white px-2 py-1 text-sm text-slate-700 outline-none focus:border-brand-500";

const input = `w-full ${controlCompactClasses}`;

/** Coordinates as a teacher would type them: one decimal at most. */
const snap = (v: number) => Math.round(v * 10) / 10;
/** A curve's number as a subscript: y₁, y₂… */
const SUB = ["", "₁", "₂", "₃", "₄", "₅", "₆", "₇", "₈", "₉"];

export function GraphEditor({ figure, onChange }: { figure: GraphFigure; onChange: (next: GraphFigure) => void }) {
  const { t } = useI18n();
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: "pan" | "point"; index: number; startX: number; startY: number; view: GraphView } | null>(null);
  const [dragging, setDragging] = useState(false);

  const view = figure.view ?? autoView(figure);
  const rendered = useMemo(() => renderGraph({ ...figure, view }), [figure, view]);
  const layout = useMemo(() => graphLayout({ ...figure, view }), [figure, view]);

  const set = (patch: Partial<GraphFigure>) => onChange(withParams({ ...figure, ...patch }));
  const [typed, setTyped] = useState<Record<number, string>>({});
  const [tab, setTab] = useState<EditorTab>("data");
  /** The curve, broken line or point whose look is being chosen. */
  const [styling, setStyling] = useState<string | null>(null);
  const elements = graphElements(figure);
  const active = elements.find((e) => e.key === styling);
  /** Whether the pointer moved since it went down: a still press is a tap that picks what it hit. */
  const moved = useRef(false);


  /** Client coordinates to the figure's own pixel space (it is scaled to fit). */
  function toPx(clientX: number, clientY: number): [number, number] {
    const rect = box.current!.getBoundingClientRect();
    return [((clientX - rect.left) * GRAPH_SIZE.width) / rect.width, ((clientY - rect.top) * GRAPH_SIZE.height) / rect.height];
  }

  function onPointerDown(e: React.PointerEvent) {
    const [px, py] = toPx(e.clientX, e.clientY);
    // A point under the pointer (within 12 px) is grabbed; otherwise the paper is.
    const hit = (figure.points ?? []).findIndex((p) => {
      const [x, y] = layout.px(p.x, p.y);
      return Math.hypot(x - px, y - py) < 12;
    });
    drag.current = { mode: hit >= 0 ? "point" : "pan", index: hit, startX: px, startY: py, view };
    moved.current = false;
    setDragging(true);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current;
    if (!d) return;
    const [px, py] = toPx(e.clientX, e.clientY);
    if (!moved.current && Math.hypot(px - d.startX, py - d.startY) < 4) return;
    moved.current = true;
    if (d.mode === "point") {
      const [x, y] = layout.unpx(px, py);
      const points = [...(figure.points ?? [])];
      points[d.index] = { ...points[d.index], x: snap(x), y: snap(y) };
      set({ points });
    } else {
      const start = graphLayout({ ...figure, view: d.view });
      const [x0, y0] = start.unpx(d.startX, d.startY);
      const [x1, y1] = start.unpx(px, py);
      const dx = x0 - x1;
      const dy = y0 - y1;
      set({ view: { xmin: d.view.xmin + dx, xmax: d.view.xmax + dx, ymin: d.view.ymin + dy, ymax: d.view.ymax + dy } });
    }
  }

  function onPointerUp(e?: React.PointerEvent) {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    // A tap (no drag) on a curve, line or point opens its look.
    if (d && !moved.current && e) {
      if (d.mode === "point") return setStyling(`pt:${d.index}`);
      const under = document.elementsFromPoint(e.clientX, e.clientY).map((el) => el.getAttribute("data-el")).find(Boolean);
      if (under) setStyling(under);
    }
  }

  /** Zoom about the pointer, so what is under it stays under it. */
  function onWheel(e: WheelEvent) {
    e.preventDefault();
    const [px, py] = toPx(e.clientX, e.clientY);
    const [cx, cy] = layout.unpx(px, py);
    const k = Math.exp(Math.max(-0.5, Math.min(0.5, e.deltaY * 0.002)));
    const next = {
      xmin: cx - (cx - view.xmin) * k,
      xmax: cx + (view.xmax - cx) * k,
      ymin: cy - (cy - view.ymin) * k,
      ymax: cy + (view.ymax - cy) * k,
    };
    if (next.xmax - next.xmin < 0.5 || next.xmax - next.xmin > 400) return;
    set({ view: next });
  }

  // React's wheel listeners are passive and cannot stop the page scrolling,
  // so zoom listens natively; the ref keeps it on the latest closure.
  const wheel = useRef(onWheel);
  useEffect(() => {
    wheel.current = onWheel;
  });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const listener = (e: WheelEvent) => wheel.current(e);
    el.addEventListener("wheel", listener, { passive: false });
    return () => el.removeEventListener("wheel", listener);
  }, []);

  const functions = figure.functions ?? [];
  const curves = useMemo(() => resolveCurves(figure), [figure]);
  /** What each formula field last sent: shown as typed while it still means what the figure holds. */
  const fieldText = (fi: number) => {
    const f = functions[fi];
    const text = typed[fi];
    if (text === undefined) return formulaText(f);
    const now = typeFormula(figure, fi, text).functions![fi];
    return now.expr === f.expr && JSON.stringify(now.integral) === JSON.stringify(f.integral) ? text : formulaText(f);
  };
  const segments = figure.segments ?? [];
  const points = figure.points ?? [];

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <div className="relative">
        <div
          ref={box}
          data-figure-editor="graph"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => onPointerUp()}
          className={`max-w-[480px] touch-none select-none overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${dragging ? "cursor-grabbing" : "cursor-grab"}`}
          dangerouslySetInnerHTML={{ __html: rendered.svg }}
        />
        {figure.view && (
          <button
            type="button"
            onClick={() => set({ view: undefined })}
            title={t("fig_autofit")}
            className="absolute left-2 top-2 inline-flex items-center gap-1 rounded bg-white/90 px-2 py-1 text-xs text-slate-600 shadow-sm hover:text-brand-600"
          >
            <Maximize2 size={12} /> {t("fig_autofit")}
          </button>
        )}
      </div>
      {active && (
        <StyleSheet
          name={active.name}
          rows={active.rows}
          look={lookOf(active.look, active.index, active.base)}
          onChange={(patch) => onChange(withGraphLook(figure, active.key, patch))}
          onClose={() => setStyling(null)}
        />
      )}
      <p className="text-xs text-ink-muted">{t("fig_graph_hint")}</p>

      <IconTabs value={tab} onChange={setTab} />

      {tab === "data" && (
      <div className="space-y-3">
      <div>
        <div className="mb-1 text-xs font-semibold text-slate-500">{t("fig_functions")}</div>
        <div className="space-y-2">
          {functions.map((f, fi) => {
            const read = readFormula(f.expr);
            const curve = curves[fi];
            const error =
              read.kind === "error"
                ? t(read.reason === "limits" ? "fig_integral_limits" : read.reason === "integrand" ? "fig_integral_integrand" : "fig_expr_unsupported")
                : !f.expr.trim() || !curve?.error
                  ? null
                  : curve.error.code === "ref"
                    ? t("fig_ref_missing")
                    : curve.error.code === "cycle"
                      ? t("fig_ref_cycle")
                      : curve.error.message;
            return (
              <div key={fi}>
                {/* On a phone the curve's name goes under the formula, which keeps the full width;
                    the worked-out "= …" sits right under the formula either way. */}
                <div className="flex flex-wrap items-start gap-x-2 gap-y-1">
                  {/* Its name, which other curves use: y₁, y₂… */}
                  <span className="mt-2 shrink-0 text-sm italic text-slate-500">
                    y{SUB[fi + 1]} =
                  </span>
                  <ExpressionInput
                    value={fieldText(fi)}
                    onChange={(text) => {
                      setTyped((all) => ({ ...all, [fi]: text }));
                      set(typeFormula(figure, fi, text));
                    }}
                    invalid={!!error}
                    placeholder={t("fig_expr_ph")}
                  />
                  <ExpressionInput
                    compact
                    className="order-3 w-full basis-full pl-9 sm:order-none sm:w-40 sm:basis-auto sm:shrink-0 sm:pl-0"
                    value={f.label ?? ""}
                    onChange={(label) => set({ functions: functions.map((g, gi) => (gi === fi ? { ...g, label: label || undefined } : g)) })}
                    placeholder={t("fig_label_ph")}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setTyped({});
                      set(withoutFunction(figure, fi));
                    }}
                    aria-label={t("fig_remove")}
                    className="mt-2 shrink-0 text-slate-400 hover:text-red-600"
                  >
                    <X size={15} />
                  </button>
                  {error && <div className="order-2 basis-full pl-9 text-xs text-red-600 sm:order-last">{error}</div>}
                  {!error && curve?.shown && <div className="order-2 basis-full break-words pl-9 text-sm text-slate-600 sm:order-last">= {curve.shown}</div>}
                </div>
              </div>
            );
          })}
        </div>
        {functions.length > 1 && <p className="mt-1 text-xs text-slate-400">{t("fig_curves_hint")}</p>}
        <div className="mt-1.5 flex gap-4">
          {functions.length < MAX_FUNCTIONS && (
            <button
              type="button"
              onClick={() => set({ functions: [...functions, { expr: "" }] })}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand-600"
            >
              <Plus size={12} /> {t("fig_add_function")}
            </button>
          )}
          {segments.length < MAX_FUNCTIONS && (
            <button
              type="button"
              onClick={() => set({ segments: [...segments, { points: [[0, 0], [4, 12], [10, 12], [14, 0]] }] })}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand-600"
            >
              <Plus size={12} /> {t("fig_add_segment")}
            </button>
          )}
        </div>
      </div>

      {functions.length > 0 && (
        <div>
          {(figure.areas?.length ?? 0) > 0 && <div className="mb-1 text-xs font-semibold text-slate-500">{t("fig_areas")}</div>}
          <div className="space-y-1.5">
            {(figure.areas ?? []).map((area, ai) => {
              const patch = (q: Partial<typeof area>) => set(withArea(figure, ai, { ...area, ...q }));
              const curve = (i: number) => functions[i]?.label || `y${i + 1} = ${functions[i]?.expr ?? ""}`;
              return (
                <div key={ai} className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                  <select value={area.fn} onChange={(e) => patch({ fn: Number(e.target.value) })} className={`${fieldBox} max-w-[11rem]`}>
                    {functions.map((_, i) => (
                      <option key={i} value={i}>
                        {curve(i)}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs text-slate-400">{t("fig_area_and")}</span>
                  <select value={area.other ?? ""} onChange={(e) => patch({ other: e.target.value === "" ? undefined : Number(e.target.value) })} className={`${fieldBox} max-w-[11rem]`}>
                    <option value="">{t("fig_area_axis")}</option>
                    {functions.map((_, i) =>
                      i === area.fn ? null : (
                        <option key={i} value={i}>
                          {curve(i)}
                        </option>
                      ),
                    )}
                  </select>
                  <span className="text-xs text-slate-400">x:</span>
                  <NumberField value={area.from} onChange={(from) => patch({ from })} className="w-16" ariaLabel="x₁" />
                  <span className="text-xs text-slate-400">…</span>
                  <NumberField value={area.to} onChange={(to) => patch({ to })} className="w-16" ariaLabel="x₂" />
                  <FillPicker compact value={area.fill} onChange={(fill) => patch({ fill })} />
                  <button type="button" aria-label={t("fig_remove")} onClick={() => set(withoutArea(figure, ai))} className="text-slate-400 hover:text-red-600">
                    <X size={15} />
                  </button>
                </div>
              );
            })}
          </div>
          {(figure.areas?.length ?? 0) < 3 && (
            <button
              type="button"
              onClick={() => set({ areas: [...(figure.areas ?? []), { fn: 0, from: snap(view.xmin + (view.xmax - view.xmin) * 0.4), to: snap(view.xmin + (view.xmax - view.xmin) * 0.6) }] })}
              className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand-600"
            >
              <Plus size={12} /> {t("fig_add_area")}
            </button>
          )}
        </div>
      )}

      {(figure.params?.length ?? 0) > 0 && (
        <div>
          <div className="mb-1 text-xs font-semibold text-slate-500">{t("fig_params")}</div>
          <div className="space-y-1.5">
            {figure.params!.map((prm, pi) => {
              const patch = (q: Partial<typeof prm>) => set({ params: figure.params!.map((x, k) => (k === pi ? { ...x, ...q } : x)) });
              return (
                <div key={prm.name} className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
                  <span className="w-16 italic">
                    {prm.name} = {prm.value}
                  </span>
                  <input
                    type="range"
                    min={prm.min}
                    max={prm.max}
                    step={paramStep(prm)}
                    value={prm.value}
                    onChange={(e) => patch({ value: Number(Number(e.target.value).toFixed(4)) })}
                    className="w-40 accent-brand-600"
                  />
                  <span className="flex items-center gap-1 text-xs text-slate-400">
                    <NumberField value={prm.min} max={prm.max - 1e-9} onChange={(min) => patch({ min, value: Math.max(min, prm.value) })} className="w-16" ariaLabel="min" />
                    …
                    <NumberField value={prm.max} min={prm.min + 1e-9} onChange={(max) => patch({ max, value: Math.min(max, prm.value) })} className="w-16" ariaLabel="max" />
                  </span>
                </div>
              );
            })}
          </div>
          <div className="mt-2">
            <Switch checked={!!figure.explore} onChange={(on) => set({ explore: on || undefined })} label={t("fig_explore_graph")} />
          </div>
        </div>
      )}

      {segments.length > 0 && (
        <div>
          <div className="mb-1 text-xs font-semibold text-slate-500">{t("fig_segments")}</div>
          <div className="space-y-1.5">
            {segments.map((sg, si) => (
              <div key={`${si}-${segments.length}`} className="flex items-center gap-2">
                {/* Typed freely; the line follows whenever the text reads as two or more points. */}
                <input
                  defaultValue={formatPoints(sg.points)}
                  onChange={(e) => {
                    const pts = parsePoints(e.target.value);
                    if (pts.length >= 2) set({ segments: segments.map((g, gi) => (gi === si ? { ...g, points: pts } : g)) });
                  }}
                  placeholder={t("fig_segment_ph")}
                  className={`${input} min-w-0 flex-1 font-mono`}
                />
                <input
                  value={sg.label ?? ""}
                  onChange={(e) => set({ segments: segments.map((g, gi) => (gi === si ? { ...g, label: e.target.value || undefined } : g)) })}
                  placeholder="I"
                  className={`${input} max-w-[4rem]`}
                />
                <button
                  type="button"
                  onClick={() => set({ segments: segments.filter((_, gi) => gi !== si) })}
                  aria-label={t("fig_remove")}
                  className="shrink-0 text-slate-400 hover:text-red-600"
                >
                  <X size={15} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div>
        <div className="mb-1 text-xs font-semibold text-slate-500">{t("fig_points")}</div>
        <div className="space-y-1.5">
          {points.map((p, pi) => (
            <div key={pi} className="flex items-center gap-2">
              <input
                value={p.label ?? ""}
                onChange={(e) => set({ points: points.map((q, qi) => (qi === pi ? { ...q, label: e.target.value || undefined } : q)) })}
                placeholder="A"
                className={`${fieldBox} w-20`}
              />
              <span className="text-sm text-slate-400">(</span>
              <NumberField value={p.x} onChange={(x) => set({ points: points.map((q, qi) => (qi === pi ? { ...q, x } : q)) })} className="w-20" ariaLabel="x" />
              <span className="text-sm text-slate-400">;</span>
              <NumberField value={p.y} onChange={(y) => set({ points: points.map((q, qi) => (qi === pi ? { ...q, y } : q)) })} className="w-20" ariaLabel="y" />
              <span className="text-sm text-slate-400">)</span>
              <button
                type="button"
                onClick={() => set({ points: points.filter((_, qi) => qi !== pi) })}
                aria-label={t("fig_remove")}
                className="text-slate-400 hover:text-red-600"
              >
                <X size={15} />
              </button>
            </div>
          ))}
        </div>
        {points.length < MAX_POINTS && (
          <button
            type="button"
            onClick={() => {
              // A new point starts in the middle of what is on screen.
              const x = snap((view.xmin + view.xmax) / 2);
              const y = snap((view.ymin + view.ymax) / 2);
              set({ points: [...points, { x, y }] });
            }}
            className="mt-1.5 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand-600"
          >
            <Plus size={12} /> {t("fig_add_point")}
          </button>
        )}
      </div>

      </div>
      )}

      {tab === "look" && (
        <div className="space-y-3">
          <ElementList elements={elements} active={styling} onPick={setStyling} />
          <span className="flex items-center gap-1.5 text-xs text-ink-muted">
            {t("fig_axes")}:
            <input value={figure.xlabel ?? ""} onChange={(e) => set({ xlabel: e.target.value || undefined })} placeholder="x" className={`${input} w-20`} />
            <input value={figure.ylabel ?? ""} onChange={(e) => set({ ylabel: e.target.value || undefined })} placeholder="y" className={`${input} w-20`} />
          </span>
        </div>
      )}

      {tab === "show" && (
        <div className="flex flex-wrap gap-1.5">
          <IconToggle on={figure.grid !== false} onChange={(on) => set({ grid: on ? undefined : false })} symbol="#" label={t("fig_grid")} />
        </div>
      )}
    </div>
  );
}
