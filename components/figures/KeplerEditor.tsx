"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { keplerFacts, renderKepler } from "@/lib/figures/kepler";
import { astroUnits, num } from "@/lib/figures/astro";
import type { KeplerFigure } from "@/lib/figures/types";
import { controlCompactClasses } from "@/components/ui/Field";
import { Choice } from "./kit/Choice";
import { Fields } from "./kit/Fields";
import { Finds } from "./kit/Finds";
import { IconToggle } from "./kit/IconToggle";

/** An orbit (perihelion, aphelion, a, e), equal areas in equal times, or T² ∝ a³ for two bodies. */

const STARTS: Record<KeplerFigure["setup"], KeplerFigure> = {
  orbit: { v: 1, kind: "kepler", setup: "orbit", rp: 1, ra: 3, unknown: "a" },
  areas: { v: 1, kind: "kepler", setup: "areas", e: 0.6 },
  third: { v: 1, kind: "kepler", setup: "third", a1: 1, t1: 1, a2: 4, unknown: "T2" },
};
export const KEPLER_STARTER = STARTS.orbit;

export function KeplerEditor({ figure, onChange }: { figure: KeplerFigure; onChange: (next: KeplerFigure) => void }) {
  const { t, lang } = useI18n();
  const L = figure.lang ?? lang;
  const rendered = useMemo(() => renderKepler(figure), [figure]);
  const f = useMemo(() => keplerFacts(figure), [figure]);
  const set = (patch: Partial<KeplerFigure>) => onChange({ ...figure, lang: L, ...patch });
  const U = astroUnits(L);
  const unit = figure.unit === "mkm" ? U.mkm : U.au;
  const values = <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />;
  const names = figure.names ?? [];
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice
        value={figure.setup}
        label={t("astro_tab_kepler")}
        onChange={(s) => s !== figure.setup && onChange(structuredClone({ ...STARTS[s], lang: L }))}
        options={[{ id: "orbit", label: t("astro_orbit") }, { id: "areas", label: t("astro_areas") }, { id: "third", label: "T² ~ a³" }]}
      />
      <div data-figure-editor="kepler" className="max-w-[480px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      {figure.setup === "orbit" && (
        <>
          <Fields
            fields={[
              { book: "r_p", value: figure.rp ?? 1, unit, onChange: (rp) => rp > 0 && set({ rp }) },
              { book: "r_a", value: figure.ra ?? 3, unit, onChange: (ra) => ra > 0 && set({ ra }) },
            ]}
          />
          <Choice value={figure.unit ?? "au"} label={t("astro_orbit")} onChange={(u) => set({ unit: u === "mkm" ? "mkm" : undefined })} options={[{ id: "au", label: U.au }, { id: "mkm", label: U.mkm }]} />
          <Finds value={figure.unknown ?? ""} onChange={(id) => set({ unknown: id || undefined })} answer={f.value === null ? null : figure.unknown === "e" ? num(f.value) : `${num(f.value)} ${unit}`} options={[{ id: "a", label: "a" }, { id: "e", label: "e" }, { id: "rp", label: "r_p" }, { id: "ra", label: "r_a" }]} />
          {values}
        </>
      )}
      {figure.setup === "areas" && (
        <>
          <Fields fields={[{ book: "e", value: figure.e ?? 0.6, min: 0, max: 0.9, onChange: (e) => e >= 0 && e <= 0.9 && set({ e }) }]} />
          <Finds value={figure.unknown ?? ""} onChange={(id) => set({ unknown: id || undefined })} answer={f.value === null ? null : num(f.value)} options={[{ id: "ratio", label: "v₁/v₂" }]} />
          {values}
        </>
      )}
      {figure.setup === "third" && (
        <>
          {[0, 1].map((i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <input value={names[i] ?? ""} onChange={(e) => { const next = [names[0] ?? "", names[1] ?? ""]; next[i] = e.target.value; set({ names: next.some((n) => n.trim()) ? next : undefined }); }} placeholder={`${t("astro_body")} ${i + 1}`} aria-label={`${t("astro_body")} ${i + 1}`} className={`${controlCompactClasses} w-32`} />
              {i === 0 ? (
                <Fields fields={[{ book: "a_1", value: figure.a1 ?? 1, unit: U.au, onChange: (a1) => a1 > 0 && set({ a1 }) }, { book: "T_1", value: figure.t1 ?? 1, unit: U.y, onChange: (t1) => t1 > 0 && set({ t1 }) }]} />
              ) : figure.unknown === "a2" ? (
                <Fields fields={[{ book: "T_2", value: figure.t2 ?? 8, unit: U.y, onChange: (t2) => t2 > 0 && set({ t2 }) }]} />
              ) : (
                <Fields fields={[{ book: "a_2", value: figure.a2 ?? 4, unit: U.au, onChange: (a2) => a2 > 0 && set({ a2 }) }]} />
              )}
            </div>
          ))}
          <Finds
            value={figure.unknown ?? ""}
            // Asking a₂ keeps the period it had, and back: the drawing stays the same orbit.
            onChange={(id) => set(id === "a2" ? { unknown: "a2", t2: (f as { t2: number }).t2, a2: undefined } : { unknown: id || undefined, a2: (f as { a2: number }).a2, t2: undefined })}
            answer={f.value === null ? null : figure.unknown === "a2" ? `${num(f.value)} ${U.au}` : `${num(f.value)} ${U.y}`}
            options={[{ id: "T2", label: "T_2" }, { id: "a2", label: "a_2" }]}
          />
          {values}
        </>
      )}
    </div>
  );
}
