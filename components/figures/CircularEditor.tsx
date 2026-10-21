"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { circularFacts, renderCircular } from "@/lib/figures/circular";
import type { CircularFigure } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { Fields } from "./kit/Fields";
import { Finds } from "./kit/Finds";

/** A body going round a circle: radius and speed; the teacher picks what the student finds. */

export const CIRCULAR_STARTER: CircularFigure = { v: 1, kind: "circular", radius: 2, speed: 4, unknown: "a", show: { values: true } };
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);

export function CircularEditor({ figure, onChange }: { figure: CircularFigure; onChange: (next: CircularFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderCircular(figure), [figure]);
  const c = useMemo(() => circularFacts(figure), [figure]);
  const set = (patch: Partial<CircularFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  const units: Record<string, string> = { v: U.ms, a: U.ms2, T: U.s, f: U.hz, omega: U.rads, R: U.m };
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <div data-figure-editor="circular" className="max-w-[420px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      <Fields fields={[{ book: "R", value: c.R, unit: U.m, onChange: (n) => n > 0 && set({ radius: n }) }, { book: "v", value: c.v, unit: U.ms, onChange: (n) => n > 0 && set({ speed: n, period: undefined }) }]} />
      <Finds value={figure.unknown ?? ""} onChange={(id) => set({ unknown: id || undefined })} answer={c.value === null ? null : `${num(c.value)} ${units[figure.unknown ?? ""] ?? ""}`}
        options={[{ id: "a", label: "a" }, { id: "T", label: "T" }, { id: "f", label: "ν" }, { id: "omega", label: "ω" }, { id: "v", label: "v" }]} />
      <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
    </div>
  );
}
