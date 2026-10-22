"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { moonFacts, renderMoon } from "@/lib/figures/moon";
import type { MoonFigure } from "@/lib/figures/types";
import { Choice } from "./kit/Choice";
import { HEAD } from "./kit/controls";
import { IconToggle } from "./kit/IconToggle";

/** The Moon's phases round the Earth (one asked "?"), or a solar or lunar eclipse. */

const STARTS: Record<MoonFigure["setup"], MoonFigure> = {
  phases: { v: 1, kind: "moon", setup: "phases", seen: true },
  eclipse: { v: 1, kind: "moon", setup: "eclipse", eclipse: "solar" },
};
export const MOON_STARTER = STARTS.phases;

export function MoonEditor({ figure, onChange }: { figure: MoonFigure; onChange: (next: MoonFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderMoon(figure), [figure]);
  const f = moonFacts(figure);
  const set = (patch: Partial<MoonFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={figure.setup} label={t("astro_tab_moon")} onChange={(s) => s !== figure.setup && onChange(structuredClone({ ...STARTS[s], lang: figure.lang ?? lang }))} options={[{ id: "phases", label: t("astro_phases") }, { id: "eclipse", label: t("astro_eclipse") }]} />
      <div data-figure-editor="moon" className="max-w-[520px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      {figure.setup === "eclipse" ? (
        <>
          <Choice value={figure.eclipse ?? "solar"} label={t("astro_eclipse")} onChange={(eclipse) => set({ eclipse })} options={[{ id: "solar", label: t("astro_solar_ecl") }, { id: "lunar", label: t("astro_lunar_ecl") }]} />
          <IconToggle on={!!figure.ask} onChange={(ask) => set({ ask: ask || undefined })} symbol="?" label={t("astro_ask_name")} />
        </>
      ) : (
        <>
          <div className="space-y-1.5">
            <p className={HEAD}>{t("astro_ask")}</p>
            <Choice value={String(f.mark ?? "")} label={t("astro_ask")} onChange={(id) => set({ mark: id ? Number(id) : undefined })} options={[{ id: "", label: t("mach_none") }, ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ id: String(n), label: String(n) }))]} />
            {f.phase && <p className="text-sm text-ink-secondary">{t("mach_answer")}: <span className="font-medium text-ink">{f.phase}</span></p>}
          </div>
          <IconToggle on={figure.seen !== false} onChange={(seen) => set({ seen })} symbol="◐" label={t("astro_seen")} />
        </>
      )}
    </div>
  );
}
