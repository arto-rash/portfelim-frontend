"use client";

import { useI18n, type MessageKey } from "@/lib/i18n";
import { SCENE_DEFAULTS, buildScene } from "@/lib/figures/physicsScene";
import type { EmForceFigure, PowerFigure, SoundFigure, HeatFigure, VectorsFigure, AtomFigure, AtomModelFigure, InstrumentFigure, BuoyancyFigure, ChargesFigure, CircularFigure, CollisionFigure, GasFigure, NucleusFigure, OscillationFigure, ConstructionFigure, EnergyFigure, HeatingFigure, MachineFigure, MagnetFigure, MotionFigure, OhmFigure, OpticsFigure, PressureFigure, ProjectileFigure, WaveFigure } from "@/lib/figures/types";
import { PhysicsEditor } from "./PhysicsEditor";
import { PROJECTILE_STARTER, ProjectileEditor } from "./ProjectileEditor";
import { MOTION_STARTER, MotionEditor } from "./MotionEditor";
import { MACHINE_STARTER, MachineEditor, SPRING_STARTER } from "./MachineEditor";
import { WAVE_STARTER, WaveEditor } from "./WaveEditor";
import { HEATING_STARTER, HeatingEditor } from "./HeatingEditor";
import { OPTICS_STARTER, OpticsEditor } from "./OpticsEditor";
import { PRESSURE_STARTER, PressureEditor } from "./PressureEditor";
import { OHM_STARTER, OhmEditor } from "./OhmEditor";
import { ENERGY_STARTER, EnergyEditor } from "./EnergyEditor";
import { MAGNET_STARTER, MagnetEditor } from "./MagnetEditor";
import { BUOYANCY_STARTER, BuoyancyEditor } from "./BuoyancyEditor";
import { GAS_STARTER, GasEditor } from "./GasEditor";
import { CHARGES_STARTER, ChargesEditor } from "./ChargesEditor";
import { OSCILLATION_STARTER, OscillationEditor } from "./OscillationEditor";
import { NUCLEUS_STARTER, NucleusEditor } from "./NucleusEditor";
import { COLLISION_STARTER, CollisionEditor } from "./CollisionEditor";
import { CIRCULAR_STARTER, CircularEditor } from "./CircularEditor";
import { INSTRUMENT_STARTER, InstrumentEditor } from "./InstrumentEditor";
import { ATOMMODEL_STARTER, AtomModelEditor } from "./AtomModelEditor";
import { ATOM_STARTER, AtomEditor } from "./AtomEditor";
import { EMFORCE_STARTER, EmForceEditor } from "./EmForceEditor";
import { POWER_STARTER, PowerEditor } from "./PowerEditor";
import { SOUND_STARTER, SoundEditor } from "./SoundEditor";
import { HEAT_STARTER, HeatEditor } from "./HeatEditor";
import { VECTORS_STARTER, VectorsEditor } from "./VectorsEditor";
import { tile } from "./kit/controls";

/**
 * The Fizika section: a group (mechanics, electricity and magnetism, optics,
 * waves and heat), then the group's drawings. A tab starts its own figure
 * fresh, as in the Kimya section; an open figure opens on its own tab.
 */

export type PhysicsFigure = ConstructionFigure | ProjectileFigure | MotionFigure | MachineFigure | WaveFigure | HeatingFigure | OpticsFigure | PressureFigure | OhmFigure | EnergyFigure | MagnetFigure | BuoyancyFigure | GasFigure | ChargesFigure | OscillationFigure | NucleusFigure | CollisionFigure | CircularFigure | InstrumentFigure | AtomModelFigure | AtomFigure | EmForceFigure | PowerFigure | SoundFigure | HeatFigure | VectorsFigure;
export const PHYSICS_KINDS = ["projectile", "motion", "machine", "wave", "heating", "optics", "pressure", "ohm", "energy", "magnet", "buoyancy", "gas", "charges", "oscillation", "nucleus", "collision", "circular", "instrument", "atommodel", "emforce", "power", "sound", "heat", "vectors"] as const;

type TabId = "forces" | "projectile" | "motion" | "machine" | "spring" | "pressure" | "buoyancy" | "energy" | "ohm" | "charges" | "magnet" | "lens" | "optics" | "wave" | "heating" | "gas" | "oscillation" | "nucleus" | "collision" | "circular" | "instrument" | "atommodel" | "atom" | "emforce" | "power" | "sound" | "heat" | "vectors";
const TABS: Record<TabId, { label: MessageKey; start: () => PhysicsFigure }> = {
  forces: { label: "phys_tab_forces", start: () => buildScene(SCENE_DEFAULTS.incline) },
  projectile: { label: "phys_tab_projectile", start: () => structuredClone(PROJECTILE_STARTER) },
  motion: { label: "phys_tab_motion", start: () => structuredClone(MOTION_STARTER) },
  machine: { label: "phys_tab_machines", start: () => structuredClone(MACHINE_STARTER) },
  spring: { label: "phys_tab_spring", start: () => structuredClone(SPRING_STARTER) },
  pressure: { label: "phys_tab_pressure", start: () => structuredClone(PRESSURE_STARTER) },
  energy: { label: "phys_tab_energy", start: () => structuredClone(ENERGY_STARTER) },
  buoyancy: { label: "phys_tab_buoyancy", start: () => structuredClone(BUOYANCY_STARTER) },
  gas: { label: "phys_tab_gas", start: () => structuredClone(GAS_STARTER) },
  charges: { label: "phys_tab_charges", start: () => structuredClone(CHARGES_STARTER) },
  oscillation: { label: "phys_tab_oscillation", start: () => structuredClone(OSCILLATION_STARTER) },
  nucleus: { label: "phys_tab_nucleus", start: () => structuredClone(NUCLEUS_STARTER) },
  collision: { label: "phys_tab_collision", start: () => structuredClone(COLLISION_STARTER) },
  circular: { label: "phys_tab_circular", start: () => structuredClone(CIRCULAR_STARTER) },
  instrument: { label: "phys_tab_instrument", start: () => structuredClone(INSTRUMENT_STARTER) },
  emforce: { label: "phys_tab_emforce", start: () => structuredClone(EMFORCE_STARTER) },
  power: { label: "phys_tab_power", start: () => structuredClone(POWER_STARTER) },
  sound: { label: "phys_tab_sound", start: () => structuredClone(SOUND_STARTER) },
  heat: { label: "phys_tab_heatflow", start: () => structuredClone(HEAT_STARTER) },
  vectors: { label: "phys_tab_vectors", start: () => structuredClone(VECTORS_STARTER) },
  atommodel: { label: "phys_tab_atommodel", start: () => structuredClone(ATOMMODEL_STARTER) },
  atom: { label: "phys_tab_atom", start: () => ({ ...structuredClone(ATOM_STARTER), view: "shells", physics: true }) },
  ohm: { label: "phys_tab_ohm", start: () => structuredClone(OHM_STARTER) },
  magnet: { label: "phys_tab_magnet", start: () => structuredClone(MAGNET_STARTER) },
  lens: { label: "phys_tab_lens", start: () => buildScene(SCENE_DEFAULTS.lens) },
  optics: { label: "phys_tab_optics", start: () => structuredClone(OPTICS_STARTER) },
  wave: { label: "phys_tab_wave", start: () => structuredClone(WAVE_STARTER) },
  heating: { label: "phys_tab_heat", start: () => structuredClone(HEATING_STARTER) },
};
const GROUPS: { label: MessageKey; tabs: TabId[] }[] = [
  { label: "phys_group_mech", tabs: ["forces", "vectors", "projectile", "motion", "circular", "collision", "energy"] },
  { label: "phys_group_statics", tabs: ["machine", "spring", "pressure", "buoyancy"] },
  { label: "phys_group_elec", tabs: ["ohm", "power", "charges", "magnet", "emforce"] },
  { label: "phys_group_light", tabs: ["lens", "optics"] },
  { label: "phys_group_wave", tabs: ["oscillation", "wave", "sound", "heating", "heat", "gas"] },
  { label: "phys_group_atom", tabs: ["atom", "atommodel", "nucleus"] },
  { label: "phys_group_measure", tabs: ["instrument"] },
];

/** The tab an open figure belongs on. */
function tabOf(figure: PhysicsFigure): TabId {
  if (figure.kind === "construction") {
    const scene = (figure.scene as { scene?: string } | undefined)?.scene;
    return scene === "lens" || scene === "mirror" ? "lens" : "forces";
  }
  if (figure.kind === "machine") return figure.machine === "spring" ? "spring" : "machine";
  return figure.kind;
}

export function PhysicsSection({ figure, onChange }: { figure: PhysicsFigure; onChange: (next: PhysicsFigure) => void }) {
  const { t, lang } = useI18n();
  const current = tabOf(figure);
  // A new drawing spells its units in the teacher's language from the start (kq, sm; кг, см).
  const start = (id: TabId): PhysicsFigure => {
    const f = TABS[id].start();
    return f.kind === "construction" || f.kind === "atom" || f.kind === "atommodel" ? f : { ...f, lang };
  };
  const group = GROUPS.find((g) => g.tabs.includes(current)) ?? GROUPS[0];
  const chip = (on: boolean) => `${tile(on)} min-h-11 whitespace-nowrap px-3 text-sm md:min-h-9`;
  return (
    <div className="space-y-2">
      {/* Two short rows rather than a dozen tabs: the group, then its drawings. */}
      <div role="tablist" aria-label={t("phys_tab_forces")} className="flex flex-wrap gap-1.5">
        {GROUPS.map((g) => (
          <button key={g.label} type="button" role="tab" aria-selected={g === group} onClick={() => g !== group && onChange(start(g.tabs[0]))} className={`${chip(g === group)} font-semibold`}>
            {t(g.label)}
          </button>
        ))}
      </div>
      {group.tabs.length > 1 && (
        <div role="tablist" className="flex flex-wrap gap-1.5 border-l-2 border-brand-200 pl-2">
          {group.tabs.map((id) => (
            <button key={id} type="button" role="tab" aria-selected={current === id} onClick={() => current !== id && onChange(start(id))} className={chip(current === id)}>
              {t(TABS[id].label)}
            </button>
          ))}
        </div>
      )}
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
      ) : figure.kind === "pressure" ? (
        <PressureEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "ohm" ? (
        <OhmEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "energy" ? (
        <EnergyEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "magnet" ? (
        <MagnetEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "buoyancy" ? (
        <BuoyancyEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "gas" ? (
        <GasEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "charges" ? (
        <ChargesEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "oscillation" ? (
        <OscillationEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "nucleus" ? (
        <NucleusEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "collision" ? (
        <CollisionEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "circular" ? (
        <CircularEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "emforce" ? (
        <EmForceEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "power" ? (
        <PowerEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "sound" ? (
        <SoundEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "heat" ? (
        <HeatEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "vectors" ? (
        <VectorsEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "instrument" ? (
        <InstrumentEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "atommodel" ? (
        <AtomModelEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "atom" ? (
        <AtomEditor figure={figure} onChange={onChange} />
      ) : (
        <PhysicsEditor figure={figure} onChange={onChange} />
      )}
    </div>
  );
}
