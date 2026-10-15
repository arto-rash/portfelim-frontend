"use client";

import { useMemo, useRef } from "react";
import { useI18n } from "@/lib/i18n";
import { regionAt, renderVenn, vennRegions } from "@/lib/figures/venn";
import type { VennFigure, VennRegion } from "@/lib/figures/types";
import { regionName } from "./VennEditor";

/**
 * An answer written into a Venn diagram's parts: one box per part, named
 * by its sets ("Yalnız Qaraca qız", "Həm …, həm …"); tapping a part on the
 * drawing goes to its box, and what is typed shows in the drawing. The
 * value is {"a": "…", "ab": "…", "b": "…"} as text (one point per line).
 */

export type VennAnswer = Partial<Record<VennRegion, string>>;

export function parseVennAnswer(value: string | null | undefined): VennAnswer {
  if (!value) return {};
  try {
    const v = JSON.parse(value);
    return v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([, t]) => typeof t === "string")) : {};
  } catch {
    return {};
  }
}

/** The parts a student writes in: inside the sets, and outside them when there is a box. */
export const answerRegions = (fig: VennFigure): VennRegion[] =>
  // Two sets read left to right: only A, both, only B.
  ((fig.sets?.length ?? 2) >= 3 ? vennRegions(3) : (["a", "ab", "b", "none"] as VennRegion[])).filter((r) => r !== "none" || fig.universe !== undefined);

export const linesOf = (a: VennAnswer): Partial<Record<VennRegion, string[]>> =>
  Object.fromEntries(Object.entries(a).map(([r, t]) => [r, (t ?? "").split("\n").map((l) => l.trim()).filter(Boolean)]));

export function VennAnswerInput({ figure, value, onChange }: { figure: VennFigure; value: string; onChange: (next: string) => void }) {
  const { t } = useI18n();
  const boxes = useRef<Partial<Record<VennRegion, HTMLTextAreaElement | null>>>({});
  const answer = useMemo(() => parseVennAnswer(value), [value]);
  // The question's own words stay; what is typed is drawn in violet.
  const rendered = useMemo(() => renderVenn(figure, linesOf(answer)), [figure, answer]);
  const regions = answerRegions(figure);
  const write = (r: VennRegion, text: string) => {
    const next = { ...answer, [r]: text };
    if (!text.trim()) delete next[r];
    onChange(Object.keys(next).length ? JSON.stringify(next) : "");
  };

  return (
    <div className="mt-3 space-y-3">
      <div
        onClick={(e) => {
          const svg = e.currentTarget.querySelector("svg");
          if (!svg) return;
          const rect = svg.getBoundingClientRect();
          const k = rendered.width / rect.width;
          const r = regionAt(figure, (e.clientX - rect.left) * k, (e.clientY - rect.top) * k);
          if (r) boxes.current[r]?.focus();
        }}
        data-venn-answer
        className="max-w-[560px] cursor-pointer overflow-hidden rounded-lg border border-line bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full"
        dangerouslySetInnerHTML={{ __html: rendered.svg }}
      />
      <div className="grid gap-2 sm:grid-cols-2">
        {regions.map((r) => (
          <label key={r} className={`block ${r === "ab" || r === "abc" ? "sm:col-span-2" : ""}`}>
            <span className="text-xs font-semibold text-ink-secondary">{regionName(figure, r, t)}</span>
            <textarea
              ref={(el) => {
                boxes.current[r] = el;
              }}
              value={answer[r] ?? ""}
              onChange={(e) => write(r, e.target.value)}
              rows={3}
              placeholder={t("venn_answer_ph")}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-500"
            />
          </label>
        ))}
      </div>
    </div>
  );
}

/** A written Venn answer, read only: the question's diagram with the student's points in its parts. */
export function VennAnswerView({ figure, value }: { figure: VennFigure; value: string | null }) {
  const rendered = useMemo(() => renderVenn(figure, linesOf(parseVennAnswer(value))), [figure, value]);
  return <div className="max-w-[560px] overflow-hidden rounded-lg border border-line bg-white [&>svg]:block [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: rendered.svg }} />;
}
