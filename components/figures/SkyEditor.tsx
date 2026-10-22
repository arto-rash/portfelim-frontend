"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { renderSky, skyFacts } from "@/lib/figures/sky";
import { astroUnits, num } from "@/lib/figures/astro";
import type { SkyFigure } from "@/lib/figures/types";
import { Choice } from "./kit/Choice";
import { Fields } from "./kit/Fields";
import { Finds } from "./kit/Finds";
import { IconToggle } from "./kit/IconToggle";

/** The Dippers round Polaris, star trails, or the celestial sphere with a star's daily path. */

const STARTS: Record<SkyFigure["setup"], SkyFigure> = {
  dipper: { v: 1, kind: "sky", setup: "dipper" },
  trails: { v: 1, kind: "sky", setup: "trails", hours: 4, unknown: "angle" },
  sphere: { v: 1, kind: "sky", setup: "sphere", lat: 40, dec: 20, unknown: "h" },
};
export const SKY_STARTER = STARTS.dipper;

export function SkyEditor({ figure, onChange }: { figure: SkyFigure; onChange: (next: SkyFigure) => void }) {
  const { t, lang } = useI18n();
  const L = figure.lang ?? lang;
  const rendered = useMemo(() => renderSky(figure), [figure]);
  const f = useMemo(() => skyFacts(figure), [figure]);
  const set = (patch: Partial<SkyFigure>) => onChange({ ...figure, lang: L, ...patch });
  const U = astroUnits(L);
  const values = <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />;
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice
        value={figure.setup}
        label={t("astro_tab_sky")}
        onChange={(s) => s !== figure.setup && onChange(structuredClone({ ...STARTS[s], lang: L }))}
        options={[{ id: "dipper", label: t("astro_dipper") }, { id: "trails", label: t("astro_trails") }, { id: "sphere", label: t("astro_sphere") }]}
      />
      <div data-figure-editor="sky" className="max-w-[460px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      {figure.setup === "dipper" && (
        <>
          <Fields fields={[{ book: t("astro_turn"), value: figure.turn ?? 0, unit: "°", onChange: (turn) => Number.isFinite(turn) && set({ turn: ((turn % 360) + 360) % 360 || undefined }) }]} />
          <IconToggle on={!!figure.ask} onChange={(ask) => set({ ask: ask || undefined })} symbol="?" label={t("astro_ask_polaris")} />
          <IconToggle on={figure.show?.names !== false} onChange={(on) => set({ show: { ...figure.show, names: on ? undefined : false } })} symbol="Aa" label={t("astro_const_names")} />
        </>
      )}
      {figure.setup === "trails" && (
        <>
          <Fields fields={[{ book: "t", value: figure.hours ?? 4, unit: U.h, min: 0.1, max: 24, onChange: (hours) => hours > 0 && hours <= 24 && set({ hours }) }]} />
          <Finds value={figure.unknown ?? ""} onChange={(id) => set({ unknown: id || undefined })} answer={f.value === null ? null : figure.unknown === "angle" ? `${num(f.value, 1)}°` : `${num(f.value, 2)} ${U.h}`} options={[{ id: "angle", label: "α" }, { id: "hours", label: "t" }]} />
          {values}
        </>
      )}
      {figure.setup === "sphere" && (
        <>
          <Fields
            fields={[
              { book: "φ", value: figure.lat ?? 40, unit: "°", min: 0, max: 90, onChange: (lat) => lat >= 0 && lat <= 90 && set({ lat }) },
              { book: "δ", value: figure.dec ?? 20, unit: "°", min: -90, max: 90, onChange: (dec) => dec >= -90 && dec <= 90 && set({ dec }) },
            ]}
          />
          <Finds value={figure.unknown ?? ""} onChange={(id) => set({ unknown: id || undefined })} answer={f.value === null ? null : `${num(f.value, 2)}°`} options={[{ id: "h", label: "h" }, { id: "phi", label: "φ" }, { id: "delta", label: "δ" }]} />
          {values}
        </>
      )}
    </div>
  );
}
