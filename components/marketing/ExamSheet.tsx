"use client";

import { Check, PenLine } from "lucide-react";
import { useI18n } from "@/lib/i18n";

const LETTERS = ["A", "B", "C", "D"];
const CORRECT = 1; // option B

const clamp01 = (x: number) => Math.min(Math.max(x, 0), 1);

/**
 * The hero's protagonist: an exam sheet that fills itself in. Purely
 * presentational — `write` (0..1) types the question and lands the options,
 * `grade` (0..1) ticks the right answer, slides in the AI margin note and
 * stamps the score. The drivers differ (scroll scrub on desktop, a timed
 * loop on touch) but the sheet is the same.
 */
export function ExamSheet({ write, grade }: { write: number; grade: number }) {
  const { t } = useI18n();

  const question = t("lp_demo_q");
  const options = [t("lp_demo_o1"), t("lp_demo_o2"), t("lp_demo_o3"), t("lp_demo_o4")];

  // The question types over the first 70% of `write`; options land after.
  const typing = clamp01(write / 0.7);
  const chars = Math.round(typing * question.length);
  const typingDone = typing >= 1;

  const ticked = grade > 0.25;
  const noteIn = clamp01((grade - 0.45) / 0.3);
  const stamped = grade > 0.8;

  return (
    <div className="relative rounded-2xl border border-line bg-white p-6 shadow-lift sm:p-7">
      {/* Grade stamp */}
      <div
        className="absolute -right-3 -top-3 z-10 rounded-lg px-3 py-1.5 font-display text-sm font-bold text-white shadow-card [background:var(--premium-gradient)]"
        style={{
          opacity: stamped ? 1 : 0,
          transform: `rotate(6deg) scale(${stamped ? 1 : 0.4})`,
          transition: "opacity 300ms, transform 380ms cubic-bezier(0.34,1.56,0.64,1)",
        }}
      >
        {t("lp_demo_grade")}
      </div>

      {/* Sheet header */}
      <div className="flex items-center justify-between border-b border-line pb-3">
        <div className="flex items-center gap-2">
          <span className="grid h-6 w-6 place-items-center rounded-md bg-brand-600 text-[11px] font-bold text-white">
            P
          </span>
          <span className="text-sm font-semibold text-ink">{t("lp_sheet_title")}</span>
        </div>
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-ink-muted">
          <PenLine size={11} className="text-brand-500" />
          {typingDone ? t("lp_demo_done") : t("lp_demo_typing")}
        </span>
      </div>
      <div className="mt-3 flex gap-6 text-[11px] text-ink-muted">
        <span>
          {t("lp_sheet_name")}: <span className="tracking-wider">………………</span>
        </span>
        <span>
          {t("lp_sheet_date")}: <span className="tracking-wider">………</span>
        </span>
      </div>

      {/* Q1 — writes itself */}
      <div className="mt-5">
        <div className="flex items-start gap-2">
          <span className="mt-0.5 rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] font-semibold text-ink-secondary">
            Q1
          </span>
          <p className="min-h-[2.6em] text-sm font-medium text-ink">
            {question.slice(0, chars)}
            {!typingDone && chars > 0 && (
              <span className="demo-caret ml-0.5 inline-block h-[1.05em] w-[2px] translate-y-[2px] bg-brand-600" />
            )}
          </p>
          {/* teacher-pen check for the whole question once graded */}
          <Check
            size={16}
            className="ml-auto mt-0.5 shrink-0 text-success"
            style={{ opacity: grade > 0.35 ? 1 : 0, transition: "opacity 250ms" }}
          />
        </div>

        {write > 0.72 && (
          <div className="mt-2.5 space-y-1.5 pl-8">
            {options.map((opt, i) => {
              const visible = write > 0.72 + i * 0.07;
              if (!visible) return null;
              const isCorrect = i === CORRECT;
              const checked = isCorrect && ticked;
              return (
                <div
                  key={i}
                  className={`sheet-item-in flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-[13px] transition-colors duration-300 ${
                    checked ? "border-brand-300 bg-brand-50" : "border-line"
                  }`}
                >
                  <span
                    className={`grid h-4 w-4 place-items-center rounded-full border text-[9px] font-bold ${
                      checked ? "border-brand-600 bg-brand-600 text-white" : "border-line-strong text-ink-muted"
                    }`}
                  >
                    {checked ? "✓" : LETTERS[i]}
                  </span>
                  <span className="text-ink">{opt}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* AI margin note */}
      {noteIn > 0 && (
        <div
          className="sheet-item-in mt-4 rounded-lg border border-premium/40 bg-premium-bg px-3 py-2 text-[12px] leading-snug text-ink"
          style={{ opacity: noteIn }}
        >
          <span className="font-semibold text-premium-strong">AI:</span> {t("lp_demo_feedback")}
        </div>
      )}

      {/* Q2 — open question with ruled lines, still to be answered */}
      {write > 0.9 && (
        <div className="sheet-item-in mt-5">
          <div className="flex items-start gap-2">
            <span className="mt-0.5 rounded bg-surface-subtle px-1.5 py-0.5 text-[10px] font-semibold text-ink-secondary">
              Q2
            </span>
            <p className="text-[13px] font-medium text-ink">{t("lp_sheet_q2")}</p>
          </div>
          <div className="mt-3 space-y-3 pl-8">
            <div className="h-px bg-line" />
            <div className="h-px bg-line" />
            <div className="h-px w-2/3 bg-line" />
          </div>
        </div>
      )}
    </div>
  );
}
