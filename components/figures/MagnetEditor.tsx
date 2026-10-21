"use client";

import { useMemo } from "react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { renderMagnet } from "@/lib/figures/magnet";
import type { MagnetFigure } from "@/lib/figures/types";
import { IconToggle } from "./kit/IconToggle";
import { HEAD } from "./kit/controls";
import { Choice } from "./kit/Choice";

/**
 * A magnetic field: a bar magnet, a straight current seen end-on, or a coil.
 * The teacher turns it round and picks what is left for the student: a pole,
 * the field's direction, the current's.
 */

export const MAGNET_STARTER: MagnetFigure = { v: 1, kind: "magnet", setup: "bar", compass: true };

export function MagnetEditor({ figure, onChange }: { figure: MagnetFigure; onChange: (next: MagnetFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderMagnet(figure), [figure]);
  const set = (patch: Partial<MagnetFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const unknown = figure.unknown ?? "";
  // What can be left out: a bar or a coil's pole, a field's direction, a wire's or coil's current.
  const finds = figure.setup === "bar" ? ["pole", "field"] : figure.setup === "wire" ? ["field", "current"] : ["pole", "current"];
  const flipLabel = figure.setup === "bar" ? (figure.flip ? "N ←" : "→ N") : figure.setup === "wire" ? (figure.flip ? "⊗" : "⊙") : figure.flip ? "I ↓" : "I ↑";

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={figure.setup} label={t("phys_tab_magnet")} onChange={(setup) => set({ setup, unknown: undefined })} options={(["bar", "wire", "coil"] as const).map((id) => ({ id, label: t(`mg_${id}`) }))} />
      <div data-figure-editor="magnet" className="max-w-[480px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />
      <div className="flex flex-wrap gap-2">
        <IconToggle on={!!figure.flip} onChange={(on) => set({ flip: on || undefined })} symbol={flipLabel} label={t("mg_flip")} />
        <IconToggle on={!!figure.compass} onChange={(on) => set({ compass: on || undefined })} symbol="◈" label={t("mg_compass")} />
      </div>
      <div className="space-y-1.5">
        <p className={HEAD}>{t("mach_find")}</p>
        <Choice value={finds.includes(unknown) ? unknown : ""} label={t("mach_find")} onChange={(id) => set({ unknown: id || undefined })} options={[...finds.map((id) => ({ id, label: t(`mg_${id}` as MessageKey) })), { id: "", label: t("mach_none") }]} />
      </div>
    </div>
  );
}
