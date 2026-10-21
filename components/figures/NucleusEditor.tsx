"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { nucleusFacts, renderNucleus } from "@/lib/figures/nucleus";
import type { NucleusFigure } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { Choice } from "./kit/Choice";
import { Fields } from "./kit/Fields";
import { Finds } from "./kit/Finds";
import { AddButton } from "./kit/Buttons";

/** Energy levels and a transition, a half-life curve, or an α/β decay chain. */

const STARTS: Record<NucleusFigure["setup"], NucleusFigure> = {
  levels: { v: 1, kind: "nucleus", setup: "levels", transitions: [{ from: 3, to: 2 }], unknown: "E", show: { values: true } },
  decay: { v: 1, kind: "nucleus", setup: "decay", n0: 1000, half: 2, unit: "d", at: 6, unknown: "N" },
  chain: { v: 1, kind: "nucleus", setup: "chain", z: 92, a: 238, steps: ["alpha", "beta"], unknown: "Z" },
};
export const NUCLEUS_STARTER = STARTS.levels;
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);

export function NucleusEditor({ figure, onChange }: { figure: NucleusFigure; onChange: (next: NucleusFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderNucleus(figure), [figure]);
  const f = useMemo(() => nucleusFacts(figure), [figure]);
  const set = (patch: Partial<NucleusFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  const tr = f.transitions[0] ?? { from: 3, to: 2 };
  const steps = figure.steps ?? ["alpha", "beta"];
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={f.setup} label={t("phys_tab_nucleus")} onChange={(s) => s !== f.setup && onChange(structuredClone({ ...STARTS[s], lang: figure.lang ?? lang }))} options={[{ id: "levels", label: t("nu_levels") }, { id: "decay", label: t("nu_decay") }, { id: "chain", label: t("nu_chain") }]} />
      <div data-figure-editor="nucleus" className="max-w-[480px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      {f.setup === "levels" && <Fields fields={[{ book: "n₁", value: tr.from, min: 1, max: f.levels.length, onChange: (n) => set({ transitions: [{ from: Math.round(n), to: tr.to }] }) }, { book: "n₂", value: tr.to, min: 1, max: f.levels.length, onChange: (n) => set({ transitions: [{ from: tr.from, to: Math.round(n) }] }) }]} />}
      {f.setup === "decay" && <Fields fields={[{ book: "N₀", value: f.n0, onChange: (n) => n > 0 && set({ n0: n }) }, { book: "T", value: f.half, onChange: (n) => n > 0 && set({ half: n }) }, { book: "t", value: figure.at ?? f.half * 2, onChange: (n) => set({ at: n }) }]} />}
      {f.setup === "chain" && (
        <div className="space-y-2">
          <Fields fields={[{ book: "Z", value: figure.z ?? 92, min: 1, max: 118, onChange: (n) => set({ z: Math.round(n) }) }, { book: "A", value: figure.a ?? 238, min: 1, max: 300, onChange: (n) => set({ a: Math.round(n) }) }]} />
          <div className="flex flex-wrap items-center gap-2">
            {steps.map((s, i) => (
              <button key={i} type="button" onClick={() => set({ steps: steps.map((x, j) => (j === i ? (x === "alpha" ? "beta" : "alpha") : x)) })} className="min-h-11 rounded-lg border border-line bg-surface px-3 text-base md:min-h-9">{s === "alpha" ? "α" : "β"}</button>
            ))}
            {steps.length < 5 && <AddButton label="α/β" onClick={() => set({ steps: [...steps, "alpha"] })} />}
            {steps.length > 1 && <button type="button" onClick={() => set({ steps: steps.slice(0, -1) })} className="min-h-11 px-2 text-sm text-ink-muted md:min-h-9">−</button>}
          </div>
        </div>
      )}
      <Finds value={figure.unknown ?? ""} onChange={(id) => set({ unknown: id || undefined })} answer={f.value === null ? null : `${num(f.value)}${figure.unknown === "E" ? ` ${U.ev}` : ""}`}
        options={f.setup === "levels" ? [{ id: "E", label: "E" }] : f.setup === "decay" ? [{ id: "N", label: "N" }, { id: "T", label: "T" }] : [{ id: "Z", label: "Z" }, { id: "A", label: "A" }]} />
      {f.setup !== "chain" && <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />}
    </div>
  );
}
