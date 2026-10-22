"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { renderSolar, solarFacts } from "@/lib/figures/solar";
import { PLANETS, astroName } from "@/lib/figures/astro";
import type { SolarFigure } from "@/lib/figures/types";
import { Choice } from "./kit/Choice";
import { HEAD } from "./kit/controls";

/** The planets on their orbits or side by side to scale; one marked "?" for the student to name. */

export const SOLAR_STARTER: SolarFigure = { v: 1, kind: "solar", view: "orbits", labels: "names" };

export function SolarEditor({ figure, onChange }: { figure: SolarFigure; onChange: (next: SolarFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderSolar(figure), [figure]);
  const f = solarFacts(figure);
  const set = (patch: Partial<SolarFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={figure.view} label={t("astro_tab_solar")} onChange={(view) => set({ view })} options={[{ id: "orbits", label: t("astro_orbits") }, { id: "sizes", label: t("astro_sizes") }]} />
      <div data-figure-editor="solar" className="max-w-[480px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      <Choice value={figure.labels ?? "names"} label={t("astro_names")} onChange={(labels) => set({ labels })} options={[{ id: "names", label: t("astro_names") }, { id: "numbers", label: t("astro_numbers") }]} />
      <div className="space-y-1.5">
        <p className={HEAD}>{t("astro_ask")}</p>
        <Choice
          value={String(f.mark ?? "")}
          label={t("astro_ask")}
          onChange={(id) => set({ mark: id ? Number(id) : undefined })}
          options={[{ id: "", label: t("mach_none") }, ...PLANETS.map((p, k) => ({ id: String(k + 1), label: astroName(p.id, figure.lang ?? lang) }))]}
        />
      </div>
    </div>
  );
}
