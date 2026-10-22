"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { renderVectors, vectorFacts } from "@/lib/figures/vectors";
import type { VectorsFigure } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { Choice } from "./kit/Choice";
import { Fields } from "./kit/Fields";
import { Finds } from "./kit/Finds";

/** Two vectors added (parallelogram or triangle), one split into components, or a boat crossing a river. */

const STARTS: Record<VectorsFigure["setup"], VectorsFigure> = {
  add: { v: 1, kind: "vectors", setup: "add", vectors: [{ size: 3, angle: 0 }, { size: 4, angle: 90 }], unknown: "R", show: { values: true } },
  components: { v: 1, kind: "vectors", setup: "components", vectors: [{ size: 10, angle: 30 }], unknown: "x", show: { values: true } },
  river: { v: 1, kind: "vectors", setup: "river", vectors: [{ size: 4, angle: 90 }, { size: 3, angle: 0 }], unknown: "R", show: { values: true } },
};
export const VECTORS_STARTER = STARTS.add;
const num = (n: number) => formatNumber(Math.round(n * 100) / 100);

export function VectorsEditor({ figure, onChange }: { figure: VectorsFigure; onChange: (next: VectorsFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderVectors(figure), [figure]);
  const f = useMemo(() => vectorFacts(figure), [figure]);
  const set = (patch: Partial<VectorsFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  const unit = figure.quantity === "v" || figure.setup === "river" ? U.ms : U.N;
  const vec = (i: number, patch: Partial<{ size: number; angle: number }>) => set({ vectors: f.vectors.map((v, j) => (j === i ? { ...v, ...patch } : v)) });
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={figure.setup} label={t("phys_tab_vectors")} onChange={(s) => s !== figure.setup && onChange(structuredClone({ ...STARTS[s], lang: figure.lang ?? lang }))} options={(["add", "components", "river"] as const).map((id) => ({ id, label: t(`ve_${id}`) }))} />
      <div data-figure-editor="vectors" className="max-w-[440px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      {figure.setup === "add" && <Choice value={figure.rule ?? "parallelogram"} label={t("ve_rule")} onChange={(rule) => set({ rule })} options={[{ id: "parallelogram", label: t("ve_parallelogram") }, { id: "triangle", label: t("ve_triangle") }]} />}
      {f.vectors.map((v, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2 text-sm"><span className="w-4 font-medium text-ink">{i + 1}</span>
          <Fields fields={[{ book: "|v|", value: v.size, unit, onChange: (size) => size > 0 && vec(i, { size }) }, { book: "α", value: v.angle, unit: "°", min: -360, max: 360, onChange: (angle) => vec(i, { angle }) }]} />
        </div>
      ))}
      <Finds value={figure.unknown ?? ""} onChange={(id) => set({ unknown: id || undefined })} answer={f.value === null ? null : figure.unknown === "angle" ? `${num(f.value)}°` : `${num(f.value)} ${unit}`}
        options={figure.setup === "components" ? [{ id: "x", label: "x" }, { id: "y", label: "y" }] : [{ id: "R", label: "R" }, { id: "angle", label: "α" }]} />
      <div className="flex flex-wrap gap-2">
        <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
        {figure.setup !== "river" && <IconToggle on={figure.show?.grid !== false} onChange={(on) => set({ show: { ...figure.show, grid: on ? undefined : false } })} symbol="#" label={t("proj_grid")} />}
      </div>
    </div>
  );
}
