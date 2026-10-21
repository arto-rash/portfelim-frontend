"use client";

import { useMemo } from "react";
import { ArrowDown, ArrowUp, Package, X } from "lucide-react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { MACHINE_LIMITS, machineFacts, machineUnits, renderMachine } from "@/lib/figures/machine";
import type { MachineFigure, MachineType } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { IconToggle } from "./kit/IconToggle";
import { HEAD, tile } from "./kit/controls";
import { AddButton } from "./kit/Buttons";
import { MoreSection } from "./kit/MoreSection";
import { NumberField } from "./NumberField";
import { controlCompactClasses } from "@/components/ui/Field";

/**
 * A lever, pulleys, an inclined plane or a wheel and axle (the simple
 * machines), or a spring on its own tab, set up as the problem states it.
 * The teacher picks what the student finds: the drawing writes "?" for it,
 * and the editor shows the answer it comes to. Rarer choices — names, kg or
 * N, cm or m, efficiency, the measuring lines — wait under "More".
 */

export const SPRING_STARTER: MachineFigure = { v: 1, kind: "machine", machine: "spring", view: "hang", k: 200, force: 10, unknown: "x", show: { values: true } };

export const MACHINE_STARTER: MachineFigure = { v: 1, kind: "machine", machine: "lever", length: 1, pivot: 0.4, forces: [{ at: 0, size: 30 }, { at: 1, size: 20 }], unknown: "F2", show: { values: true } };

const STARTS: Record<MachineType, MachineFigure> = {
  lever: MACHINE_STARTER,
  pulley: { v: 1, kind: "machine", machine: "pulley", setup: "movable", load: 200, unknown: "effort", show: { values: true } },
  incline: { v: 1, kind: "machine", machine: "incline", length: 2, height: 0.5, load: 100, unknown: "effort", show: { values: true } },
  wheel: { v: 1, kind: "machine", machine: "wheel", radius: 0.5, axle: 0.1, load: 500, unknown: "effort", show: { values: true } },
  spring: SPRING_STARTER,
};

const input = `w-20 ${controlCompactClasses}`;
const nameInput = `w-16 ${controlCompactClasses}`;
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);
const round = (n: number) => Math.round(n * 10000) / 10000;
const SUB = ["₁", "₂", "₃", "₄"];
/** A book symbol with its index, as the editor writes it ("l_1" → "l₁"). */
const pretty = (s: string) => s.replace(/_(\d)/, (_, d) => SUB[Number(d) - 1] ?? d);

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

type Kind = "N" | "load" | "length" | "k" | "pct";

export function MachineEditor({ figure, onChange }: { figure: MachineFigure; onChange: (next: MachineFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderMachine(figure), [figure]);
  const facts = useMemo(() => machineFacts(figure), [figure]);
  // The units are spelt in the teacher's language from the first change on.
  const set = (patch: Partial<MachineFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = machineUnits({ lang: figure.lang ?? lang });
  const unknown = figure.unknown ?? "";
  const g = figure.g === 9.8 ? 9.8 : 10;
  const cm = figure.cm ?? (facts.machine === "spring" && facts.x < 1);
  const mass = !!figure.mass && facts.machine !== "spring";
  const loadBook = mass ? "m" : "mg";

  // Numbers as the teacher reads them: lengths in m or cm, loads in N or kg.
  const show = (kind: Kind, v: number) => round(kind === "length" && cm ? v * 100 : kind === "load" && mass ? v / g : v);
  const keep = (kind: Kind, n: number) => (kind === "length" && cm ? n / 100 : kind === "load" && mass ? n * g : n);
  const unitOf = (kind: Kind) => (kind === "length" ? (cm ? U.cm : U.m) : kind === "load" ? (mass ? U.kg : U.N) : kind === "k" ? U.k : kind === "pct" ? "%" : U.N);
  // A place on the beam may be 0 (its end); a size or a length may not.
  const field = (kind: Kind, v: number, onSet: (n: number) => void, aria: string, max: number = MACHINE_LIMITS.force[1], zero = false) => (
    <>
      <NumberField value={show(kind, v)} min={0} max={show(kind, max)} onChange={(n) => (n > 0 || (zero && n === 0)) && onSet(keep(kind, n))} className={input} ariaLabel={aria} />
      {unitOf(kind)}
    </>
  );

  const forces = facts.machine === "lever" ? facts.forces : [];
  const plain = (f: { at: number; size: number; up: boolean; box: boolean }) => ({ at: f.at, size: f.size, ...(f.up ? { up: true } : {}), ...(f.box ? { box: true } : {}) });
  const setForce = (i: number, patch: Partial<{ at: number; size: number; up: boolean; box: boolean }>) => set({ forces: forces.map((f, j) => plain(j === i ? { ...f, ...patch } : f)) });

  // What can be asked, and what each is called and measured in, by machine.
  const quantities: { key: string; book: string; kind: Kind }[] =
    facts.machine === "lever"
      ? [...forces.map((f, i) => ({ key: `F${i + 1}`, book: f.box && mass ? `m_${i + 1}` : `F_${i + 1}`, kind: (f.box ? "load" : "N") as Kind })), ...forces.flatMap((f, i) => (f.arm > 1e-9 ? [{ key: `l${i + 1}`, book: `l_${i + 1}`, kind: "length" as Kind }] : []))]
      : facts.machine === "pulley"
        ? [{ key: "effort", book: "F", kind: "N" }, { key: "load", book: loadBook, kind: "load" }, { key: "eta", book: "η", kind: "pct" }]
        : facts.machine === "incline"
          ? [{ key: "effort", book: "F", kind: "N" }, { key: "load", book: loadBook, kind: "load" }, { key: "h", book: "h", kind: "length" }, { key: "l", book: "l", kind: "length" }, { key: "eta", book: "η", kind: "pct" }]
          : facts.machine === "wheel"
            ? [{ key: "effort", book: "F", kind: "N" }, { key: "load", book: loadBook, kind: "load" }, { key: "R", book: "R", kind: "length" }, { key: "r", book: "r", kind: "length" }, { key: "eta", book: "η", kind: "pct" }]
            : [{ key: "x", book: "x", kind: "length" }, { key: "k", book: "k", kind: "k" }, { key: "force", book: "F", kind: "N" }];
  const named = (q: { key: string; book: string }) => figure.labels?.[q.key]?.trim() || pretty(q.book);
  const asked = quantities.find((q) => q.key === unknown);
  const answer = facts.value === null || !asked ? null : `${num(show(asked.kind, facts.value))} ${unitOf(asked.kind)}`;
  const setName = (key: string, text: string) => {
    const labels = { ...figure.labels, [key]: text.slice(0, 12) };
    if (!text.trim()) delete labels[key];
    set({ labels: Object.keys(labels).length ? labels : undefined });
  };
  const efficiency = facts.machine === "pulley" || facts.machine === "incline" || facts.machine === "wheel" ? facts.efficiency : null;

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      {/* The simple machines; a spring has its own tab. */}
      {figure.machine !== "spring" && (
        <Choice<MachineType>
          value={figure.machine}
          label={t("phys_tab_machines")}
          onChange={(m) => m !== figure.machine && onChange(structuredClone(STARTS[m]))}
          options={(["lever", "pulley", "incline", "wheel"] as const).map((m) => ({ id: m, label: t(`mach_${m}` as MessageKey) }))}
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
            <label className="flex items-center gap-1.5">{t("mach_length")} {field("length", facts.length, (length) => set({ length }), t("mach_length"), MACHINE_LIMITS.length[1])}</label>
            <label className="flex items-center gap-1.5">{t("mach_pivot")} {field("length", facts.pivot, (pivot) => set({ pivot }), t("mach_pivot"), facts.length, true)}</label>
          </div>
          <div className="space-y-1.5">
            <p className={HEAD}>{t("mach_forces")} <span className="normal-case">({t("mach_from_left")})</span></p>
            {forces.map((f, i) => {
              // One button turns a force down, up, or into a hanging load.
              const next = f.box ? { up: false, box: false } : f.up ? { up: false, box: true } : { up: true, box: false };
              const now = f.box ? t("mach_box") : f.up ? t("mach_up") : t("mach_down");
              return (
                <div key={i} className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
                  <i className="w-6">{named(quantities[i])}</i>
                  {field(f.box ? "load" : "N", f.size, (size) => setForce(i, { size }), `F${i + 1}`)}
                  {field("length", f.at, (at) => setForce(i, { at }), `${t("mach_from_left")} ${i + 1}`, facts.length, true)}
                  <button type="button" aria-label={now} title={now} onClick={() => setForce(i, next)} className={`${tile(false)} grid h-11 w-11 place-items-center md:h-9 md:w-9`}>
                    {f.box ? <Package size={16} aria-hidden /> : f.up ? <ArrowUp size={16} aria-hidden /> : <ArrowDown size={16} aria-hidden />}
                  </button>
                  {forces.length > 2 && (
                    <button type="button" aria-label={t("fig_remove")} onClick={() => set({ forces: forces.filter((_, j) => j !== i).map(plain), unknown: undefined })} className="grid h-11 w-11 place-items-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-danger md:h-9 md:w-9">
                      <X size={16} aria-hidden />
                    </button>
                  )}
                </div>
              );
            })}
            {forces.length < MACHINE_LIMITS.forces && <AddButton label={t("mach_add_force")} onClick={() => set({ forces: [...forces.map(plain), { at: facts.length, size: 10 }] })} />}
          </div>
        </>
      )}

      {facts.machine === "pulley" && (
        <div className="space-y-2">
          <Choice value={facts.setup} label={t("mach_pulley")} onChange={(setup) => set({ setup, ropes: setup === "tackle" ? figure.ropes ?? 4 : undefined })} options={(["fixed", "movable", "tackle"] as const).map((id) => ({ id, label: t(`mach_${id}` as MessageKey) }))} />
          <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
            <label className="flex items-center gap-1.5">{t("mach_load")} <i>{named(quantities[1])}</i> {field("load", facts.load, (load) => set({ load }), t("mach_load"))}</label>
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
          <label className="flex items-center gap-1.5"><i>{named(quantities[3])}</i> {field("length", facts.length, (length) => set({ length }), t("mach_length"), MACHINE_LIMITS.length[1])}</label>
          <label className="flex items-center gap-1.5"><i>{named(quantities[2])}</i> {field("length", facts.height, (height) => set({ height }), t("mach_height"), facts.length)}</label>
          <label className="flex items-center gap-1.5">{t("mach_load")} <i>{named(quantities[1])}</i> {field("load", facts.load, (load) => set({ load }), t("mach_load"))}</label>
        </div>
      )}

      {facts.machine === "wheel" && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
          <label className="flex items-center gap-1.5"><i>{named(quantities[2])}</i> {field("length", facts.radius, (radius) => set({ radius }), t("mach_wheel_r"), MACHINE_LIMITS.length[1])}</label>
          <label className="flex items-center gap-1.5"><i>{named(quantities[3])}</i> {field("length", facts.axle, (axle) => set({ axle }), t("mach_axle_r"), facts.radius)}</label>
          <label className="flex items-center gap-1.5">{t("mach_load")} <i>{named(quantities[1])}</i> {field("load", facts.load, (load) => set({ load }), t("mach_load"))}</label>
        </div>
      )}

      {facts.machine === "spring" && (
        <div className="space-y-2">
          <Choice value={figure.view === "graph" ? "graph" : "hang"} label={t("mach_spring")} onChange={(view) => set({ view })} options={(["hang", "graph"] as const).map((id) => ({ id, label: t(`mach_${id}` as MessageKey) }))} />
          <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
            <label className="flex items-center gap-1.5"><i>{named(quantities[1])}</i> {field("k", facts.k, (k) => set({ k }), "k", MACHINE_LIMITS.k[1])}</label>
            <label className="flex items-center gap-1.5"><i>{named(quantities[2])}</i> {field("N", facts.force, (force) => set({ force }), "F")}</label>
          </div>
        </div>
      )}

      {/* What the student finds, and what it comes to. */}
      <div className="space-y-1.5">
        <p className={HEAD}>{t("mach_find")}</p>
        <Choice value={asked ? unknown : ""} label={t("mach_find")} onChange={(id) => set({ unknown: id || undefined })} options={[...quantities.map((q) => ({ id: q.key, label: <i>{named(q)}</i> })), { id: "", label: t("mach_none") }]} />
        {unknown !== "" && (
          <p className="text-sm text-ink-secondary">{answer !== null ? <>{t("mach_answer")}: <span className="font-medium text-ink">{answer}</span></> : <span className="text-danger">{t("mach_no_balance")}</span>}</p>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
      </div>

      <MoreSection>
        <div className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
          {facts.machine !== "spring" && (
            <Choice value={mass ? "kg" : "N"} label={t("mach_load_as")} onChange={(v) => set({ mass: v === "kg" || undefined })} options={[{ id: "N", label: t("mach_as_weight") }, { id: "kg", label: t("mach_as_mass") }]} />
          )}
          <Choice value={cm ? "cm" : "m"} label={t("mach_lengths")} onChange={(v) => set({ cm: v === "cm" })} options={[{ id: "m", label: U.m }, { id: "cm", label: U.cm }]} />
          {mass && (
            <span className="flex items-center gap-1.5">
              <i>g</i>
              <Choice value={String(g)} label="g" onChange={(v) => set({ g: v === "9.8" ? 9.8 : undefined })} options={[{ id: "10", label: "10" }, { id: "9.8", label: "9.8" }]} />
              {U.N}/{U.kg}
            </span>
          )}
        </div>
        {efficiency !== null && (
          <label className="flex items-center gap-1.5 text-sm text-ink-secondary">
            {t("mach_efficiency")} <i>η</i>
            <NumberField value={efficiency} min={MACHINE_LIMITS.efficiency[0]} max={MACHINE_LIMITS.efficiency[1]} onChange={(n) => set({ efficiency: n >= 100 ? undefined : n })} className={input} ariaLabel={t("mach_efficiency")} />%
          </label>
        )}
        <div className="flex flex-wrap gap-2">
          <IconToggle on={figure.show?.dims !== false} onChange={(on) => set({ show: { ...figure.show, dims: on ? undefined : false } })} symbol="↔" label={t("mach_dims")} />
        </div>
        {/* The names the drawing uses: the book's, or the teacher's own. */}
        <div className="space-y-1.5">
          <p className={HEAD}>{t("mach_names")}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-ink-secondary">
            {quantities.map((q) => (
              <label key={q.key} className="flex items-center gap-1.5">
                <i className="min-w-6">{pretty(q.book)}</i>→
                <input type="text" value={figure.labels?.[q.key] ?? ""} placeholder={pretty(q.book)} maxLength={12} onChange={(e) => setName(q.key, e.target.value)} className={nameInput} aria-label={`${t("mach_names")}: ${pretty(q.book)}`} />
              </label>
            ))}
          </div>
        </div>
      </MoreSection>
    </div>
  );
}
