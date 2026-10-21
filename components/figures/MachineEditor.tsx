"use client";

import { useMemo } from "react";
import { ArrowDown, ArrowUp, X } from "lucide-react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { MACHINE_LIMITS, machineFacts, renderMachine } from "@/lib/figures/machine";
import type { MachineFigure, MachineType } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { IconToggle } from "./kit/IconToggle";
import { HEAD, tile } from "./kit/controls";
import { AddButton } from "./kit/Buttons";
import { NumberField } from "./NumberField";
import { controlCompactClasses } from "@/components/ui/Field";

/**
 * A lever, pulleys or an inclined plane (the simple machines), or a spring
 * on its own tab, set up as the problem states it. The teacher
 * picks what the student finds: the drawing writes "?" for it, and the
 * editor shows the answer it comes to, worked out so the machine balances.
 */

export const SPRING_STARTER: MachineFigure = { v: 1, kind: "machine", machine: "spring", view: "hang", k: 200, force: 10, unknown: "x", show: { values: true } };

export const MACHINE_STARTER: MachineFigure = { v: 1, kind: "machine", machine: "lever", length: 1, pivot: 0.4, forces: [{ at: 0, size: 30 }, { at: 1, size: 20 }], unknown: "F2", show: { values: true } };

const STARTS: Record<MachineType, MachineFigure> = {
  lever: MACHINE_STARTER,
  pulley: { v: 1, kind: "machine", machine: "pulley", setup: "movable", load: 200, unknown: "effort", show: { values: true } },
  incline: { v: 1, kind: "machine", machine: "incline", length: 2, height: 0.5, load: 100, unknown: "effort", show: { values: true } },
  spring: SPRING_STARTER,
};

const input = `w-20 ${controlCompactClasses}`;
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);
const SUB = ["₁", "₂", "₃", "₄"];

function Choice<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: React.ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.id} type="button" role="radio" aria-checked={value === o.id} onClick={() => onChange(o.id)} className={`${tile(value === o.id)} min-h-11 px-3 text-sm md:min-h-9`}>
          <span className="whitespace-nowrap">{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function MachineEditor({ figure, onChange }: { figure: MachineFigure; onChange: (next: MachineFigure) => void }) {
  const { t } = useI18n();
  const rendered = useMemo(() => renderMachine(figure), [figure]);
  const facts = useMemo(() => machineFacts(figure), [figure]);
  const set = (patch: Partial<MachineFigure>) => onChange({ ...figure, ...patch });
  const unknown = figure.unknown ?? "";
  const forces = facts.machine === "lever" ? facts.forces : [];
  const setForce = (i: number, patch: Partial<{ at: number; size: number; up: boolean }>) =>
    set({ forces: forces.map((f, j) => (j === i ? { at: f.at, size: f.size, up: f.up || undefined, ...patch } : { at: f.at, size: f.size, ...(f.up ? { up: true } : {}) })) });

  // What can be asked, by machine.
  const finds: { id: string; label: string }[] =
    facts.machine === "lever"
      ? [...forces.map((_, i) => ({ id: `F${i + 1}`, label: `F${SUB[i]}` })), ...forces.map((f, i) => ({ id: `l${i + 1}`, label: `l${SUB[i]}` })).filter((_, i) => forces[i].arm > 1e-9)]
      : facts.machine === "pulley"
        ? [{ id: "effort", label: "F" }, { id: "load", label: "P" }]
        : facts.machine === "incline"
          ? [{ id: "effort", label: "F" }, { id: "load", label: "P" }, { id: "h", label: "h" }, { id: "l", label: "l" }]
        : [{ id: "x", label: "x" }, { id: "k", label: "k" }, { id: "force", label: "F" }];
  const unit = facts.machine === "lever" ? (unknown.startsWith("l") ? "m" : "N") : facts.machine === "pulley" ? "N" : facts.machine === "incline" ? (unknown === "h" || unknown === "l" ? "m" : "N") : unknown === "k" ? "N/m" : unknown === "x" ? "m" : "N";
  const answer = facts.value === null ? null : unknown === "x" && facts.value < 1 ? `${num(facts.value * 100)} cm` : `${num(facts.value)} ${unit}`;

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      {/* The simple machines; a spring has its own tab. */}
      {figure.machine !== "spring" && (
        <Choice<MachineType>
          value={figure.machine}
          label={t("phys_tab_machines")}
          onChange={(m) => m !== figure.machine && onChange(structuredClone(STARTS[m]))}
          options={(["lever", "pulley", "incline"] as const).map((m) => ({ id: m, label: t(`mach_${m}` as MessageKey) }))}
        />
      )}

      <div
        data-figure-editor="machine"
        className="max-w-[520px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />

      {facts.machine === "lever" && (
        <>
          <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
            <label className="flex items-center gap-1.5">
              {t("mach_length")}
              <NumberField value={facts.length} min={MACHINE_LIMITS.length[0]} max={MACHINE_LIMITS.length[1]} onChange={(length) => set({ length })} className={input} ariaLabel={t("mach_length")} />m
            </label>
            <label className="flex items-center gap-1.5">
              {t("mach_pivot")}
              <NumberField value={facts.pivot} min={0} max={facts.length} onChange={(pivot) => set({ pivot })} className={input} ariaLabel={t("mach_pivot")} />m
            </label>
          </div>
          <div className="space-y-1.5">
            <p className={HEAD}>{t("mach_forces")} <span className="normal-case">({t("mach_from_left")})</span></p>
            {forces.map((f, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
                <i className="w-6">F{SUB[i]}</i>
                <NumberField value={Math.round(f.size * 1000) / 1000} min={MACHINE_LIMITS.force[0]} max={MACHINE_LIMITS.force[1]} onChange={(size) => setForce(i, { size })} className={input} ariaLabel={`F${i + 1}`} />N
                <NumberField value={Math.round(f.at * 1000) / 1000} min={0} max={facts.length} onChange={(at) => setForce(i, { at })} className={input} ariaLabel={`${t("mach_from_left")} ${i + 1}`} />m
                <button type="button" aria-label={f.up ? t("mach_up") : t("mach_down")} title={f.up ? t("mach_up") : t("mach_down")} onClick={() => setForce(i, { up: !f.up || undefined })} className={`${tile(false)} grid h-11 w-11 place-items-center md:h-9 md:w-9`}>
                  {f.up ? <ArrowUp size={16} aria-hidden /> : <ArrowDown size={16} aria-hidden />}
                </button>
                {forces.length > 2 && (
                  <button type="button" aria-label={t("fig_remove")} onClick={() => set({ forces: forces.filter((_, j) => j !== i).map(({ at, size, up }) => ({ at, size, ...(up ? { up } : {}) })), unknown: undefined })} className="grid h-11 w-11 place-items-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-danger md:h-9 md:w-9">
                    <X size={16} aria-hidden />
                  </button>
                )}
              </div>
            ))}
            {forces.length < MACHINE_LIMITS.forces && (
              <AddButton label={t("mach_add_force")} onClick={() => set({ forces: [...forces.map(({ at, size, up }) => ({ at, size, ...(up ? { up } : {}) })), { at: facts.length, size: 10 }] })} />
            )}
          </div>
        </>
      )}

      {facts.machine === "pulley" && (
        <div className="space-y-2">
          <Choice value={facts.setup} label={t("mach_pulley")} onChange={(setup) => set({ setup, ropes: setup === "tackle" ? figure.ropes ?? 4 : undefined })} options={(["fixed", "movable", "tackle"] as const).map((id) => ({ id, label: t(`mach_${id}` as MessageKey) }))} />
          <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
            <label className="flex items-center gap-1.5">
              {t("mach_load")} <i>P</i>
              <NumberField value={facts.load} min={MACHINE_LIMITS.force[0]} max={MACHINE_LIMITS.force[1]} onChange={(load) => set({ load })} className={input} ariaLabel={t("mach_load")} />N
            </label>
            {facts.setup === "tackle" && (
              <label className="flex items-center gap-1.5">
                {t("mach_ropes")}
                <NumberField value={facts.ropes} min={MACHINE_LIMITS.ropes[0]} max={MACHINE_LIMITS.ropes[1]} onChange={(ropes) => set({ ropes: Math.round(ropes) })} className={input} ariaLabel={t("mach_ropes")} />
              </label>
            )}
          </div>
        </div>
      )}

      {facts.machine === "incline" && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
          <label className="flex items-center gap-1.5">
            <i>l</i>
            <NumberField value={facts.length} min={MACHINE_LIMITS.length[0]} max={MACHINE_LIMITS.length[1]} onChange={(length) => set({ length })} className={input} ariaLabel={t("mach_length")} />m
          </label>
          <label className="flex items-center gap-1.5">
            <i>h</i>
            <NumberField value={facts.height} min={0.01} max={facts.length} onChange={(height) => set({ height })} className={input} ariaLabel={t("mach_height")} />m
          </label>
          <label className="flex items-center gap-1.5">
            {t("mach_load")} <i>P</i>
            <NumberField value={facts.load} min={MACHINE_LIMITS.force[0]} max={MACHINE_LIMITS.force[1]} onChange={(load) => set({ load })} className={input} ariaLabel={t("mach_load")} />N
          </label>
        </div>
      )}

      {facts.machine === "spring" && (
        <div className="space-y-2">
          <Choice value={figure.view === "graph" ? "graph" : "hang"} label={t("mach_spring")} onChange={(view) => set({ view })} options={(["hang", "graph"] as const).map((id) => ({ id, label: t(`mach_${id}` as MessageKey) }))} />
          <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
            <label className="flex items-center gap-1.5">
              <i>k</i>
              <NumberField value={facts.k} min={MACHINE_LIMITS.k[0]} max={MACHINE_LIMITS.k[1]} onChange={(k) => set({ k })} className={input} ariaLabel="k" />N/m
            </label>
            <label className="flex items-center gap-1.5">
              <i>F</i>
              <NumberField value={facts.force} min={MACHINE_LIMITS.force[0]} max={MACHINE_LIMITS.force[1]} onChange={(force) => set({ force })} className={input} ariaLabel="F" />N
            </label>
          </div>
        </div>
      )}

      {/* What the student finds, and what it comes to. */}
      <div className="space-y-1.5">
        <p className={HEAD}>{t("mach_find")}</p>
        <Choice value={finds.some((f) => f.id === unknown) ? unknown : ""} label={t("mach_find")} onChange={(id) => set({ unknown: id || undefined })} options={[...finds.map((f) => ({ id: f.id, label: <i>{f.label}</i> })), { id: "", label: t("mach_none") }]} />
        {unknown !== "" && (
          <p className="text-sm text-ink-secondary">{answer !== null ? <>{t("mach_answer")}: <span className="font-medium text-ink">{answer}</span></> : <span className="text-danger">{t("mach_no_balance")}</span>}</p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
      </div>
    </div>
  );
}
