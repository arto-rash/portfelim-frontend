"use client";

import { useMemo, useState } from "react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { regionAt, renderVenn, VENN_LIMITS, vennRegions } from "@/lib/figures/venn";
import type { VennFigure, VennRegion } from "@/lib/figures/types";
import { controlCompactClasses } from "@/components/ui/Field";
import { IconSegment } from "./kit/IconSegment";
import { IconToggle } from "./kit/IconToggle";
import { KindTiles } from "./kit/KindTiles";
import { Sheet } from "./kit/Sheet";
import { VennIcon } from "./kit/icons";

/**
 * A Venn diagram: name the sets, then tap a part to write in it (one point
 * per line, or a number) or shade it. Long ovals by default — room to
 * write when comparing two things; circles for sets in maths.
 */

export const VENN_STARTER: VennFigure = { v: 1, kind: "venn", sets: ["A", "B"] };
const input = `${controlCompactClasses}`;

/** "Yalnız A", "A və B", "Hamısı", "Heç biri": a part named by its sets. */
export function regionName(fig: VennFigure, r: VennRegion, t: (k: MessageKey) => string): string {
  if (r === "none") return t("venn_none");
  const names = r.split("").map((ch) => fig.sets["abc".indexOf(ch)] || ch.toUpperCase());
  if (names.length === 1) return t("venn_only").replace("{a}", names[0]);
  if (names.length === 3) return t("venn_all");
  return t("venn_both").replace("{a}", names[0]).replace("{b}", names[1]);
}

export function VennEditor({ figure, onChange }: { figure: VennFigure; onChange: (next: VennFigure) => void }) {
  const { t } = useI18n();
  const [open, setOpen] = useState<VennRegion | null>(null);
  const rendered = useMemo(() => renderVenn(figure), [figure]);
  const n = (figure.sets?.length ?? 2) >= 3 ? 3 : 2;
  const set = (patch: Partial<VennFigure>) => onChange({ ...figure, ...patch });

  const onTap = (e: React.MouseEvent<HTMLDivElement>) => {
    const svg = e.currentTarget.querySelector("svg");
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const k = rendered.width / rect.width;
    const r = regionAt(figure, (e.clientX - rect.left) * k, (e.clientY - rect.top) * k);
    if (r) setOpen(r);
  };

  const lines = open ? (figure.regions?.[open] ?? []) : [];
  const setLines = (text: string) => {
    if (!open) return;
    const items = text.split("\n").map((l) => l.slice(0, VENN_LIMITS.item)).slice(0, VENN_LIMITS.items);
    const regions = { ...figure.regions, [open]: items };
    if (!items.some((l) => l.trim())) delete regions[open];
    set({ regions: Object.keys(regions).length ? regions : undefined });
  };
  const shaded = open ? (figure.shade ?? []).includes(open) : false;

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-muted p-3">
      <div
        data-figure-editor="venn"
        onClick={onTap}
        className="max-w-[560px] cursor-pointer overflow-hidden rounded-lg border border-line bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />
      <p className="text-xs text-ink-muted">{t("venn_hint")}</p>

      {open && (
        <Sheet title={regionName(figure, open, t)} onClose={() => setOpen(null)}>
          <div className="space-y-3">
            <textarea
              autoFocus
              value={lines.join("\n")}
              onChange={(e) => setLines(e.target.value)}
              rows={4}
              placeholder={t("venn_items_ph")}
              className={`w-full ${input} min-h-24 py-2`}
            />
            <IconToggle on={shaded} onChange={(on) => set({ shade: on ? [...(figure.shade ?? []), open] : (figure.shade ?? []).filter((r) => r !== open) })} symbol="▨" label={t("venn_shade")} />
          </div>
        </Sheet>
      )}

      <div className="space-y-2">
        {Array.from({ length: n }, (_, i) => (
          <label key={i} className="flex items-center gap-2 text-sm text-ink-secondary">
            <span className="w-5 font-semibold">{"ABC"[i]}</span>
            <input
              value={figure.sets?.[i] ?? ""}
              maxLength={VENN_LIMITS.label}
              onChange={(e) => set({ sets: Array.from({ length: n }, (_, k) => (k === i ? e.target.value : (figure.sets?.[k] ?? ""))) })}
              placeholder={t("venn_set_ph")}
              className={`min-w-0 flex-1 ${input}`}
            />
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <IconSegment
          label={t("venn_sets")}
          value={String(n) as "2" | "3"}
          onChange={(v) => {
            const sets = v === "3" ? [...figure.sets.slice(0, 2), figure.sets[2] ?? "C"] : figure.sets.slice(0, 2);
            const keep = new Set(vennRegions(Number(v)));
            const regions = Object.fromEntries(Object.entries(figure.regions ?? {}).filter(([r]) => keep.has(r as VennRegion)));
            set({ sets, regions: Object.keys(regions).length ? regions : undefined, shade: (figure.shade ?? []).filter((r) => keep.has(r)) });
          }}
          options={(["2", "3"] as const).map((v) => ({ id: v, label: t(v === "2" ? "venn_two" : "venn_three"), icon: v === "2" ? VennIcon.two() : VennIcon.three() }))}
        />
        <KindTiles
          label={t("venn_shape")}
          value={figure.shape ?? "oval"}
          onChange={(shape) => set({ shape: shape === "oval" ? undefined : shape })}
          items={(["oval", "circle"] as const).map((s) => ({ id: s, label: t(`venn_${s}` as MessageKey), icon: VennIcon[s]() }))}
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <IconToggle on={figure.universe !== undefined} onChange={(on) => set({ universe: on ? "" : undefined })} symbol="▭" label={t("venn_box")} />
        {figure.universe !== undefined && (
          <input value={figure.universe} maxLength={VENN_LIMITS.label} onChange={(e) => set({ universe: e.target.value })} placeholder={t("venn_box_ph")} className={`w-40 ${input}`} />
        )}
      </div>
    </div>
  );
}
