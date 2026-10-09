"use client";

import { useState } from "react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import type { Figure } from "@/lib/figures/types";
import { CHART_STARTER, ChartEditor } from "./ChartEditor";
import { CIRCUIT_STARTER, CircuitEditor } from "./CircuitEditor";
import { CONSTRUCTION_STARTER, ConstructionEditor } from "./ConstructionEditor";
import { FigureView } from "./FigureView";
import { PhysicsEditor } from "./PhysicsEditor";
import { SCENE_DEFAULTS, buildScene } from "@/lib/figures/physicsScene";
import { GraphEditor } from "./GraphEditor";
import { MAP_STARTER, MapEditor } from "./MapEditor";
import { ImagePicker } from "./ImagePicker";
import { ShapeEditor } from "./ShapeEditor";
import { SolidEditor } from "./SolidEditor";

/**
 * One place a figure can go — under a question, as an answer choice, in the
 * answer key — with everything around it: a quiet "+ Fiqur" link that offers
 * the kinds, the editor for the kind chosen, and "Redaktə et" / "Sil" once it
 * exists. The parent only stores the figure.
 */

const STARTERS: [Exclude<Figure["kind"], "image">, Figure][] = [
  ["graph", { v: 1, kind: "graph", functions: [{ expr: "x^2" }] }],
  ["solid", { v: 1, kind: "solid", shape: "cylinder" }],
  ["shape", { v: 1, kind: "shape", shape: "triangle" }],
  ["construction", CONSTRUCTION_STARTER],
  ["chart", CHART_STARTER],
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
          <button onClick={() => setPicking(false)} className="mt-1.5 text-xs text-slate-400 hover:text-red-600">
            {t("cancel")}
          </button>
        </div>
      );
    }

    return (
      <span className={`inline-flex flex-wrap items-center gap-x-3 gap-y-1 ${className}`}>
        <button type="button" onClick={() => setChoosing(!choosing)} className="text-xs text-slate-400 hover:text-brand-600">
          + {addLabel ?? t("fig_add")}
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
                className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-600 hover:border-brand-500 hover:text-brand-700"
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
              className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-600 hover:border-brand-500 hover:text-brand-700"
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
              className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-600 hover:border-brand-500 hover:text-brand-700"
            >
              {t("fig_kind_map")}
            </button>
            <button
              type="button"
              onClick={() => {
                setPicking(true);
                setChoosing(false);
              }}
              className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-600 hover:border-brand-500 hover:text-brand-700"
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
      <div className="mt-1.5 flex gap-4 text-xs">
        <button type="button" onClick={() => setEditing(!editing)} className="text-slate-500 hover:text-brand-600">
          {editing ? t("fig_done") : t("fig_edit")}
        </button>
        <button
          type="button"
          onClick={() => {
            onChange(null);
            setEditing(false);
          }}
          className="text-slate-400 hover:text-red-600"
        >
          {t("fig_remove")}
        </button>
      </div>
    </div>
  );
}
