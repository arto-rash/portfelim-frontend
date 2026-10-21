"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { collisionFacts, renderCollision } from "@/lib/figures/collision";
import type { CollisionFigure } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { Choice } from "./kit/Choice";
import { Fields } from "./kit/Fields";
import { Finds } from "./kit/Finds";

/** Two bodies before and after a collision: elastic, or stuck together. Velocities + to the right. */

export const COLLISION_STARTER: CollisionFigure = { v: 1, kind: "collision", masses: [2, 1], before: [3, 0], stick: true, unknown: "u", show: { values: true } };
const num = (n: number) => formatNumber(Math.round(n * 100) / 100);

export function CollisionEditor({ figure, onChange }: { figure: CollisionFigure; onChange: (next: CollisionFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderCollision(figure), [figure]);
  const f = useMemo(() => collisionFacts(figure), [figure]);
  const set = (patch: Partial<CollisionFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={f.stick ? "stick" : "elastic"} label={t("phys_tab_collision")} onChange={(v) => set({ stick: v === "stick" || undefined, unknown: v === "stick" ? "u" : "u2" })} options={[{ id: "stick", label: t("co_stick") }, { id: "elastic", label: t("co_elastic") }]} />
      <div data-figure-editor="collision" className="max-w-[480px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      <Fields fields={[
        { book: "m₁", value: f.m[0], unit: U.kg, onChange: (n) => n > 0 && set({ masses: [n, f.m[1]] }) },
        { book: "v₁", value: f.v[0], unit: U.ms, min: -1e4, onChange: (n) => set({ before: [n, f.v[1]] }) },
        { book: "m₂", value: f.m[1], unit: U.kg, onChange: (n) => n > 0 && set({ masses: [f.m[0], n] }) },
        { book: "v₂", value: f.v[1], unit: U.ms, min: -1e4, onChange: (n) => set({ before: [f.v[0], n] }) },
      ]} />
      <Finds value={figure.unknown ?? ""} onChange={(id) => set({ unknown: id || undefined })} answer={f.value === null ? null : `${num(f.value)} ${figure.unknown === "p" ? U.kgms : U.ms}`}
        options={[...(f.stick ? [{ id: "u", label: "u" }] : [{ id: "u1", label: "u₁" }, { id: "u2", label: "u₂" }]), { id: "p", label: "p" }]} />
      <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
    </div>
  );
}
