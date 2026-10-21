"use client";

import { useI18n, type MessageKey } from "@/lib/i18n";
import { SCENE_DEFAULTS, buildScene } from "@/lib/figures/physicsScene";
import type { ConstructionFigure, MachineFigure, MotionFigure, ProjectileFigure } from "@/lib/figures/types";
import { PhysicsEditor } from "./PhysicsEditor";
import { PROJECTILE_STARTER, ProjectileEditor } from "./ProjectileEditor";
import { MOTION_STARTER, MotionEditor } from "./MotionEditor";
import { MACHINE_STARTER, MachineEditor, SPRING_STARTER } from "./MachineEditor";
import { tile } from "./kit/controls";

/**
 * The Fizika section: forces and optics (the scene editor), a throw, motion
 * graphs. A tab starts its own figure fresh, as in the Kimya section.
 */

export type PhysicsFigure = ConstructionFigure | ProjectileFigure | MotionFigure | MachineFigure;
export const PHYSICS_KINDS = ["projectile", "motion", "machine"] as const;

const TABS: { id: "forces" | "projectile" | "motion" | "machine" | "spring"; label: MessageKey; start: () => PhysicsFigure }[] = [
  { id: "forces", label: "phys_tab_forces", start: () => buildScene(SCENE_DEFAULTS.incline) },
  { id: "projectile", label: "phys_tab_projectile", start: () => structuredClone(PROJECTILE_STARTER) },
  { id: "motion", label: "phys_tab_motion", start: () => structuredClone(MOTION_STARTER) },
  { id: "machine", label: "phys_tab_machines", start: () => structuredClone(MACHINE_STARTER) },
  { id: "spring", label: "phys_tab_spring", start: () => structuredClone(SPRING_STARTER) },
];

export function PhysicsSection({ figure, onChange }: { figure: PhysicsFigure; onChange: (next: PhysicsFigure) => void }) {
  const { t } = useI18n();
  // A spring is drawn by the machine figure but is no simple machine: it has its own tab.
  const current = figure.kind === "construction" ? "forces" : figure.kind === "machine" && figure.machine === "spring" ? "spring" : figure.kind;
  return (
    <div className="space-y-2">
      <div role="tablist" className="scroll-cue -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={current === tab.id}
            onClick={() => current !== tab.id && onChange(tab.start())}
            className={`${tile(current === tab.id)} min-h-11 shrink-0 whitespace-nowrap px-4 text-sm md:min-h-9`}
          >
            {t(tab.label)}
          </button>
        ))}
      </div>
      {figure.kind === "projectile" ? (
        <ProjectileEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "motion" ? (
        <MotionEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "machine" ? (
        <MachineEditor figure={figure} onChange={onChange} />
      ) : (
        <PhysicsEditor figure={figure} onChange={onChange} />
      )}
    </div>
  );
}
