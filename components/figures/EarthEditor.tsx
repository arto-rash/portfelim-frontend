"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { clock, earthFacts, renderEarth } from "@/lib/figures/earth";
import { SEASONS, SEASON_DATES, astroUnits, num } from "@/lib/figures/astro";
import type { EarthFigure } from "@/lib/figures/types";
import { controlCompactClasses } from "@/components/ui/Field";
import { Choice } from "./kit/Choice";
import { HEAD } from "./kit/controls";
import { Fields } from "./kit/Fields";
import { Finds } from "./kit/Finds";
import { IconToggle } from "./kit/IconToggle";

/** The seasons on the Earth's orbit, day and night at a latitude, or the time in two places. */

const STARTS: Record<EarthFigure["setup"], EarthFigure> = {
  seasons: { v: 1, kind: "earth", setup: "seasons" },
  daynight: { v: 1, kind: "earth", setup: "daynight", date: "june", lat: 40, unknown: "day" },
  zones: { v: 1, kind: "earth", setup: "zones", lonA: 50, lonB: 0, nameA: "Bakı", nameB: "London", time: 15, unknown: "time" },
};
export const EARTH_STARTER = STARTS.seasons;

export function EarthEditor({ figure, onChange }: { figure: EarthFigure; onChange: (next: EarthFigure) => void }) {
  const { t, lang } = useI18n();
  const L = figure.lang ?? lang;
  const rendered = useMemo(() => renderEarth(figure), [figure]);
  const f = useMemo(() => earthFacts(figure), [figure]);
  const set = (patch: Partial<EarthFigure>) => onChange({ ...figure, lang: L, ...patch });
  const U = astroUnits(L);
  const hours = (h: number) => `${num(h, 2)} ${U.h} (${clock(h)})`;
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice
        value={figure.setup}
        label={t("astro_tab_earth")}
        onChange={(s) => s !== figure.setup && onChange(structuredClone({ ...STARTS[s], lang: L }))}
        options={[{ id: "seasons", label: t("astro_seasons") }, { id: "daynight", label: t("astro_daynight") }, { id: "zones", label: t("astro_zones") }]}
      />
      <div data-figure-editor="earth" className="max-w-[500px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      {figure.setup === "seasons" && (
        <div className="space-y-1.5">
          <p className={HEAD}>{t("astro_ask")}</p>
          <Choice value={String(figure.mark ?? "")} label={t("astro_ask")} onChange={(id) => set({ mark: id ? Number(id) : undefined })} options={[{ id: "", label: t("mach_none") }, ...SEASON_DATES[L].map((d, k) => ({ id: String(k + 1), label: d }))]} />
          {figure.mark && <p className="text-sm text-ink-secondary">{t("mach_answer")}: <span className="font-medium text-ink">{SEASON_DATES[L][figure.mark - 1]} — {SEASONS[L][figure.mark - 1]}</span></p>}
        </div>
      )}
      {figure.setup === "daynight" && (
        <>
          <Choice value={figure.date ?? "june"} label={t("astro_date")} onChange={(date) => set({ date })} options={[{ id: "june", label: SEASON_DATES[L][0] }, { id: "december", label: SEASON_DATES[L][2] }, { id: "equinox", label: `${SEASON_DATES[L][3]} / ${SEASON_DATES[L][1]}` }]} />
          <Fields fields={[{ book: "φ", value: figure.lat ?? 40, unit: "°", min: -90, max: 90, onChange: (lat) => lat >= -90 && lat <= 90 && set({ lat }) }]} />
          <Finds value={figure.unknown ?? ""} onChange={(id) => set({ unknown: id || undefined })} answer={f.value === null ? null : hours(f.value)} options={[{ id: "day", label: t("astro_day") }, { id: "night", label: t("astro_night") }]} />
          <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
        </>
      )}
      {figure.setup === "zones" && (
        <>
          {(["A", "B"] as const).map((p) => (
            <div key={p} className="flex flex-wrap items-center gap-2">
              <input value={(p === "A" ? figure.nameA : figure.nameB) ?? ""} onChange={(e) => set(p === "A" ? { nameA: e.target.value || undefined } : { nameB: e.target.value || undefined })} placeholder={`${t("astro_city")} ${p}`} aria-label={`${t("astro_city")} ${p}`} className={`${controlCompactClasses} w-36`} />
              <Fields fields={[{ book: `λ_${p}`, value: (p === "A" ? figure.lonA : figure.lonB) ?? 0, unit: "°", min: -180, max: 180, onChange: (lon) => lon >= -180 && lon <= 180 && set(p === "A" ? { lonA: lon } : { lonB: lon }) }]} />
            </div>
          ))}
          <label className="flex flex-wrap items-center gap-2 text-sm text-ink-secondary">
            {t("astro_time")}
            <input
              type="time"
              value={clock(figure.time ?? 12).padStart(5, "0")}
              onChange={(e) => {
                const [h, m] = e.target.value.split(":").map(Number);
                if (Number.isFinite(h) && Number.isFinite(m)) set({ time: h + m / 60 });
              }}
              className={`${controlCompactClasses} w-32`}
            />
          </label>
          <Choice value={figure.rule ?? "local"} label={t("astro_zones")} onChange={(rule) => set({ rule: rule === "zone" ? "zone" : undefined })} options={[{ id: "local", label: t("astro_rule_local") }, { id: "zone", label: t("astro_rule_zone") }]} />
          <Finds
            value={figure.unknown ?? ""}
            onChange={(id) => set({ unknown: id || undefined })}
            answer={f.value === null ? null : figure.unknown === "dt" ? `${num(f.value, 2)} ${U.h}` : clock(f.value)}
            options={[{ id: "time", label: "t_B" }, { id: "dt", label: "Δt" }]}
          />
          <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
        </>
      )}
    </div>
  );
}
