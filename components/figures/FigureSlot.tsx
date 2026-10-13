"use client";

import { useState } from "react";
import { Check, Pencil, Plus, Trash2 } from "lucide-react";
import { useConfirm } from "@/components/ConfirmProvider";
import { useI18n, type MessageKey } from "@/lib/i18n";
import type { Figure } from "@/lib/figures/types";
import { CHART_STARTER, ChartEditor } from "./ChartEditor";
import { CIRCUIT_STARTER, CircuitEditor } from "./CircuitEditor";
import { CONSTRUCTION_STARTER, ConstructionEditor } from "./ConstructionEditor";
import { FigureView } from "./FigureView";
import { FRACTION_STARTER, FractionEditor } from "./FractionEditor";
import { PhysicsEditor } from "./PhysicsEditor";
import { SCENE_DEFAULTS, buildScene } from "@/lib/figures/physicsScene";
import { GraphEditor } from "./GraphEditor";
import { MAP_STARTER, MapEditor } from "./MapEditor";
import { ImagePicker } from "./ImagePicker";
import { ShapeEditor } from "./ShapeEditor";
import { SolidEditor } from "./SolidEditor";
import { STATS_STARTER, StatsEditor } from "./StatsEditor";

/**
 * One place a figure can go — under a question, as an answer choice, in the
 * answer key — with everything around it: a "+ Fiqur" button that offers
 * the kinds, the editor for the kind chosen, and "Redaktə et" / "Sil" once it
 * exists. The parent only stores the figure.
 *
 * Many teachers edit on phones, so every control here is a real button a
 * thumb can hit (44px tall below sm), not a line of small grey text.
 */

/** "+ Fiqur əlavə et" and its siblings ("+ Variantlara fiqur"): one look, easy to tap. */
export const FIGURE_ADD_BUTTON =
  "inline-flex min-h-11 items-center gap-1.5 rounded-full border border-dashed border-slate-300 bg-white px-3.5 text-sm text-slate-600 hover:border-brand-500 hover:text-brand-700 sm:min-h-9";

/** A figure kind to start from, once "+ Fiqur" is open. */
const KIND_CHIP =
  "inline-flex min-h-10 items-center rounded-full border border-slate-200 bg-white px-3 text-sm text-slate-700 hover:border-brand-500 hover:text-brand-700 sm:min-h-8";

const STARTERS: [Exclude<Figure["kind"], "image">, Figure][] = [
  ["graph", { v: 1, kind: "graph", functions: [{ expr: "x^2" }] }],
  ["solid", { v: 1, kind: "solid", shape: "cylinder" }],
  ["shape", { v: 1, kind: "shape", shape: "triangle" }],
  ["construction", CONSTRUCTION_STARTER],
  ["chart", CHART_STARTER],
  ["stats", STATS_STARTER],
  ["fraction", FRACTION_STARTER],
  ["circuit", CIRCUIT_STARTER],
];

export function FigureSlot({
  figure,
  onChange,
  addLabel,
  className = "",
  small = false,
}: {
  figure: Figure | null | undefined;
  onChange: (next: Figure | null) => void;
  /** The link's text; "+ Fiqur əlavə et" by default. */
  addLabel?: string;
  className?: string;
  /** Smaller, for a figure inside an answer choice. */
  small?: boolean;
}) {
  const { t, lang } = useI18n();
  const confirm = useConfirm();
  const [choosing, setChoosing] = useState(false);
  const [editing, setEditing] = useState(false);
  const [picking, setPicking] = useState(false);

  if (!figure) {
    if (picking) {
      return (
        <div className={className}>
          <ImagePicker
            figure={null}
            onChange={(next) => {
              onChange(next);
              setPicking(false);
            }}
          />
          <button onClick={() => setPicking(false)} className="mt-1.5 inline-flex min-h-11 items-center px-1 text-sm text-slate-500 hover:text-red-600 sm:min-h-9">
            {t("cancel")}
          </button>
        </div>
      );
    }

    return (
      <span className={`inline-flex flex-wrap items-center gap-2 ${className}`}>
        <button type="button" onClick={() => setChoosing(!choosing)} aria-expanded={choosing} className={FIGURE_ADD_BUTTON}>
          <Plus size={16} aria-hidden /> {addLabel ?? t("fig_add")}
        </button>
        {choosing && (
          <>
            {STARTERS.map(([kind, starter]) => (
              <button
                key={kind}
                type="button"
                onClick={() => {
                  onChange(structuredClone(starter));
                  setEditing(true);
                  setChoosing(false);
                }}
                className={KIND_CHIP}
              >
                {t(`fig_kind_${kind}` as MessageKey)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                onChange(buildScene(SCENE_DEFAULTS.incline));
                setEditing(true);
                setChoosing(false);
              }}
              className={KIND_CHIP}
            >
              {t("fig_kind_physics")}
            </button>
            <button
              type="button"
              onClick={() => {
                // Place names in the teacher's language.
                onChange({ ...structuredClone(MAP_STARTER), ...(lang !== "az" ? { lang } : {}) });
                setEditing(true);
                setChoosing(false);
              }}
              className={KIND_CHIP}
            >
              {t("fig_kind_map")}
            </button>
            <button
              type="button"
              onClick={() => {
                setPicking(true);
                setChoosing(false);
              }}
              className={KIND_CHIP}
            >
              {t("fig_kind_image")}
            </button>
          </>
        )}
      </span>
    );
  }

  return (
    <div className={className}>
      {editing && figure.kind === "graph" ? (
        <GraphEditor figure={figure} onChange={onChange} />
      ) : editing && figure.kind === "solid" ? (
        <SolidEditor figure={figure} onChange={onChange} />
      ) : editing && figure.kind === "shape" ? (
        <ShapeEditor figure={figure} onChange={onChange} onConstruction={onChange} />
      ) : editing && figure.kind === "circuit" ? (
        <CircuitEditor figure={figure} onChange={onChange} />
      ) : editing && figure.kind === "chart" ? (
        <ChartEditor figure={figure} onChange={onChange} />
      ) : editing && figure.kind === "stats" ? (
        <StatsEditor figure={figure} onChange={onChange} />
      ) : editing && figure.kind === "fraction" ? (
        <FractionEditor figure={figure} onChange={onChange} />
      ) : editing && figure.kind === "construction" && figure.scene ? (
        <PhysicsEditor figure={figure} onChange={onChange} />
      ) : editing && figure.kind === "construction" ? (
        <ConstructionEditor figure={figure} onChange={onChange} />
      ) : editing && figure.kind === "map" ? (
        <MapEditor figure={figure} onChange={onChange} />
      ) : editing && figure.kind === "image" ? (
        <ImagePicker figure={figure} onChange={onChange} />
      ) : (
        <FigureView figure={figure} className={small ? "max-w-[260px]" : ""} />
      )}
      {/* One row: edit (or "Hazır" while editing) in the brand colour, remove apart from it in red. */}
      <div className="mt-2 flex items-center gap-3">
        <button
          type="button"
          onClick={() => setEditing(!editing)}
          className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 text-sm font-medium sm:min-h-9 ${
            editing
              ? "bg-brand-600 text-white hover:bg-brand-700"
              : "border border-brand-200 bg-brand-50 text-brand-700 hover:bg-brand-100"
          }`}
        >
          {editing ? <Check size={16} aria-hidden /> : <Pencil size={15} aria-hidden />}
          {editing ? t("fig_done") : t("fig_edit")}
        </button>
        <button
          type="button"
          onClick={async () => {
            if (!(await confirm({ message: t("fig_remove_confirm"), confirmLabel: t("fig_remove"), danger: true }))) return;
            onChange(null);
            setEditing(false);
          }}
          className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-full border border-red-200 bg-white px-4 text-sm font-medium text-danger hover:bg-danger-bg sm:min-h-9"
        >
          <Trash2 size={15} aria-hidden /> {t("fig_remove")}
        </button>
      </div>
    </div>
  );
}
