"use client";

import { useMemo, useState } from "react";
import { X } from "lucide-react";
import { Sheet } from "./kit/Sheet";
import { IconSegment } from "./kit/IconSegment";
import { AddButton } from "./kit/Buttons";
import { tile } from "./kit/controls";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { renderCircuit } from "@/lib/figures/circuit";
import type { CircuitFigure, CircuitPart, CircuitPartType } from "@/lib/figures/types";
import { controlCompactClasses } from "@/components/ui/Field";

/**
 * A circuit put together from its parts, as a problem describes it: what is
 * in series with the source, which branches are in parallel, where the
 * voltmeters are. The drawing lays itself out.
 */

const TYPES: CircuitPartType[] = ["battery", "resistor", "rheostat", "lamp", "switch", "ammeter", "capacitor"];

const input = controlCompactClasses;

export const CIRCUIT_STARTER: CircuitFigure = {
  v: 1,
  kind: "circuit",
  main: [
    { type: "battery", label: "ε" },
    { type: "switch", label: "K" },
    { type: "ammeter" },
    { type: "resistor", label: "R" },
  ],
};

/** A part's symbol, drawn by the circuit's own code, so the picker shows exactly what the drawing will. */
function PartSymbol({ part, size = 40 }: { part: CircuitPart; size?: number }) {
  const svg = useMemo(() => renderCircuit({ v: 1, kind: "circuit", main: [] }, 120, 56, part).svg, [part]);
  return <span className="block [&>svg]:h-auto [&>svg]:w-full" style={{ width: size }} aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />;
}

/** Which part of the circuit is being changed: "main:2", "b1:0". */
type Where = { list: "main" | number; i: number };

/** The 7 parts as their symbols, one tap each; a switch also open or closed. */
function PartPicker({ part, onChange, onClose }: { part: CircuitPart; onChange: (p: CircuitPart) => void; onClose: () => void }) {
  const { t } = useI18n();
  return (
    <Sheet title={part.label || t(`fig_part_${part.type}` as MessageKey)} onClose={onClose}>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(4.75rem,1fr))] gap-1.5">
        {TYPES.map((type) => (
          <button key={type} type="button" onClick={() => onChange({ type, label: part.label, ...(type === "switch" ? { open: part.open } : {}) })} className={`${tile(part.type === type)} h-[4.5rem] gap-1 px-1 py-1.5`}>
            <PartSymbol part={{ type }} />
            <span className="text-center text-[11px] leading-tight">{t(`fig_part_${type}` as MessageKey)}</span>
          </button>
        ))}
      </div>
      {part.type === "switch" && (
        <div className="pt-1">
          <IconSegment
            label={t("fig_part_switch")}
            value={part.open ? "open" : "closed"}
            onChange={(v) => onChange({ ...part, open: v === "open" || undefined })}
            options={[
              { id: "closed", label: t("fig_part_closed"), icon: <PartSymbol part={{ type: "switch" }} size={36} /> },
              { id: "open", label: t("fig_part_open"), icon: <PartSymbol part={{ type: "switch", open: true }} size={36} /> },
            ]}
          />
        </div>
      )}
    </Sheet>
  );
}

function PartList({ parts, list, onChange, onPick }: { parts: CircuitPart[]; list: Where["list"]; onChange: (parts: CircuitPart[]) => void; onPick: (w: Where) => void }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {parts.map((p, i) => (
        <span key={i} className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface p-1">
          <button type="button" onClick={() => onPick({ list, i })} aria-label={t(`fig_part_${p.type}` as MessageKey)} title={t(`fig_part_${p.type}` as MessageKey)} className="grid h-11 w-14 place-items-center rounded-lg hover:bg-surface-subtle md:h-9">
            <PartSymbol part={p} size={48} />
          </button>
          <input value={p.label ?? ""} onChange={(e) => onChange(parts.map((x, k) => (k === i ? { ...x, label: e.target.value || undefined } : x)))} placeholder="R₁" className={`${input} w-14`} />
          <button type="button" aria-label={t("fig_remove")} onClick={() => onChange(parts.filter((_, k) => k !== i))} className="grid h-11 w-7 place-items-center text-ink-muted hover:text-danger md:h-8">
            <X size={14} />
          </button>
        </span>
      ))}
      {parts.length < 8 && <AddButton label={t("fig_part_add")} onClick={() => onChange([...parts, { type: "resistor" }])} />}
    </div>
  );
}

export function CircuitEditor({ figure, onChange }: { figure: CircuitFigure; onChange: (next: CircuitFigure) => void }) {
  const { t } = useI18n();
  const rendered = useMemo(() => renderCircuit(figure), [figure]);
  const set = (patch: Partial<CircuitFigure>) => onChange({ ...figure, ...patch });
  const branches = figure.branches ?? [];
  const meters = figure.meters ?? [];
  const parts = [...figure.main, ...branches.flat()].filter((p) => p.label && p.type !== "battery");
  // Each name once: two parts typed with the same name read as one in the voltmeter list.
  const labels = [...new Set(parts.map((p) => p.label!))];
  /** The lowest Rₙ no part is called yet, for a new branch's resistor. */
  const freeR = () => {
    const used = new Set([...figure.main, ...branches.flat()].map((p) => p.label));
    let n = 1;
    while (used.has(`R${n}`)) n++;
    return `R${n}`;
  };
  // A new voltmeter goes across something that has a voltage worth reading: a resistor or a lamp first.
  const firstLoad = parts.find((p) => ["resistor", "lamp", "rheostat"].includes(p.type))?.label ?? labels[0] ?? "";
  /** The part whose kind is being chosen: tapped on the drawing or in a list. */
  const [picking, setPicking] = useState<Where | null>(null);
  const listOf = (w: Where) => (w.list === "main" ? figure.main : branches[w.list] ?? []);
  const picked = picking ? listOf(picking)[picking.i] : undefined;
  const replace = (w: Where, next: CircuitPart) =>
    w.list === "main" ? set({ main: figure.main.map((x, k) => (k === w.i ? next : x)) }) : set({ branches: branches.map((b, k) => (k === w.list ? b.map((x, j) => (j === w.i ? next : x)) : b)) });

  // A tap on a symbol in the drawing picks that part.
  const onTap = (e: React.MouseEvent) => {
    const hit = (e.target as Element).closest?.("[data-el]")?.getAttribute("data-el");
    const m = hit && /^part:(main|b(\d+)):(\d+)$/.exec(hit);
    if (m) setPicking({ list: m[1] === "main" ? "main" : Number(m[2]), i: Number(m[3]) });
  };

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <div
        data-figure-editor="circuit"
        onClick={onTap}
        className="max-w-[480px] cursor-pointer overflow-hidden rounded-lg border border-line bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />
      {picking && picked && <PartPicker part={picked} onChange={(p) => replace(picking, p)} onClose={() => setPicking(null)} />}
      <p className="text-xs text-ink-muted">{t("fig_circuit_tap_hint")}</p>

      <div>
        <div className="mb-1 text-xs font-semibold text-ink-muted">{t("fig_circuit_series")}</div>
        <PartList parts={figure.main} list="main" onChange={(main) => set({ main })} onPick={setPicking} />
      </div>

      <div>
        <div className="mb-1 text-xs font-semibold text-ink-muted">{t("fig_circuit_parallel")}</div>
        <div className="space-y-1.5">
          {branches.map((b, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="mt-3 text-xs text-ink-muted">{i + 1}.</span>
              <PartList parts={b} list={i} onPick={setPicking} onChange={(ps) => set({ branches: ps.length ? branches.map((x, k) => (k === i ? ps : x)) : branches.filter((_, k) => k !== i) })} />
            </div>
          ))}
        </div>
        {branches.length < 4 && <AddButton label={t("fig_circuit_add_branch")} onClick={() => set({ branches: [...branches, [{ type: "resistor", label: freeR() }]] })} />}
      </div>

      <div>
        <div className="mb-1 text-xs font-semibold text-ink-muted">{t("fig_circuit_voltmeters")}</div>
        <div className="flex flex-wrap items-center gap-1.5">
          {meters.map((m, i) => (
            <span key={i} className="inline-flex items-center gap-1 rounded-xl border border-line bg-surface p-1 text-sm text-ink-secondary">
              <PartSymbol part={{ type: "voltmeter" }} size={40} />
              <select value={m.across} onChange={(e) => set({ meters: meters.map((x, k) => (k === i ? { ...x, across: e.target.value } : x)) })} className={`${input} min-h-9`}>
                <option value="">{t("fig_circuit_source")}</option>
                {labels.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              <button type="button" aria-label={t("fig_remove")} onClick={() => set({ meters: meters.filter((_, k) => k !== i) })} className="grid h-11 w-7 place-items-center text-ink-muted hover:text-danger md:h-8">
                <X size={14} />
              </button>
            </span>
          ))}
          {meters.length < 3 && <AddButton label={t("fig_circuit_add_voltmeter")} onClick={() => set({ meters: [...meters, { across: firstLoad }] })} />}
        </div>
      </div>
    </div>
  );
}
