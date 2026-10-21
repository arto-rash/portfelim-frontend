"use client";

import { useI18n, type MessageKey } from "@/lib/i18n";
import { SCENE_DEFAULTS, buildScene } from "@/lib/figures/physicsScene";
import type { ConstructionFigure, HeatingFigure, MachineFigure, MotionFigure, OpticsFigure, ProjectileFigure, WaveFigure } from "@/lib/figures/types";
import { PhysicsEditor } from "./PhysicsEditor";
import { PROJECTILE_STARTER, ProjectileEditor } from "./ProjectileEditor";
import { MOTION_STARTER, MotionEditor } from "./MotionEditor";
import { MACHINE_STARTER, MachineEditor, SPRING_STARTER } from "./MachineEditor";
import { WAVE_STARTER, WaveEditor } from "./WaveEditor";
import { HEATING_STARTER, HeatingEditor } from "./HeatingEditor";
import { OPTICS_STARTER, OpticsEditor } from "./OpticsEditor";
import { tile } from "./kit/controls";

/**
 * The Fizika section: forces and optics (the scene editor), a throw, motion
 * graphs. A tab starts its own figure fresh, as in the Kimya section.
 */

export type PhysicsFigure = ConstructionFigure | ProjectileFigure | MotionFigure | MachineFigure | WaveFigure | HeatingFigure | OpticsFigure;
export const PHYSICS_KINDS = ["projectile", "motion", "machine", "wave", "heating", "optics"] as const;

const TABS: { id: "forces" | "projectile" | "motion" | "machine" | "spring" | "optics" | "wave" | "heating"; label: MessageKey; start: () => PhysicsFigure }[] = [
  { id: "forces", label: "phys_tab_forces", start: () => buildScene(SCENE_DEFAULTS.incline) },
  { id: "projectile", label: "phys_tab_projectile", start: () => structuredClone(PROJECTILE_STARTER) },
  { id: "motion", label: "phys_tab_motion", start: () => structuredClone(MOTION_STARTER) },
  { id: "machine", label: "phys_tab_machines", start: () => structuredClone(MACHINE_STARTER) },
  { id: "spring", label: "phys_tab_spring", start: () => structuredClone(SPRING_STARTER) },
  { id: "optics", label: "phys_tab_optics", start: () => structuredClone(OPTICS_STARTER) },
  { id: "wave", label: "phys_tab_wave", start: () => structuredClone(WAVE_STARTER) },
  { id: "heating", label: "phys_tab_heat", start: () => structuredClone(HEATING_STARTER) },
];

export function PhysicsSection({ figure, onChange }: { figure: PhysicsFigure; onChange: (next: PhysicsFigure) => void }) {
  const { t } = useI18n();
  // A spring is drawn by the machine figure but is no simple machine: it has its own tab.
  const current = figure.kind === "construction" ? "forces" : figure.kind === "machine" && figure.machine === "spring" ? "spring" : figure.kind;
  return (
    <div className="space-y-2">
      {/* Every kind in sight, wrapped, rather than some scrolled out of view. */}
      <div role="tablist" className="flex flex-wrap gap-1.5">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={current === tab.id}
            onClick={() => current !== tab.id && onChange(tab.start())}
            className={`${tile(current === tab.id)} min-h-11 whitespace-nowrap px-3 text-sm md:min-h-9`}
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
      ) : figure.kind === "wave" ? (
        <WaveEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "heating" ? (
        <HeatingEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "optics" ? (
        <OpticsEditor figure={figure} onChange={onChange} />
      ) : (
        <PhysicsEditor figure={figure} onChange={onChange} />
      )}
    </div>
  );
}
