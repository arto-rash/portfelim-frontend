"use client";

import { useI18n, type MessageKey } from "@/lib/i18n";
import type { EarthFigure, KeplerFigure, MoonFigure, SkyFigure, SolarFigure } from "@/lib/figures/types";
import { tile } from "./kit/controls";
import { SOLAR_STARTER, SolarEditor } from "./SolarEditor";
import { MOON_STARTER, MoonEditor } from "./MoonEditor";
import { EARTH_STARTER, EarthEditor } from "./EarthEditor";
import { SKY_STARTER, SkyEditor } from "./SkyEditor";
import { KEPLER_STARTER, KeplerEditor } from "./KeplerEditor";

/**
 * The "Astronomiya" figure section: astronomy is a subject of its own, not
 * a corner of physics. Five drawings, one row of tabs; each tab's editor
 * holds its own set-ups (phases or an eclipse, the seasons or time zones…).
 */

export type AstronomyFigure = SolarFigure | MoonFigure | EarthFigure | SkyFigure | KeplerFigure;
export const ASTRONOMY_KINDS = ["solar", "moon", "earth", "sky", "kepler"] as const;

const TABS: Record<AstronomyFigure["kind"], { label: MessageKey; start: AstronomyFigure }> = {
  solar: { label: "astro_tab_solar", start: SOLAR_STARTER },
  moon: { label: "astro_tab_moon", start: MOON_STARTER },
  earth: { label: "astro_tab_earth", start: EARTH_STARTER },
  sky: { label: "astro_tab_sky", start: SKY_STARTER },
  kepler: { label: "astro_tab_kepler", start: KEPLER_STARTER },
};

/** A new astronomy drawing, its names in the teacher's language. */
export const astronomyStarter = (lang: "az" | "ru" | "en", kind: AstronomyFigure["kind"] = "solar"): AstronomyFigure => ({ ...structuredClone(TABS[kind].start), lang });

export function AstronomySection({ figure, onChange }: { figure: AstronomyFigure; onChange: (next: AstronomyFigure) => void }) {
  const { t, lang } = useI18n();
  const chip = (on: boolean) => `${tile(on)} min-h-11 whitespace-nowrap px-3 text-sm md:min-h-9`;
  return (
    <div className="space-y-2">
      <div role="tablist" aria-label={t("fig_kind_astronomy")} className="flex flex-wrap gap-1.5">
        {ASTRONOMY_KINDS.map((kind) => (
          <button key={kind} type="button" role="tab" aria-selected={figure.kind === kind} onClick={() => figure.kind !== kind && onChange(astronomyStarter(figure.lang ?? lang, kind))} className={chip(figure.kind === kind)}>
            {t(TABS[kind].label)}
          </button>
        ))}
      </div>
      {figure.kind === "solar" ? (
        <SolarEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "moon" ? (
        <MoonEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "earth" ? (
        <EarthEditor figure={figure} onChange={onChange} />
      ) : figure.kind === "sky" ? (
        <SkyEditor figure={figure} onChange={onChange} />
      ) : (
        <KeplerEditor figure={figure} onChange={onChange} />
      )}
    </div>
  );
}
