"use client";

import { useMemo, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { ELEMENTS, element } from "@/lib/figures/elements";
import { MARK_FILLS, periodicAt, renderPeriodic } from "@/lib/figures/periodic";
import type { ActivityFigure, AtomFigure, DiagramFigure, MoleculeFigure, PeriodicFigure, PeriodicMark, PhFigure, SolubilityFigure } from "@/lib/figures/types";
import { controlCompactClasses } from "@/components/ui/Field";
import { DiagramEditor, LAB_STARTER } from "./DiagramEditor";
import { ATOM_STARTER, AtomEditor } from "./AtomEditor";
import { MOLECULE_STARTER, MoleculeEditor } from "./MoleculeEditor";
import { ACTIVITY_STARTER, ActivityEditor, PH_STARTER, PhEditor, SOLUBILITY_STARTER, SolubilityEditor } from "./ChemTablesEditor";
import { IconSegment } from "./kit/IconSegment";
import { IconToggle } from "./kit/IconToggle";
import { KindTiles } from "./kit/KindTiles";
import { HEAD, tile } from "./kit/controls";

/**
 * The Kimya section: the periodic table, atoms, molecules, the solubility
 * table, the metals' activity series, the pH scale, and lab apparatus from
 * the diagram library. A tab starts its own figure fresh.
 */

export const PERIODIC_STARTER: PeriodicFigure = { v: 1, kind: "periodic" };

export type ChemistryFigure = PeriodicFigure | AtomFigure | MoleculeFigure | SolubilityFigure | ActivityFigure | PhFigure | DiagramFigure;
export const CHEMISTRY_KINDS = ["periodic", "atom", "molecule", "solubility", "activity", "ph"] as const;

const TABS = [
  { kind: "periodic", label: "chem_tab_table", starter: PERIODIC_STARTER },
  { kind: "atom", label: "chem_tab_atom", starter: ATOM_STARTER },
  { kind: "molecule", label: "chem_tab_molecule", starter: MOLECULE_STARTER },
  { kind: "solubility", label: "chemt_tab_solubility", starter: SOLUBILITY_STARTER },
  { kind: "activity", label: "chemt_tab_activity", starter: ACTIVITY_STARTER },
  { kind: "ph", label: "chemt_tab_ph", starter: PH_STARTER },
  { kind: "diagram", label: "chem_tab_lab", starter: LAB_STARTER },
] as const;

export function ChemistryEditor({ figure, onChange }: { figure: ChemistryFigure; onChange: (next: ChemistryFigure) => void }) {
  const { t, lang } = useI18n();
  const withLang = <T extends object>(f: T) => (lang !== "az" ? { ...f, lang } : f);
  return (
    <div className="space-y-2">
      {/* One row; on a phone it scrolls sideways inside itself. */}
      <div role="tablist" className="scroll-cue -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:thin]">
        {TABS.map((tab) => (
          <button
            key={tab.kind}
            type="button"
            role="tab"
            aria-selected={figure.kind === tab.kind}
            onClick={() => figure.kind !== tab.kind && onChange(withLang(structuredClone(tab.starter)) as ChemistryFigure)}
            className={`${tile(figure.kind === tab.kind)} min-h-11 shrink-0 whitespace-nowrap px-4 text-sm md:min-h-9`}
          >
            {t(tab.label)}
          </button>
        ))}
      </div>
      {figure.kind === "periodic" ? (
        <PeriodicEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "atom" ? (
        <AtomEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "molecule" ? (
        <MoleculeEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "solubility" ? (
        <SolubilityEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "activity" ? (
        <ActivityEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "ph" ? (
        <PhEditor figure={figure} onChange={onChange} />
      ) : (
        <DiagramEditor figure={figure} onChange={onChange} subjects={["lab"]} />
      )}
    </div>
  );
}

const SWATCHES = Object.keys(MARK_FILLS) as (keyof typeof MARK_FILLS)[];

/**
 * The periodic table: the view (the whole table, the main groups, one
 * element), then tap cells to colour, number or hide them; what to show.
 */
function PeriodicEditor({ figure, onChange }: { figure: PeriodicFigure; onChange: (next: PeriodicFigure) => void }) {
  const { t } = useI18n();
  const [tap, setTap] = useState<"color" | "number" | "hide">("color");
  const [color, setColor] = useState<keyof typeof MARK_FILLS>("yellow");
  const [query, setQuery] = useState("");
  const rendered = useMemo(() => renderPeriodic(figure), [figure]);
  const view = figure.view ?? "full";
  const lang = figure.lang ?? "az";
  const set = (patch: Partial<PeriodicFigure>) => onChange({ ...figure, ...patch });
  const marks = figure.marks ?? [];

  /** Marks with this element's mark replaced (null removes it); numbers stay 1, 2, 3… */
  const withMark = (z: number, next: PeriodicMark | null) => {
    const rest = marks.filter((m) => m.z !== z);
    const all = (next && (next.color || next.n !== undefined || next.hidden) ? [...rest, next] : rest).map((m) => ({ ...m }));
    const order = all.filter((m) => m.n !== undefined).sort((a, b) => a.n! - b.n!);
    order.forEach((m, i) => (m.n = i + 1));
    return all.length ? all : undefined;
  };

  const onTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const svg = e.currentTarget.querySelector("svg");
    if (!svg) return;
    const box = svg.getBoundingClientRect();
    const k = rendered.width / box.width;
    const z = periodicAt(figure, (e.clientX - box.left) * k, (e.clientY - box.top) * k);
    if (!z || view === "cell") return;
    const m = marks.find((x) => x.z === z) ?? { z };
    if (tap === "color") set({ marks: withMark(z, { ...m, color: m.color === color ? undefined : color }) });
    else if (tap === "number") set({ marks: withMark(z, { ...m, n: m.n !== undefined ? undefined : Math.max(0, ...marks.map((x) => x.n ?? 0)) + 1 }) });
    else set({ marks: withMark(z, { ...m, hidden: m.hidden ? undefined : true }) });
  };

  const q = query.trim().toLowerCase();
  const found = q ? ELEMENTS.filter((e) => e.symbol.toLowerCase() === q || e.names[lang].toLowerCase().startsWith(q) || e.names.az.toLowerCase().startsWith(q) || String(e.z) === q).slice(0, 8) : [];

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <KindTiles
        label={t("pt_view_full")}
        value={view}
        onChange={(v) => set({ view: v === "full" ? undefined : v, ...(v === "cell" && !figure.z ? { z: 6 } : {}) })}
        items={[
          { id: "full" as const, label: t("pt_view_full"), icon: <TableIcon cols={9} /> },
          { id: "main" as const, label: t("pt_view_main"), icon: <TableIcon cols={4} /> },
          { id: "cell" as const, label: t("pt_view_cell"), icon: <span className="grid h-7 w-7 place-items-center rounded border-[1.5px] border-current text-xs font-bold">Fe</span> },
        ]}
      />

      <div
        data-figure-editor="periodic"
        onClick={onTap}
        className={`overflow-x-auto rounded-lg border border-line bg-white ${view === "cell" ? "max-w-[240px]" : "max-w-[760px] cursor-pointer"} [&>svg]:block [&>svg]:h-auto [&>svg]:w-full ${view === "full" ? "[&>svg]:min-w-[620px]" : ""}`}
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />

      {view === "cell" ? (
        <div className="space-y-2">
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("pt_find")} className={`w-full max-w-xs ${controlCompactClasses}`} />
          {found.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {found.map((e) => (
                <button key={e.z} type="button" onClick={() => (set({ z: e.z }), setQuery(""))} className={`${tile(figure.z === e.z)} min-h-11 gap-0 px-3 text-sm md:min-h-9`}>
                  <span className="font-bold">{e.symbol}</span> <span className="ml-1">{e.names[lang]}</span>
                </button>
              ))}
            </div>
          )}
          <IconToggle on={figure.show?.mass !== false} onChange={(on) => set({ show: { ...figure.show, mass: on ? undefined : false } })} symbol={element(figure.z ?? 6)?.symbol ?? "C"} label={t("pt_show_mass")} />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <IconSegment
              label={t("pt_tap")}
              value={tap}
              onChange={setTap}
              options={[
                { id: "color", label: t("pt_tap_color"), icon: <span className="h-5 w-5 rounded border border-amber-700" style={{ background: MARK_FILLS[color] }} /> },
                { id: "number", label: t("pt_tap_number"), icon: <span className="grid h-6 w-6 place-items-center rounded-full border-[1.5px] border-current text-xs font-bold">1</span> },
                { id: "hide", label: t("pt_tap_hide"), icon: <span className="text-base font-bold">?</span> },
              ]}
            />
            {tap === "color" && (
              <span className="flex gap-1.5">
                {SWATCHES.map((c) => (
                  <button key={c} type="button" aria-label={c} aria-pressed={color === c} onClick={() => setColor(c)} className={`h-11 w-11 rounded-full border-2 md:h-9 md:w-9 ${color === c ? "border-brand-600 ring-2 ring-brand-200" : "border-white"}`} style={{ background: MARK_FILLS[c] }} />
                ))}
              </span>
            )}
          </div>
          <p className="text-xs text-ink-muted">{t(tap === "color" ? "pt_hint_color" : tap === "number" ? "pt_hint_number" : "pt_hint_hide")}</p>
          <div className="space-y-1">
            <p className={HEAD}>{t("fig_stats_show")}</p>
            <div className="flex flex-wrap gap-2">
              <IconToggle on={!!figure.show?.mass} onChange={(on) => set({ show: { ...figure.show, mass: on || undefined } })} symbol="56" label={t("pt_show_mass")} />
              {view === "main" && <IconToggle on={figure.show?.names !== false} onChange={(on) => set({ show: { ...figure.show, names: on ? undefined : false } })} symbol="Ab" label={t("pt_show_names")} />}
              <IconToggle on={!!figure.show?.colors} onChange={(on) => set({ show: { ...figure.show, colors: on || undefined } })} symbol={<span className="inline-flex gap-0.5"><i className="h-3 w-2 bg-rose-200" /><i className="h-3 w-2 bg-sky-200" /><i className="h-3 w-2 bg-violet-200" /></span>} label={t("pt_show_colors")} />
              <IconToggle on={figure.groups === "roman"} onChange={(on) => set({ groups: on ? "roman" : undefined })} symbol="IA" label={t("pt_roman")} />
            </div>
          </div>
          {marks.length > 0 && (
            <button type="button" onClick={() => set({ marks: undefined })} className="inline-flex min-h-11 items-center rounded-full border border-line bg-white px-3.5 text-sm text-ink-secondary hover:text-danger md:min-h-9">
              {t("pt_clear")}
            </button>
          )}
        </>
      )}
    </div>
  );
}

/** A small table drawn with squares: the whole table, or a few columns. */
function TableIcon({ cols }: { cols: number }) {
  const cells: React.ReactElement[] = [];
  const s = 22 / Math.max(cols, 4);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < cols; c++) {
      if (r === 0 && c > 0 && c < cols - 1) continue;
      if (cols > 4 && r === 1 && c > 1 && c < cols - 3) continue;
      cells.push(<rect key={`${r}-${c}`} x={1 + c * s} y={4 + r * s} width={s - 0.6} height={s - 0.6} fill="currentColor" opacity={0.55} />);
    }
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden>
      {cells}
    </svg>
  );
}
