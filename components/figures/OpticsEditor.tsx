"use client";

import { useMemo } from "react";
import { useI18n } from "@/lib/i18n";
import { OPTICS_LIMITS, opticsFacts, renderOptics } from "@/lib/figures/optics";
import type { OpticsFigure } from "@/lib/figures/types";
import { formatNumber } from "@/lib/figures/svg";
import { unitsFor } from "@/lib/figures/units";
import { IconToggle } from "./kit/IconToggle";
import { HEAD } from "./kit/controls";
import { Choice } from "./kit/Choice";
import { MoreSection } from "./kit/MoreSection";
import { NumberField } from "./NumberField";
import { controlCompactClasses } from "@/components/ui/Field";

/**
 * Light bending, set up as the problem gives it: a ray between two media,
 * a ray through a prism, or an object before one or two lenses. The teacher
 * picks what the student finds; the drawing writes "?" for it and the
 * editor shows the answer, traced by Snell's law and the lens formula.
 */

const STARTS: Record<OpticsFigure["setup"], OpticsFigure> = {
  refraction: { v: 1, kind: "optics", setup: "refraction", n1: 1, n2: 1.5, angle: 40, unknown: "beta", show: { values: true } },
  prism: { v: 1, kind: "optics", setup: "prism", apex: 60, n: 1.5, angle: 40, unknown: "deviation", show: { values: true } },
  lenses: { v: 1, kind: "optics", setup: "lenses", lenses: [{ x: 0, f: 10 }], object: { x: -30, h: 4 }, unknown: "image", show: { values: true } },
};
export const OPTICS_STARTER = STARTS.refraction;

const input = `w-20 ${controlCompactClasses}`;
const nameInput = `w-16 ${controlCompactClasses}`;
const num = (n: number) => formatNumber(Math.round(n * 100) / 100);

export function OpticsEditor({ figure, onChange }: { figure: OpticsFigure; onChange: (next: OpticsFigure) => void }) {
  const { t, lang } = useI18n();
  const rendered = useMemo(() => renderOptics(figure), [figure]);
  const f = useMemo(() => opticsFacts(figure), [figure]);
  const set = (patch: Partial<OpticsFigure>) => onChange({ ...figure, lang: figure.lang ?? lang, ...patch });
  const U = unitsFor(figure.lang ?? lang);
  const unknown = figure.unknown ?? "";
  const field = (value: number, onSet: (n: number) => void, aria: string, [lo, hi]: readonly [number, number], unit = "") => (
    <label className="flex items-center gap-1.5">
      <i>{aria}</i>
      <NumberField value={Math.round(value * 1000) / 1000} min={lo} max={hi} onChange={onSet} className={input} ariaLabel={aria} />
      {unit}
    </label>
  );

  const finds: { key: string; book: string }[] =
    f.setup === "refraction" ? [{ key: "beta", book: "β" }, ...(f.n1 > f.n2 ? [{ key: "critical", book: "α₀" }] : [])]
      : f.setup === "prism" ? [{ key: "deviation", book: "δ" }]
        : [{ key: "image", book: "f" }];
  const asked = finds.find((q) => q.key === unknown);
  const answer = f.value === null ? null : f.setup === "lenses" ? `${num(f.value)} ${U.cm}` : `${num(f.value)}°`;
  const setName = (key: string, text: string) => {
    const labels = { ...figure.labels, [key]: text.slice(0, 12) };
    if (!text.trim()) delete labels[key];
    set({ labels: Object.keys(labels).length ? labels : undefined });
  };
  const lenses = f.setup === "lenses" ? f.lenses : [];
  const setLens = (i: number, patch: Partial<{ x: number; f: number }>) => set({ lenses: lenses.map((l, j) => (j === i ? { ...l, ...patch } : l)) });

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <Choice value={f.setup} label={t("phys_tab_optics")} onChange={(s) => s !== f.setup && onChange(structuredClone({ ...STARTS[s], lang: figure.lang ?? lang }))} options={(["refraction", "prism", "lenses"] as const).map((id) => ({ id, label: t(`opt_${id}`) }))} />

      <div
        data-figure-editor="optics"
        className="max-w-[520px] overflow-hidden rounded border border-slate-200 bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />

      {f.setup === "refraction" && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
          {field(f.n1, (n1) => set({ n1 }), "n₁", OPTICS_LIMITS.n)}
          {field(f.n2, (n2) => set({ n2 }), "n₂", OPTICS_LIMITS.n)}
          {field(f.alpha, (angle) => set({ angle }), "α", OPTICS_LIMITS.angle, "°")}
          {f.beta === null && <span className="font-medium text-ink">{t("opt_tir")}</span>}
        </div>
      )}
      {f.setup === "prism" && (
        <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
          {field(f.apex, (apex) => set({ apex }), "φ", OPTICS_LIMITS.apex, "°")}
          {field(f.n, (n) => set({ n }), "n", OPTICS_LIMITS.n)}
          {field(f.i, (angle) => set({ angle }), "i", OPTICS_LIMITS.angle, "°")}
          {f.exit === null && <span className="font-medium text-ink">{t("opt_tir")}</span>}
        </div>
      )}
      {f.setup === "lenses" && (
        <div className="space-y-2 text-sm text-ink-secondary">
          <Choice value={String(lenses.length)} label={t("opt_lens_count")} onChange={(v) => set({ lenses: v === "2" ? [lenses[0], { x: lenses[0].x + 25, f: 10 }] : [lenses[0]] })} options={[{ id: "1", label: t("opt_one") }, { id: "2", label: t("opt_two") }]} />
          {lenses.map((l, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <span className="w-6 font-medium text-ink">L{lenses.length > 1 ? "₁₂"[i] : ""}</span>
              <Choice value={l.f > 0 ? "c" : "d"} label={t("opt_lenses")} onChange={(v) => setLens(i, { f: Math.abs(l.f) * (v === "c" ? 1 : -1) })} options={[{ id: "c", label: t("opt_converging") }, { id: "d", label: t("opt_diverging") }]} />
              {field(Math.abs(l.f), (n) => n > 0 && setLens(i, { f: n * Math.sign(l.f) }), "F", OPTICS_LIMITS.f, U.cm)}
              {i > 0 && field(l.x - lenses[0].x, (n) => n > 0 && setLens(i, { x: lenses[0].x + n }), "l", [0, OPTICS_LIMITS.x[1]], U.cm)}
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <span className="font-medium text-ink">{t("opt_object")}</span>
            {field(lenses[0].x - f.object.x, (n) => n > 0 && set({ object: { ...f.object, x: lenses[0].x - n } }), "d", [0, OPTICS_LIMITS.x[1]], U.cm)}
            {field(f.object.h, (h) => h > 0 && set({ object: { ...f.object, h } }), "h", OPTICS_LIMITS.h, U.cm)}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <p className={HEAD}>{t("mach_find")}</p>
        <Choice value={asked ? unknown : ""} label={t("mach_find")} onChange={(id) => set({ unknown: id || undefined })} options={[...finds.map((q) => ({ id: q.key, label: <i>{figure.labels?.[q.key]?.trim() || q.book}</i> })), { id: "", label: t("mach_none") }]} />
        {asked && answer !== null && <p className="text-sm text-ink-secondary">{t("mach_answer")}: <span className="font-medium text-ink">{answer}</span></p>}
      </div>

      <div className="flex flex-wrap gap-2">
        <IconToggle on={!!figure.show?.values} onChange={(on) => set({ show: { ...figure.show, values: on } })} symbol="12" label={t("proj_values")} />
        {f.setup === "refraction" && f.beta !== null && <IconToggle on={!!figure.show?.reflected} onChange={(on) => set({ show: { ...figure.show, reflected: on || undefined } })} symbol="↖" label={t("opt_reflected")} />}
      </div>

      {f.setup !== "lenses" && (
        <MoreSection>
          <div className="space-y-1.5">
            <p className={HEAD}>{t("mach_names")}</p>
            <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm text-ink-secondary">
              {(f.setup === "refraction" ? [["alpha", "α"], ["beta", "β"], ["n1", "n₁"], ["n2", "n₂"]] : [["i", "i"], ["deviation", "δ"], ["apex", "φ"]]).map(([key, book]) => (
                <label key={key} className="flex items-center gap-1.5">
                  <i className="min-w-6">{book}</i>→
                  <input type="text" value={figure.labels?.[key] ?? ""} placeholder={book} maxLength={12} onChange={(e) => setName(key, e.target.value)} className={nameInput} aria-label={`${t("mach_names")}: ${book}`} />
                </label>
              ))}
            </div>
          </div>
        </MoreSection>
      )}
    </div>
  );
}
