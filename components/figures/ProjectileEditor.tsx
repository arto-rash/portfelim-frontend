"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { PROJECTILE_LIMITS, projectileMotion, renderProjectile } from "@/lib/figures/projectile";
import type { ProjectileFigure } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { HEAD, tile } from "./kit/controls";
import { NumberField } from "./NumberField";
import { controlCompactClasses } from "@/components/ui/Field";

/**
 * A throw set up the way the problem states it: speed, angle, height, g.
 * The drawing and the numbers under it (H, L, t) follow at once; the
 * toggles choose what the student sees: values written, or only named.
 */

export const PROJECTILE_STARTER: ProjectileFigure = { v: 1, kind: "projectile", v0: 20, angle: 30 };

const input = `w-20 ${controlCompactClasses}`;
const num = (n: number) => formatNumber(Math.round(n * 100) / 100);

export function ProjectileEditor({ figure, onChange }: { figure: ProjectileFigure; onChange: (next: ProjectileFigure) => void }) {
  const { t, lang } = useI18n();
  const U = unitsFor(figure.lang ?? lang);
  const rendered = useMemo(() => renderProjectile(figure), [figure]);
  const m = useMemo(() => projectileMotion(figure), [figure]);
  const show = figure.show ?? {};
  // The units are spelt in the teacher's language from the first change on.
  const set = (patch: Partial<ProjectileFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const toggle = (key: keyof NonNullable<ProjectileFigure["show"]>, on: boolean) => set({ show: { ...show, [key]: on } });

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <div
        data-figure-editor="projectile"
        className="max-w-[520px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />

      <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
        <label className="flex items-center gap-1.5">
          <i>v₀</i>
          <NumberField value={figure.v0} min={PROJECTILE_LIMITS.v0[0]} max={PROJECTILE_LIMITS.v0[1]} onChange={(v0) => set({ v0 })} className={input} ariaLabel={t("proj_speed")} />
          {U.ms}
        </label>
        <label className="flex items-center gap-1.5">
          <i>α</i>
          <NumberField value={figure.angle} min={PROJECTILE_LIMITS.angle[0]} max={PROJECTILE_LIMITS.angle[1]} onChange={(angle) => set({ angle })} className={input} ariaLabel={t("proj_angle")} />
          °
        </label>
        <label className="flex items-center gap-1.5">
          <i>h₀</i>
          <NumberField value={figure.h0 ?? 0} min={PROJECTILE_LIMITS.h0[0]} max={PROJECTILE_LIMITS.h0[1]} onChange={(h0) => set({ h0: h0 || undefined })} className={input} ariaLabel={t("proj_height")} />
          {U.m}
        </label>
        <span className="flex items-center gap-1.5">
          <i>g</i>
          {([10, 9.8] as const).map((g) => (
            <button key={g} type="button" aria-pressed={(figure.g ?? 10) === g} onClick={() => set({ g: g === 10 ? undefined : g })} className={`${tile((figure.g ?? 10) === g)} min-h-11 px-3 md:min-h-9`}>
              {formatNumber(g)}
            </button>
          ))}
          {U.ms2}
        </span>
      </div>

      {/* What the numbers come to, for the teacher writing the question and its answer. */}
      <p className="text-sm text-ink-secondary">
        <span className="font-medium text-ink">H</span> = {num(m.height)} {U.m} · <span className="font-medium text-ink">L</span> = {num(m.range)} {U.m} · <span className="font-medium text-ink">t</span> = {num(m.time)} {U.s}
      </p>

      <div className="space-y-1.5">
        <p className={HEAD}>{t("proj_show")}</p>
        <div className="flex flex-wrap gap-2">
          <IconToggle on={!!show.values} onChange={(on) => toggle("values", on)} symbol="12" label={t("proj_values")} />
          <IconToggle on={show.apex !== false} onChange={(on) => toggle("apex", on)} symbol="H" label={t("proj_apex")} />
          <IconToggle on={show.range !== false} onChange={(on) => toggle("range", on)} symbol="L" label={t("proj_range")} />
          <IconToggle on={show.grid !== false} onChange={(on) => toggle("grid", on)} symbol="#" label={t("proj_grid")} />
          <IconToggle on={typeof figure.at === "number"} onChange={(on) => set({ at: on ? Math.round(m.time * 40) / 100 || 0.5 : undefined })} symbol="v(t)" label={t("proj_moment")} />
        </div>
      </div>

      {typeof figure.at === "number" && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
          <label className="flex items-center gap-1.5">
            <i>t</i>
            <NumberField value={figure.at} min={0} max={Math.round(m.time * 100) / 100} onChange={(at) => set({ at })} className={input} ariaLabel={t("proj_moment")} />
            {U.s}
          </label>
          <button type="button" aria-pressed={!!show.components} onClick={() => toggle("components", !show.components)} className={`${tile(!!show.components)} min-h-11 px-3 text-sm md:min-h-9`}>
            <span className="whitespace-nowrap"><i>vₓ</i>, <i>v</i><sub>y</sub></span>
          </button>
        </div>
      )}
    </div>
  );
}
