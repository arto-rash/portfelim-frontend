"use client";

import { useMemo, useRef, useState } from "react";
import { ArrowRight, X } from "lucide-react";
import { lookOf } from "@/lib/figures/look";
import { FillPicker } from "./FillPicker";
import { IconTabs, type EditorTab } from "./kit/IconTabs";
import { IconSegment } from "./kit/IconSegment";
import { IconToggle } from "./kit/IconToggle";
import { KindTiles } from "./kit/KindTiles";
import { StyleSheet } from "./kit/StyleSheet";
import { AddButton, ElementList } from "./kit/Buttons";
import type { FigEl } from "./kit/elements";
import { LensIcon, SceneIcon } from "./kit/icons";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { CONSTRUCTION_SIZE, bodyShape, constructionLayout, paramOn, renderConstruction } from "@/lib/figures/construction";
import { snapTip } from "@/lib/figures/constructionGrab";
import { DIRECTIONS, SCENES, SCENE_DEFAULTS, buildScene, type Force, type ForceDirection, type PhysicsParams } from "@/lib/figures/physicsScene";
import type { ConstructionFigure, GraphView } from "@/lib/figures/types";
import { NumberField } from "./NumberField";
import { controlCompactClasses } from "@/components/ui/Field";

/**
 * A physics drawing set up the way a teacher thinks of it: which scene (a
 * body on a slope, on a floor, on a thread; a lens; a mirror), which forces
 * act and which way, what the lens and the object are like. The drawing is
 * built from that (lib/figures/physicsScene, the same builder the AI's
 * scenes use); "Sərbəst redaktə" hands it to the construction canvas for
 * anything the templates cannot say.
 *
 * The picture answers to the hand as well: pull a force's tip to turn and
 * size it, slide the body along its slope, raise the slope's top, move the
 * object before a lens or mirror. Each drag writes back the same settings the
 * form shows.
 */

/** What a press on the picture took hold of. */
type Handle = { kind: "force"; i: number } | { kind: "body" } | { kind: "slope" } | { kind: "object" } | { kind: "focal" };

/** The named direction a force at this angle has, if it is one (so the form shows a word, not a number). */
function namedDirection(deg: number, slope: number, incline: boolean): ForceDirection | null {
  const named: [ForceDirection, number][] = [["right", 0], ["up", 90], ["left", 180], ["down", 270]];
  if (incline) named.push(["normal", 90 + slope], ["along_up", slope], ["along_down", 180 + slope]);
  for (const [d, a] of named) if (Math.abs((((deg - a) % 360) + 540) % 360 - 180) < 0.5) return d;
  return null;
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const r1 = (n: number) => Math.round(n * 10) / 10;

const input = controlCompactClasses;


export function PhysicsEditor({ figure, onChange }: { figure: ConstructionFigure; onChange: (next: ConstructionFigure) => void }) {
  const { t } = useI18n();
  const p: PhysicsParams = figure.scene ?? SCENE_DEFAULTS.incline;
  // While dragging, the paper holds still (it would otherwise refit under the hand).
  const [held, setHeld] = useState<GraphView | null>(null);
  const shown = useMemo(() => (held ? { ...figure, view: held } : figure), [figure, held]);
  const rendered = useMemo(() => renderConstruction(shown), [shown]);
  const layout = useMemo(() => constructionLayout(shown), [shown]);
  const box = useRef<HTMLDivElement>(null);
  const [handle, setHandle] = useState<Handle | null>(null);
  const [over, setOver] = useState<Handle | null>(null);
  const [readout, setReadout] = useState<{ x: number; y: number; text: string } | null>(null);
  const [tab, setTab] = useState<EditorTab>("data");
  /** The force whose colour is being chosen. */
  const [styling, setStyling] = useState<string | null>(null);
  /** Whether the pointer moved since it went down: a still press on a force tip is a tap. */
  const moved = useRef(false);
  const { width, height } = CONSTRUCTION_SIZE;
  const set = (patch: Partial<PhysicsParams>) => onChange(buildScene({ ...p, ...patch }, figure.alt));
  const forces = p.forces ?? [];
  const body = p.scene === "incline" || p.scene === "floor" || p.scene === "hanging";
  const setForce = (i: number, f: Partial<Force>) => set({ forces: forces.map((x, k) => (k === i ? { ...x, ...f } : x)) });
  const slope = p.scene === "incline" ? (p.angle ?? 30) : 0;

  function toPx(e: React.PointerEvent): [number, number] {
    const rect = box.current!.getBoundingClientRect();
    return [((e.clientX - rect.left) * width) / rect.width, ((e.clientY - rect.top) * height) / rect.height];
  }

  /** The handle under (x, y): a force tip first, then the slope's top, the object, the focus, the body. */
  function handleAt(x: number, y: number): Handle | null {
    const near = (id: string, end: "a" | "b" | null, limit: number) => {
      const v = layout.values.get(id);
      const q = v?.kind === "pt" ? v : v?.kind === "ln" && end ? v[end] : null;
      if (!q) return false;
      const [qx, qy] = layout.px(q);
      return Math.hypot(qx - x, qy - y) < limit;
    };
    if (body) {
      const i = forces.findIndex((_, k) => near(`f${k + 1}`, "b", 13));
      if (i >= 0) return { kind: "force", i };
      if (p.scene === "incline" && near("slope", "b", 14)) return { kind: "slope" };
      const b = figure.objects.find((o) => o.id === "body");
      const shape = b ? bodyShape(b, layout.values, layout.px, layout.scale) : null;
      if (shape?.kind === "box" && p.scene !== "hanging") {
        const xs = shape.corners.map((c) => c[0]);
        const ys = shape.corners.map((c) => c[1]);
        if (x >= Math.min(...xs) && x <= Math.max(...xs) && y >= Math.min(...ys) && y <= Math.max(...ys)) return { kind: "body" };
      }
    } else {
      if (near("B", null, 14)) return { kind: "object" };
      if (p.scene === "lens" && (near("F1", null, 12) || near("F2", null, 12))) return { kind: "focal" };
    }
    return null;
  }

  function onPointerDown(e: React.PointerEvent) {
    const h = handleAt(...toPx(e));
    if (!h) return;
    setHandle(h);
    moved.current = false;
    setHeld(layout.view);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }

  function onPointerMove(e: React.PointerEvent) {
    const [x, y] = toPx(e);
    const h = handle;
    if (!h) {
      setOver(handleAt(x, y));
      return;
    }
    moved.current = true;
    const at = layout.unpx(x, y);
    if (h.kind === "force") {
      const v = layout.values.get(`f${h.i + 1}`);
      if (v?.kind !== "ln") return;
      const tip = snapTip(v.a, at);
      const size = clamp(tip.length, 0.6, 5);
      const named = namedDirection(tip.degrees, slope, p.scene === "incline");
      setForce(h.i, named ? { size, direction: named, angle: undefined } : { size, angle: tip.degrees });
      setReadout({ x, y, text: `${String(size).replace(".", ",")} · ${tip.degrees}°` });
    } else if (h.kind === "body") {
      const surface = layout.values.get(p.scene === "incline" ? "slope" : "floor");
      if (surface) set({ position: Math.round(clamp(paramOn(surface, at), 0.1, 0.9) * 100) / 100 });
    } else if (h.kind === "slope") {
      // The slope rises from A (0, 0) over a base of 8.
      const angle = Math.round(clamp((Math.atan2(at.y, 8) * 180) / Math.PI, 5, 70));
      set({ angle });
      setReadout({ x, y, text: `${angle}°` });
    } else if (h.kind === "object") {
      set({ distance: r1(clamp(-at.x, 0.2, 60)), height: r1(clamp(at.y, 0.1, 30)) });
    } else if (h.kind === "focal") {
      set({ focal: r1(clamp(Math.abs(at.x), 0.5, 20)) });
      setReadout({ x, y, text: `F = ${String(r1(clamp(Math.abs(at.x), 0.5, 20))).replace(".", ",")}` });
    }
  }

  function onPointerUp() {
    if (handle?.kind === "force" && !moved.current) setStyling(`force:${handle.i}`);
    setHandle(null);
    setHeld(null);
    setReadout(null);
  }

  // Handles where the picture can be pulled, and the number being set while it is.
  const overlay = useMemo(() => {
    const parts: string[] = [];
    const dot = (q: { x: number; y: number } | undefined, hot: boolean) => {
      if (!q) return;
      const [x, y] = layout.px(q);
      parts.push(`<circle cx="${x}" cy="${y}" r="${hot ? 6 : 4.5}" fill="#fff" fill-opacity="0.85" stroke="#2563eb" stroke-width="1.6"/>`);
    };
    const at = (id: string, end?: "b") => {
      const v = layout.values.get(id);
      return v?.kind === "pt" ? v : v?.kind === "ln" && end ? v.b : undefined;
    };
    const active = handle ?? over;
    if (body) {
      forces.forEach((_, i) => dot(at(`f${i + 1}`, "b"), active?.kind === "force" && active.i === i));
      if (p.scene === "incline") dot(at("slope", "b"), active?.kind === "slope");
    } else {
      dot(at("B"), active?.kind === "object");
    }
    if (readout) {
      const { x, y, text } = readout;
      parts.push(`<text x="${x + 12}" y="${y - 12}" font-size="12" font-family="sans-serif" fill="none" stroke="#fff" stroke-width="3.5">${text}</text><text x="${x + 12}" y="${y - 12}" font-size="12" font-family="sans-serif" fill="#2563eb">${text}</text>`);
    }
    return parts.join("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layout, over, readout, body, forces.length, p.scene, handle]);

  // A force tip pressed and let go without moving is a tap: it opens the force's colour.
  const forceEls: FigEl[] = forces.map((f, i) => ({ key: `force:${i}`, name: f.label || `F${i + 1}`, rows: ["color"], look: { color: f.color }, base: { color: "black" }, index: i }));
  const active = forceEls.find((e) => e.key === styling);
  const tabs: EditorTab[] = body ? ["data", "look"] : ["data", "show"];
  const current = tabs.includes(tab) ? tab : "data";

  /** The way a force points, as an arrow turned to it (the slope's own directions follow its angle). */
  const dirAngle = (d: ForceDirection) => ({ right: 0, up: 90, left: 180, down: 270, normal: 90 + slope, along_up: slope, along_down: 180 + slope })[d];
  const arrow = (deg: number) => <ArrowRight size={18} style={{ transform: `rotate(${-deg}deg)` }} aria-hidden />;

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <div className="relative max-w-[480px]">
        <div
          ref={box}
          data-figure-editor="physics"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onPointerLeave={() => setOver(null)}
          className={`touch-none select-none overflow-hidden rounded-lg border border-line bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${held ? "cursor-grabbing" : over ? "cursor-grab" : ""}`}
          dangerouslySetInnerHTML={{ __html: rendered.svg }}
        />
        <svg viewBox={`0 0 ${width} ${height}`} className="pointer-events-none absolute inset-0 h-full w-full" dangerouslySetInnerHTML={{ __html: overlay }} />
      </div>
      {active && (
        <StyleSheet name={active.name} rows={active.rows} look={lookOf(active.look, active.index, active.base)} onChange={(patch) => setForce(active.index, { color: patch.color })} onClose={() => setStyling(null)} />
      )}
      <p className="text-xs text-ink-muted">{t(body ? "fig_ph_drag_hint" : "fig_ph_drag_hint_optics")}</p>

      <KindTiles
        label={t("fig_kind")}
        value={p.scene}
        onChange={(scene) => {
          setStyling(null);
          onChange(buildScene(SCENE_DEFAULTS[scene], figure.alt));
        }}
        items={SCENES.map((scene) => ({ id: scene, label: t(`fig_ph_${scene}` as MessageKey), icon: SceneIcon[scene]() }))}
      />

      <IconTabs value={current} onChange={setTab} tabs={tabs} />

      {current === "data" && body && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
            {p.scene === "incline" && (
              <>
                <label className="flex items-center gap-1">
                  {t("fig_ph_angle")}
                  <NumberField value={p.angle} min={5} max={70} onChange={(angle) => set({ angle })} className="w-16" ariaLabel={t("fig_ph_angle")} />°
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

          <div className="space-y-2.5">
            {forces.map((f, i) => (
              <div key={i} className="space-y-1.5 rounded-xl border border-line bg-surface p-2">
                <div className="flex items-center gap-2">
                  <input value={f.label} onChange={(e) => setForce(i, { label: e.target.value })} placeholder="F" className={`${input} w-20`} aria-label={t("fig_ph_force_label")} />
                  <input
                    type="range"
                    min={0.6}
                    max={5}
                    step={0.1}
                    value={f.size ?? 2.4}
                    onChange={(e) => setForce(i, { size: Number(e.target.value) })}
                    aria-label={t("fig_ph_size")}
                    title={t("fig_ph_size")}
                    className="min-w-0 flex-1 accent-brand-600"
                  />
                  <button type="button" aria-label={t("fig_remove")} onClick={() => set({ forces: forces.filter((_, k) => k !== i) })} className="grid h-11 w-9 place-items-center text-ink-muted hover:text-danger md:h-8">
                    <X size={15} />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <IconSegment
                    label={t("fig_ph_forces")}
                    value={f.angle !== undefined ? undefined : f.direction}
                    onChange={(direction) => setForce(i, { direction, angle: undefined })}
                    options={DIRECTIONS.filter((d) => p.scene === "incline" || !["normal", "along_up", "along_down"].includes(d)).map((d) => ({ id: d, label: t(`fig_ph_dir_${d}` as MessageKey), icon: arrow(dirAngle(d)) }))}
                  />
                  {f.angle !== undefined && <span className="rounded-lg bg-brand-50 px-2 py-1 text-xs font-medium text-brand-700">{t("fig_ph_dir_custom").replace("{deg}", String(f.angle))}</span>}
                </div>
              </div>
            ))}
            {forces.length < 6 && <AddButton label={t("fig_ph_add_force")} onClick={() => set({ forces: [...forces, { label: "F", direction: "right" }] })} />}
          </div>
          <FreeEdit onFree={() => onChange({ ...figure, scene: undefined })} />
        </div>
      )}

      {current === "data" && !body && (
        <div className="space-y-3">
          {p.scene === "lens" && (
            <IconSegment
              label={t("fig_ph_lens")}
              value={p.lens ?? "converging"}
              onChange={(lens) => set({ lens })}
              options={(["converging", "diverging"] as const).map((k) => ({ id: k, label: t(`fig_ph_${k}` as MessageKey), icon: <LensIcon kind={k} /> }))}
            />
          )}
          <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
            {p.scene === "lens" && (
              <label className="flex items-center gap-1">
                F
                <NumberField value={p.focal} min={0.5} max={20} onChange={(focal) => set({ focal })} className="w-16" ariaLabel="F" />
              </label>
            )}
            <label className="flex items-center gap-1">
              {t("fig_ph_distance")}
              <NumberField value={p.distance} min={0.2} max={60} onChange={(distance) => set({ distance })} className="w-16" ariaLabel={t("fig_ph_distance")} />
            </label>
            <label className="flex items-center gap-1">
              {t("fig_ph_height")}
              <NumberField value={p.height} min={0.1} max={30} onChange={(height) => set({ height })} className="w-16" ariaLabel={t("fig_ph_height")} />
            </label>
          </div>
          <FreeEdit onFree={() => onChange({ ...figure, scene: undefined })} />
        </div>
      )}

      {current === "look" && body && (
        <div className="space-y-3">
          <ElementList elements={forceEls} active={styling} onPick={setStyling} />
          <div className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
            {p.body_label || t("fig_ph_body_label")}
            <FillPicker value={p.body_fill} onChange={(body_fill) => set({ body_fill })} />
          </div>
        </div>
      )}

      {current === "show" && (
        <div className="flex flex-wrap gap-1.5">
          <IconToggle on={p.rays !== false} onChange={(rays) => set({ rays })} symbol="↗" label={t("fig_ph_rays")} />
          <IconToggle on={!!p.show_image} onChange={(show_image) => set({ show_image })} symbol="⇵" label={t("fig_ph_show_image")} />
        </div>
      )}
    </div>
  );
}

/** "Sərbəst redaktə →": the drawing handed to the free construction canvas. */
function FreeEdit({ onFree }: { onFree: () => void }) {
  const { t } = useI18n();
  return (
    <button type="button" onClick={onFree} className="inline-flex min-h-11 items-center text-sm text-ink-muted hover:text-brand-600 md:min-h-8" title={t("fig_ph_free_hint")}>
      {t("fig_ph_free")} →
    </button>
  );
}
