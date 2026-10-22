"use client";

import { useState } from "react";
import { Check, Pencil, Plus, Redo2, Trash2, Undo2 } from "lucide-react";
import { useConfirm } from "@/components/ConfirmProvider";
import { useI18n, type MessageKey } from "@/lib/i18n";
import type { Figure } from "@/lib/figures/types";
import { CHART_STARTER, ChartEditor } from "./ChartEditor";
import { CIRCUIT_STARTER, CircuitEditor } from "./CircuitEditor";
import { CONSTRUCTION_STARTER, ConstructionEditor } from "./ConstructionEditor";
import { FigureView } from "./FigureView";
import { FRACTION_STARTER, FractionEditor } from "./FractionEditor";
import { PHYSICS_KINDS, PhysicsSection, type PhysicsFigure } from "./PhysicsSection";
import { ASTRONOMY_KINDS, AstronomySection, astronomyStarter, type AstronomyFigure } from "./AstronomySection";
import { SCENE_DEFAULTS, buildScene } from "@/lib/figures/physicsScene";
import { GraphEditor } from "./GraphEditor";
import { MAP_STARTER, MapEditor } from "./MapEditor";
import { MUSIC_STARTER, MusicEditor } from "./MusicEditor";
import { VENN_STARTER, VennEditor } from "./VennEditor";
import { DIAGRAM_STARTER, DiagramEditor } from "./DiagramEditor";
import { CHEMISTRY_KINDS, ChemistryEditor, PERIODIC_STARTER } from "./ChemistryEditor";
import { diagramDef } from "@/lib/figures/diagrams";
import { ImagePicker } from "./ImagePicker";
import { ShapeEditor } from "./ShapeEditor";
import { SolidEditor } from "./SolidEditor";
import { STATS_STARTER, StatsEditor } from "./StatsEditor";
import { FigureKindIcon } from "./kit/icons";
import { tile } from "./kit/controls";
import { FigureHistoryContext, historyKey, useFigureHistory } from "./kit/history";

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

const HISTORY_BUTTON =
  "grid h-11 w-11 place-items-center rounded-full border border-line bg-white text-ink-secondary hover:text-brand-600 disabled:opacity-35 sm:h-9 sm:w-9";

const STARTERS: [Exclude<Figure["kind"], "image">, Figure][] = [
  ["graph", { v: 1, kind: "graph", functions: [{ expr: "x^2" }] }],
  ["solid", { v: 1, kind: "solid", shape: "cylinder" }],
  ["shape", { v: 1, kind: "shape", shape: "triangle" }],
  ["construction", CONSTRUCTION_STARTER],
  ["chart", CHART_STARTER],
  ["stats", STATS_STARTER],
  ["fraction", FRACTION_STARTER],
  ["circuit", CIRCUIT_STARTER],
  ["music", MUSIC_STARTER],
  ["venn", VENN_STARTER],
];

/** The kinds as offered, by subject: geometry, then graphs and fractions, data, physics, the rest. */
// Astronomy is switched off until it is ready (2026-10-22): "astronomy" goes back between "circuit" and "chemistry".
const KIND_ORDER = ["shape", "construction", "solid", "graph", "fraction", "chart", "stats", "venn", "physics", "circuit", /* "astronomy", */ "chemistry", "biology", "map", "music", "image"];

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
  // Edits go through the history, so every editor can be undone and redone.
  const history = useFigureHistory<Figure | null>(figure ?? null, onChange);
  const edit = history.change;
  // The construction editor shows undo and redo in its own toolbar, by the drawing.
  const ownHistory = figure?.kind === "construction" && !figure.scene;

  /** Starts the kind chosen: its starter figure, open in its editor. */
  const start = (kind: string) => {
    setChoosing(false);
    if (kind === "image") return setPicking(true);
    if (kind === "physics") onChange(buildScene(SCENE_DEFAULTS.incline));
    // Place names in the teacher's language.
    else if (kind === "map") onChange({ ...structuredClone(MAP_STARTER), ...(lang !== "az" ? { lang } : {}) });
    // Note names in the teacher's language (do re mi; до ре ми).
    // Part names in the teacher's language.
    else if (kind === "biology") onChange({ ...structuredClone(DIAGRAM_STARTER), ...(lang !== "az" ? { lang } : {}) });
    // Planet and phase names in the teacher's language.
    else if (kind === "astronomy") onChange(astronomyStarter(lang));
    else if (kind === "chemistry") onChange({ ...structuredClone(PERIODIC_STARTER), ...(lang !== "az" ? { lang } : {}) });
    else if (kind === "music") onChange({ ...structuredClone(MUSIC_STARTER), ...(lang !== "az" ? { lang } : {}) });
    else onChange(structuredClone(STARTERS.find(([k]) => k === kind)![1]));
    setEditing(true);
  };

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
      // A block, so the kinds open as wide as the question (not squeezed to the button's width).
      <div className={`flex flex-wrap items-center gap-2 ${className}`}>
        <button type="button" onClick={() => setChoosing(!choosing)} aria-expanded={choosing} className={FIGURE_ADD_BUTTON}>
          <Plus size={16} aria-hidden /> {addLabel ?? t("fig_add")}
        </button>
        {choosing && (
          // Each kind as a picture with its name: what it draws, at a glance.
          <span className="grid w-full grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-1.5">
            {KIND_ORDER.map((kind) => {
              const Icon = FigureKindIcon[kind];
              return (
                <button key={kind} type="button" onClick={() => start(kind)} className={`${tile(false)} h-[4.5rem] gap-1 px-1 py-2`}>
                  <Icon />
                  <span className="text-center text-[11px] leading-tight">{t(`fig_kind_${kind}` as MessageKey)}</span>
                </button>
              );
            })}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={className} onKeyDown={(e) => editing && historyKey(e, history)}>
      <FigureHistoryContext.Provider value={history}>
      {editing && figure.kind === "graph" ? (
        <GraphEditor figure={figure} onChange={edit} />
      ) : editing && figure.kind === "solid" ? (
        <SolidEditor figure={figure} onChange={edit} />
      ) : editing && figure.kind === "shape" ? (
        <ShapeEditor figure={figure} onChange={edit} onConstruction={edit} />
      ) : editing && figure.kind === "circuit" ? (
        <CircuitEditor figure={figure} onChange={edit} />
      ) : editing && figure.kind === "chart" ? (
        <ChartEditor figure={figure} onChange={edit} />
      ) : editing && figure.kind === "stats" ? (
        <StatsEditor figure={figure} onChange={edit} />
      ) : editing && figure.kind === "fraction" ? (
        <FractionEditor figure={figure} onChange={edit} />
      ) : editing && ((figure.kind === "construction" && figure.scene) || (figure.kind === "atom" && figure.physics) || (PHYSICS_KINDS as readonly string[]).includes(figure.kind)) ? (
        <PhysicsSection figure={figure as PhysicsFigure} onChange={edit} />
      ) : editing && (ASTRONOMY_KINDS as readonly string[]).includes(figure.kind) ? (
        <AstronomySection figure={figure as AstronomyFigure} onChange={edit} />
      ) : editing && figure.kind === "construction" ? (
        <ConstructionEditor figure={figure} onChange={edit} />
      ) : editing && figure.kind === "venn" ? (
        <VennEditor figure={figure} onChange={edit} />
      ) : editing && figure.kind === "music" ? (
        <MusicEditor figure={figure} onChange={edit} />
      ) : editing && ((CHEMISTRY_KINDS as readonly string[]).includes(figure.kind) || (figure.kind === "diagram" && diagramDef(figure.id)?.subject === "lab")) ? (
        <ChemistryEditor figure={figure as Parameters<typeof ChemistryEditor>[0]["figure"]} onChange={edit} />
      ) : editing && figure.kind === "diagram" ? (
        <DiagramEditor figure={figure} onChange={edit} />
      ) : editing && figure.kind === "map" ? (
        <MapEditor figure={figure} onChange={edit} />
      ) : editing && figure.kind === "image" ? (
        <ImagePicker figure={figure} onChange={edit} />
      ) : (
        <FigureView figure={figure} className={small ? "max-w-[260px]" : ""} />
      )}
      </FigureHistoryContext.Provider>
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
        {editing && !ownHistory && (
          <span className="flex gap-1">
            <button type="button" title={t("fig_c_undo")} aria-label={t("fig_c_undo")} disabled={!history.canUndo} onClick={history.undo} className={HISTORY_BUTTON}>
              <Undo2 size={17} />
            </button>
            <button type="button" title={t("fig_redo")} aria-label={t("fig_redo")} disabled={!history.canRedo} onClick={history.redo} className={HISTORY_BUTTON}>
              <Redo2 size={17} />
            </button>
          </span>
        )}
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
