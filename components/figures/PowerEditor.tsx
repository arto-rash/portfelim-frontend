"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { powerFacts, renderPower } from "@/lib/figures/power";
import type { PowerFigure } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { Choice } from "./kit/Choice";
import { Fields } from "./kit/Fields";
import { Finds } from "./kit/Finds";

/** A lamp on a source (P = UI, W = Pt), or an energy meter's two readings and the cost. */

const STARTS: Record<PowerFigure["setup"], PowerFigure> = {
  lamp: { v: 1, kind: "power", setup: "lamp", u: 220, i: 0.5, t: 3600, unknown: "P", show: { values: true } },
  meter: { v: 1, kind: "power", setup: "meter", before: 1250.4, after: 1310.9, price: 0.08, unknown: "cost", show: { values: true } },
};
export const POWER_STARTER = STARTS.lamp;
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);

export function PowerEditor({ figure, onChange }: { figure: PowerFigure; onChange: (next: PowerFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderPower(figure), [figure]);
  const f = useMemo(() => powerFacts(figure), [figure]);
  const set = (patch: Partial<PowerFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  const pos = (put: (n: number) => Partial<PowerFigure>) => (n: number) => n > 0 && set(put(n));
  const units: Record<string, string> = { P: U.W, I: U.A, U: U.V, R: U.ohm, W: U.J, used: U.kwh, cost: U.azn };
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={f.setup} label={t("phys_tab_power")} onChange={(s) => s !== f.setup && onChange(structuredClone({ ...STARTS[s], lang: figure.lang ?? lang }))} options={[{ id: "lamp", label: t("pw_lamp") }, { id: "meter", label: t("pw_meter") }]} />
      <div data-figure-editor="power" className="max-w-[420px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      {f.setup === "lamp"
        ? <Fields fields={[{ book: "U", value: f.u, unit: U.V, onChange: pos((u) => ({ u })) }, { book: "I", value: f.i, unit: U.A, onChange: pos((i) => ({ i })) }, { book: "t", value: f.t, unit: U.s, onChange: pos((t) => ({ t })) }]} />
        : <Fields fields={[{ book: U.before, value: figure.before ?? 1250.4, unit: U.kwh, onChange: pos((before) => ({ before })) }, { book: U.after, value: figure.after ?? 1310.9, unit: U.kwh, onChange: pos((after) => ({ after })) }, { book: "1 " + U.kwh, value: figure.price ?? 0.08, unit: U.azn, onChange: pos((price) => ({ price })) }]} />}
      <Finds value={figure.unknown ?? ""} onChange={(id) => set({ unknown: id || undefined })} answer={f.value === null ? null : `${num(f.value)} ${units[figure.unknown ?? ""] ?? ""}`}
        options={f.setup === "lamp" ? [{ id: "P", label: "P" }, { id: "W", label: "W" }, { id: "R", label: "R" }, { id: "I", label: "I" }] : [{ id: "used", label: "W" }, { id: "cost", label: U.azn }]} />
      <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
    </div>
  );
}
