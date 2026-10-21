"use client";

import { useMemo } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { chargesFacts, num, renderCharges } from "@/lib/figures/charges";
import type { ChargesFigure } from "@/lib/figures/types";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { HEAD } from "./kit/controls";
import { Choice } from "./kit/Choice";
import { AddButton } from "./kit/Buttons";
import { NumberField } from "./NumberField";
import { controlCompactClasses } from "@/components/ui/Field";

/** Point charges and their field lines (Coulomb's law between the first two), or a uniform field between plates. */

const STARTS: Record<ChargesFigure["setup"], ChargesFigure> = {
  points: { v: 1, kind: "charges", setup: "points", charges: [{ x: 0, y: 0, q: 2 }, { x: 3, y: 0, q: -2 }], unknown: "F", show: { values: true } },
  plates: { v: 1, kind: "charges", setup: "plates", voltage: 200, gap: 2, charge: 4, unknown: "E", show: { values: true } },
};
export const CHARGES_STARTER = STARTS.points;

const input = `w-20 ${controlCompactClasses}`;
const SUB = ["₁", "₂", "₃"];

export function ChargesEditor({ figure, onChange }: { figure: ChargesFigure; onChange: (next: ChargesFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderCharges(figure), [figure]);
  const f = useMemo(() => chargesFacts(figure), [figure]);
  const set = (patch: Partial<ChargesFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  const unknown = figure.unknown ?? "";
  const charges = f.charges;
  const finds = f.setup === "plates" ? [["E", "E", U.vm], ["F", "F", U.N]] : charges.length > 1 ? [["F", "F", U.N], ["r", "r", U.cm]] : [];
  const asked = finds.find(([k]) => k === unknown);
  const value = f.value === null ? "" : num(f.value);

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={f.setup} label={t("phys_tab_charges")} onChange={(s) => s !== f.setup && onChange(structuredClone({ ...STARTS[s], lang: figure.lang ?? lang }))} options={[{ id: "points", label: t("ch_points") }, { id: "plates", label: t("ch_plates") }]} />
      <div data-figure-editor="charges" className="max-w-[480px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      {f.setup === "points" ? (
        <div className="space-y-1.5 text-sm text-ink-secondary">
          {charges.map((c, i) => (
            <div key={i} className="flex flex-wrap items-center gap-1.5">
              <i className="w-6">q{SUB[i]}</i>
              <NumberField value={c.q} min={-1e6} max={1e6} onChange={(q) => q !== 0 && set({ charges: charges.map((x, j) => (j === i ? { ...x, q } : x)) })} className={input} ariaLabel={`q${i + 1}`} />
              {U.nC}
              <i>x</i>
              <NumberField value={c.x} min={-1000} max={1000} onChange={(x) => set({ charges: charges.map((o, j) => (j === i ? { ...o, x } : o)) })} className={input} ariaLabel={`x${i + 1}`} />
              <i>y</i>
              <NumberField value={c.y} min={-1000} max={1000} onChange={(y) => set({ charges: charges.map((o, j) => (j === i ? { ...o, y } : o)) })} className={input} ariaLabel={`y${i + 1}`} />
              {U.cm}
              {charges.length > 1 && (
                <button type="button" aria-label={t("fig_remove")} onClick={() => set({ charges: charges.filter((_, j) => j !== i), unknown: undefined })} className="grid h-11 w-11 place-items-center rounded-lg text-ink-muted hover:bg-surface-subtle hover:text-danger md:h-9 md:w-9">
                  <X size={16} aria-hidden />
                </button>
              )}
            </div>
          ))}
          {charges.length < 3 && <AddButton label={t("ch_add")} onClick={() => set({ charges: [...charges, { x: charges[charges.length - 1].x + 2, y: 2, q: 1 }] })} />}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
          {([["U", figure.voltage ?? 200, (n: number) => ({ voltage: n }), U.V], ["d", figure.gap ?? 2, (n: number) => ({ gap: n }), U.cm], ["q", figure.charge ?? 4, (n: number) => ({ charge: n }), U.nC]] as const).map(([book, v, put, unit]) => (
            <label key={book} className="flex items-center gap-1.5">
              <i>{book}</i>
              <NumberField value={v} min={book === "q" ? -1e6 : 0} max={1e7} onChange={(n) => n !== 0 && (book === "q" || n > 0) && set(put(n))} className={input} ariaLabel={book} />
              {unit}
            </label>
          ))}
        </div>
      )}
      {finds.length > 0 && (
        <div className="space-y-1.5">
          <p className={HEAD}>{t("mach_find")}</p>
          <Choice value={asked ? unknown : ""} label={t("mach_find")} onChange={(id) => set({ unknown: id || undefined })} options={[...finds.map(([k, book]) => ({ id: k, label: <i>{book}</i> })), { id: "", label: t("mach_none") }]} />
          {asked && value && <p className="text-sm text-ink-secondary">{t("mach_answer")}: <span className="font-medium text-ink">{value} {asked[2]}</span></p>}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
        {f.setup === "points" && <IconToggle on={figure.show?.lines !== false} onChange={(on) => set({ show: { ...figure.show, lines: on ? undefined : false } })} symbol="⤳" label={t("ch_lines")} />}
      </div>
    </div>
  );
}
