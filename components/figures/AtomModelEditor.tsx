"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { renderAtomModel } from "@/lib/figures/atommodel";
import type { AtomModelFigure } from "@/lib/figures/types";
import { Choice } from "./kit/Choice";
import { Fields } from "./kit/Fields";

/** Thomson's, Rutherford's or Bohr's atom; for Bohr's, which orbits the electron jumps between. */

export const ATOMMODEL_STARTER: AtomModelFigure = { v: 1, kind: "atommodel", model: "bohr", from: 3, to: 2, orbits: 4 };

export function AtomModelEditor({ figure, onChange }: { figure: AtomModelFigure; onChange: (next: AtomModelFigure) => void }) {
  const { t } = useI18n();
  const rendered = useMemo(() => renderAtomModel(figure), [figure]);
  const set = (patch: Partial<AtomModelFigure>) => onChange({ ...figure, ...patch });
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={figure.model} label={t("phys_tab_atommodel")} onChange={(model) => set({ model })} options={[{ id: "thomson", label: t("am_thomson") }, { id: "rutherford", label: t("am_rutherford") }, { id: "bohr", label: t("am_bohr") }]} />
      <div data-figure-editor="atommodel" className="max-w-[440px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      {figure.model === "bohr" && (
        <Fields fields={[
          { book: t("am_from"), value: figure.from ?? 3, min: 1, max: 5, onChange: (n) => set({ from: Math.round(n) }) },
          { book: t("am_to"), value: figure.to ?? 2, min: 1, max: 5, onChange: (n) => set({ to: Math.round(n) }) },
          { book: t("am_orbits"), value: figure.orbits ?? 4, min: 2, max: 5, onChange: (n) => set({ orbits: Math.round(n) }) },
        ]} />
      )}
    </div>
  );
}
