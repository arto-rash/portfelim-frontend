"use client";

import {
  BookOpen,
  Check,
  ChartSpline,
  Gauge,
  Globe,
  GraduationCap,
  Image as ImageIcon,
  Layers,
  ListChecks,
  Map as MapIcon,
  Shapes,
  type LucideIcon,
} from "lucide-react";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { HINT_ITEMS, type FigureHint, type HintItem } from "@/lib/oneBox";

const ICONS: Record<HintItem, LucideIcon> = {
  subject: GraduationCap,
  topic: BookOpen,
  count: ListChecks,
  variants: Layers,
  difficulty: Gauge,
  lang: Globe,
};

const FIGURE_ICONS: Record<FigureHint, LucideIcon> = {
  picture: ImageIcon,
  map: MapIcon,
  figures: Shapes,
  graphs: ChartSpline,
};

/**
 * What to tell the AI, above the one box: a small checklist that ticks
 * (green ✓) as the sentence is read. Tapping an item adds a starter phrase to
 * the box. Unticked is neutral, never an error. On a phone, once the box has
 * text, only the ticked items stay, so the card never pushes the button down.
 *
 * One more item depends on what the test is about: "Şəkillər olsun" for
 * biology, "Xəritə olsun" for geography, "Fiqurlar olsun" for geometry,
 * "Qrafiklər olsun" for functions and statistics; none where drawings don't
 * help.
 */
export function BoxHint({
  ticks,
  figure = null,
  hasText,
  onAdd,
}: {
  ticks: Record<HintItem, boolean>;
  figure?: { kind: FigureHint; asked: boolean } | null;
  hasText: boolean;
  onAdd: (starter: string) => void;
}) {
  const { t } = useI18n();
  // The figure item stays on a phone too: it only appears once the sentence is read.
  const anyShown = HINT_ITEMS.some((item) => ticks[item]) || !!figure;
  const items: { key: string; done: boolean; Icon: LucideIcon; label: MessageKey; starter: MessageKey }[] = [
    ...HINT_ITEMS.map((item) => ({
      key: item,
      done: ticks[item],
      Icon: ICONS[item],
      label: `nb_hint_${item}` as MessageKey,
      starter: `nb_hint_add_${item}` as MessageKey,
    })),
    ...(figure
      ? [{
          key: "figure",
          done: figure.asked,
          Icon: FIGURE_ICONS[figure.kind],
          label: `nb_hint_fig_${figure.kind}` as MessageKey,
          starter: `nb_hint_add_fig_${figure.kind}` as MessageKey,
        }]
      : []),
  ];

  return (
    <div
      className={`mt-3 rounded-[var(--radius-card)] border border-line bg-surface-subtle px-3 py-2.5 ${hasText && !anyShown ? "hidden sm:block" : ""}`}
      aria-live="polite"
    >
      <p className="text-xs font-medium text-ink-secondary">{t("nb_hint_title")}</p>
      <ul className="mt-1.5 flex flex-wrap gap-1.5">
        {items.map((item) => {
          const done = item.done;
          const Icon = done ? Check : item.Icon;
          const label = (
            <>
              <Icon size={13} strokeWidth={done ? 2.75 : 2} className={done ? "" : "text-ink-muted"} aria-hidden />
              {t(item.label)}
            </>
          );
          return (
            <li key={item.key} className={hasText && !done && item.key !== "figure" ? "hidden sm:block" : undefined}>
              {done ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-success/30 bg-success-bg px-2.5 py-1 text-xs font-medium text-success">
                  {label}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => onAdd(t(item.starter))}
                  title={t("nb_hint_tap")}
                  className="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2.5 py-1 text-xs font-medium text-ink-secondary transition-colors hover:border-brand-300 hover:text-ink"
                >
                  {label}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
