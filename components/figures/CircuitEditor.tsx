"use client";

import { useMemo } from "react";
import { Plus, X } from "lucide-react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { renderCircuit } from "@/lib/figures/circuit";
import type { CircuitFigure, CircuitPart, CircuitPartType } from "@/lib/figures/types";

/**
 * A circuit put together from its parts, as a problem describes it: what is
 * in series with the source, which branches are in parallel, where the
 * voltmeters are. The drawing lays itself out.
 */

const TYPES: CircuitPartType[] = ["battery", "resistor", "rheostat", "lamp", "switch", "ammeter", "capacitor"];

const input = "rounded border border-slate-200 bg-white px-1.5 py-0.5 text-sm text-slate-700 outline-none focus:border-brand-500";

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

function PartRow({ part, onChange, onRemove }: { part: CircuitPart; onChange: (p: CircuitPart) => void; onRemove: () => void }) {
  const { t } = useI18n();
  return (
    <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-1 py-0.5">
      <select value={part.type} onChange={(e) => onChange({ type: e.target.value as CircuitPartType, label: part.label })} className="bg-transparent text-xs text-slate-600 outline-none">
        {TYPES.map((type) => (
          <option key={type} value={type}>
            {t(`fig_part_${type}` as MessageKey)}
          </option>
        ))}
      </select>
      <input value={part.label ?? ""} onChange={(e) => onChange({ ...part, label: e.target.value || undefined })} placeholder="R₁" className={`${input} w-12`} />
      {part.type === "switch" && (
        <button type="button" onClick={() => onChange({ ...part, open: !part.open || undefined })} className="text-xs text-slate-500 hover:text-brand-600">
          {part.open ? t("fig_part_open") : t("fig_part_closed")}
        </button>
      )}
      <button type="button" aria-label={t("fig_remove")} onClick={onRemove} className="text-slate-400 hover:text-red-600">
        <X size={12} />
      </button>
    </span>
  );
}

function PartList({ parts, onChange }: { parts: CircuitPart[]; onChange: (parts: CircuitPart[]) => void }) {
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {parts.map((p, i) => (
        <PartRow key={i} part={p} onChange={(next) => onChange(parts.map((x, k) => (k === i ? next : x)))} onRemove={() => onChange(parts.filter((_, k) => k !== i))} />
      ))}
      {parts.length < 8 && (
        <button type="button" onClick={() => onChange([...parts, { type: "resistor" }])} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand-600">
          <Plus size={12} /> {t("fig_part_add")}
        </button>
      )}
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
  const labels = parts.map((p) => p.label!);
  // A new voltmeter goes across something that has a voltage worth reading: a resistor or a lamp first.
  const firstLoad = parts.find((p) => ["resistor", "lamp", "rheostat"].includes(p.type))?.label ?? labels[0] ?? "";

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <div
        data-figure-editor="circuit"
        className="max-w-[480px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />

      <div>
        <div className="mb-1 text-xs font-semibold text-slate-500">{t("fig_circuit_series")}</div>
        <PartList parts={figure.main} onChange={(main) => set({ main })} />
      </div>

      <div>
        <div className="mb-1 text-xs font-semibold text-slate-500">{t("fig_circuit_parallel")}</div>
        <div className="space-y-1.5">
          {branches.map((b, i) => (
            <div key={i} className="flex items-start gap-2">
              <span className="mt-1 text-xs text-slate-400">{i + 1}.</span>
              <PartList parts={b} onChange={(parts) => set({ branches: parts.length ? branches.map((x, k) => (k === i ? parts : x)) : branches.filter((_, k) => k !== i) })} />
            </div>
          ))}
        </div>
        {branches.length < 4 && (
          <button type="button" onClick={() => set({ branches: [...branches, [{ type: "resistor", label: `R${branches.length + 1}` }]] })} className="mt-1 inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand-600">
            <Plus size={12} /> {t("fig_circuit_add_branch")}
          </button>
        )}
      </div>

      <div>
        <div className="mb-1 text-xs font-semibold text-slate-500">{t("fig_circuit_voltmeters")}</div>
        <div className="flex flex-wrap items-center gap-1.5">
          {meters.map((m, i) => (
            <span key={i} className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-1 py-0.5 text-xs text-slate-600">
              V
              <select value={m.across} onChange={(e) => set({ meters: meters.map((x, k) => (k === i ? { ...x, across: e.target.value } : x)) })} className="bg-transparent outline-none">
                <option value="">{t("fig_circuit_source")}</option>
                {labels.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              <button type="button" aria-label={t("fig_remove")} onClick={() => set({ meters: meters.filter((_, k) => k !== i) })} className="text-slate-400 hover:text-red-600">
                <X size={12} />
              </button>
            </span>
          ))}
          {meters.length < 3 && (
            <button type="button" onClick={() => set({ meters: [...meters, { across: firstLoad }] })} className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-brand-600">
              <Plus size={12} /> {t("fig_circuit_add_voltmeter")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
