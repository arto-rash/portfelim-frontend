"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { emFacts, renderEmForce } from "@/lib/figures/emforce";
import type { EmForceFigure } from "@/lib/figures/types";
import { num } from "@/lib/figures/charges";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { Choice } from "./kit/Choice";
import { Fields } from "./kit/Fields";
import { Finds } from "./kit/Finds";

/** A current or a charge in a magnetic field, a magnet and a coil, or a transformer. */

const STARTS: Record<EmForceFigure["setup"], EmForceFigure> = {
  current: { v: 1, kind: "emforce", setup: "current", field: "out", dir: "right", b: 0.5, i: 2, l: 0.4, unknown: "F", show: { values: true } },
  charge: { v: 1, kind: "emforce", setup: "charge", field: "in", dir: "right", q: 2, speed: 1e6, b: 0.5, unknown: "dir" },
  induction: { v: 1, kind: "emforce", setup: "induction", pole: "N", motion: "in", unknown: "dir" },
  transformer: { v: 1, kind: "emforce", setup: "transformer", n1: 100, n2: 500, u1: 220, unknown: "U2", show: { values: true } },
};
export const EMFORCE_STARTER = STARTS.current;

export function EmForceEditor({ figure, onChange }: { figure: EmForceFigure; onChange: (next: EmForceFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderEmForce(figure), [figure]);
  const e = useMemo(() => emFacts(figure), [figure]);
  const set = (patch: Partial<EmForceFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  const pos = (put: (n: number) => Partial<EmForceFigure>) => (n: number) => n > 0 && set(put(n));
  const dirs = [{ id: "right", label: "→" }, { id: "left", label: "←" }, { id: "up", label: "↑" }, { id: "down", label: "↓" }] as const;
  const units: Record<string, string> = { F: U.N, B: U.T, I: U.A, L: U.m, v: U.ms, q: U.uC, U2: U.V, N2: "" };
  const dirAnswer = e.setup === "induction" ? e.nearPole : { right: "→", left: "←", up: "↑", down: "↓" }[e.force];
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={e.setup} label={t("phys_tab_emforce")} onChange={(s) => s !== e.setup && onChange(structuredClone({ ...STARTS[s], lang: figure.lang ?? lang }))} options={(["current", "charge", "induction", "transformer"] as const).map((id) => ({ id, label: t(`em_${id}`) }))} />
      <div data-figure-editor="emforce" className="max-w-[440px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      {(e.setup === "current" || e.setup === "charge") && (
        <div className="flex flex-wrap items-center gap-2">
          <Choice value={figure.field ?? "out"} label="B" onChange={(field) => set({ field })} options={[{ id: "out", label: "B ⊙" }, { id: "in", label: "B ×" }]} />
          <Choice value={figure.dir ?? "right"} label={e.setup === "current" ? "I" : "v"} onChange={(dir) => set({ dir })} options={dirs.map((d) => ({ id: d.id, label: `${e.setup === "current" ? "I" : "v"} ${d.label}` }))} />
        </div>
      )}
      {e.setup === "current" && <Fields fields={[{ book: "B", value: figure.b ?? 0.5, unit: U.T, onChange: pos((b) => ({ b })) }, { book: "I", value: figure.i ?? 2, unit: U.A, onChange: pos((i) => ({ i })) }, { book: "l", value: figure.l ?? 0.4, unit: U.m, onChange: pos((l) => ({ l })) }]} />}
      {e.setup === "charge" && <Fields fields={[{ book: "B", value: figure.b ?? 0.5, unit: U.T, onChange: pos((b) => ({ b })) }, { book: "q", value: figure.q ?? 2, unit: U.uC, min: -1e6, onChange: (q) => q !== 0 && set({ q }) }, { book: "v", value: figure.speed ?? 1e6, unit: U.ms, onChange: pos((speed) => ({ speed })) }]} />}
      {e.setup === "induction" && (
        <div className="flex flex-wrap items-center gap-2">
          <Choice value={figure.pole ?? "N"} label={t("mg_pole")} onChange={(pole) => set({ pole })} options={[{ id: "N", label: "N →" }, { id: "S", label: "S →" }]} />
          <Choice value={figure.motion ?? "in"} label="v" onChange={(motion) => set({ motion })} options={[{ id: "in", label: t("em_push") }, { id: "out", label: t("em_pull") }]} />
        </div>
      )}
      {e.setup === "transformer" && <Fields fields={[{ book: "N₁", value: figure.n1 ?? 100, onChange: pos((n1) => ({ n1 })) }, { book: "N₂", value: figure.n2 ?? 500, onChange: pos((n2) => ({ n2 })) }, { book: "U₁", value: figure.u1 ?? 220, unit: U.V, onChange: pos((u1) => ({ u1 })) }]} />}
      <Finds value={figure.unknown ?? ""} onChange={(id) => set({ unknown: id || undefined })} answer={figure.unknown === "dir" ? dirAnswer : e.value === null ? null : `${num(e.value)} ${units[figure.unknown ?? ""] ?? ""}`}
        options={e.setup === "transformer" ? [{ id: "U2", label: "U₂" }, { id: "N2", label: "N₂" }] : e.setup === "induction" ? [{ id: "dir", label: t("mg_pole") }] : [{ id: "dir", label: t("em_dir") }, { id: "F", label: "F" }, { id: "B", label: "B" }, ...(e.setup === "current" ? [{ id: "I", label: "I" }] : [{ id: "v", label: "v" }])]} />
      {e.setup !== "induction" && <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />}
    </div>
  );
}
