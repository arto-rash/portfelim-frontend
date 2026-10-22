"use client";

import { useMemo } from "react";
import { X } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import { renderSound, soundFacts } from "@/lib/figures/sound";
import type { SoundFigure } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { Choice } from "./kit/Choice";
import { Fields } from "./kit/Fields";
import { Finds } from "./kit/Finds";
import { AddButton } from "./kit/Buttons";

/** An echo (s = vt/2), or sound waves compared (amplitude: loudness; frequency: pitch). */

const STARTS: Record<SoundFigure["setup"], SoundFigure> = {
  echo: { v: 1, kind: "sound", setup: "echo", time: 2, speed: 340, unknown: "s", show: { values: true } },
  compare: { v: 1, kind: "sound", setup: "compare", waves: [{ amplitude: 1, frequency: 2 }, { amplitude: 0.5, frequency: 2 }, { amplitude: 1, frequency: 5 }] },
};
export const SOUND_STARTER = STARTS.echo;
const num = (n: number) => formatNumber(Math.round(n * 1000) / 1000);

export function SoundEditor({ figure, onChange }: { figure: SoundFigure; onChange: (next: SoundFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderSound(figure), [figure]);
  const f = useMemo(() => soundFacts(figure), [figure]);
  const set = (patch: Partial<SoundFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  const waves = figure.waves ?? [];
  const units: Record<string, string> = { s: U.m, t: U.s, v: U.ms };
  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={figure.setup} label={t("phys_tab_sound")} onChange={(s) => s !== figure.setup && onChange(structuredClone({ ...STARTS[s], lang: figure.lang ?? lang }))} options={[{ id: "echo", label: t("so_echo") }, { id: "compare", label: t("so_compare") }]} />
      <div data-figure-editor="sound" className="max-w-[460px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      {figure.setup === "echo" ? (
        <>
          <Fields fields={[{ book: "t", value: f.t, unit: U.s, onChange: (time) => time > 0 && set({ time, distance: undefined }) }, { book: "v", value: f.v, unit: U.ms, onChange: (speed) => speed > 0 && set({ speed }) }]} />
          <Finds value={figure.unknown ?? ""} onChange={(id) => set({ unknown: id || undefined })} answer={f.value === null ? null : `${num(f.value)} ${units[figure.unknown ?? ""]}`} options={[{ id: "s", label: "s" }, { id: "t", label: "t" }, { id: "v", label: "v" }]} />
          <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
        </>
      ) : (
        <div className="space-y-1.5 text-sm text-ink-secondary">
          {waves.map((w, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <span className="w-4 font-medium text-ink">{i + 1}</span>
              <Fields fields={[{ book: "A", value: w.amplitude, onChange: (amplitude) => amplitude > 0 && set({ waves: waves.map((x, j) => (j === i ? { ...x, amplitude } : x)) }) }, { book: "ν", value: w.frequency, onChange: (frequency) => frequency > 0 && set({ waves: waves.map((x, j) => (j === i ? { ...x, frequency } : x)) }) }]} />
              {waves.length > 2 && <button type="button" aria-label={t("fig_remove")} onClick={() => set({ waves: waves.filter((_, j) => j !== i) })} className="grid h-11 w-11 place-items-center rounded-lg text-ink-muted hover:text-danger md:h-9 md:w-9"><X size={16} aria-hidden /></button>}
            </div>
          ))}
          {waves.length < 3 && <AddButton label={t("so_wave")} onClick={() => set({ waves: [...waves, { amplitude: 1, frequency: 3 }] })} />}
        </div>
      )}
    </div>
  );
}
