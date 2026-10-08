"use client";

import { FigureView } from "@/components/figures/FigureView";
import type { Figure } from "@/lib/figures/types";
import { ChevronRight } from "lucide-react";
import { Content } from "@/components/Content";
import { useI18n } from "@/lib/i18n";
import type { MatchPair, QuestionType } from "@/lib/api";

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

/** The per-question fields both results views receive from the API. */
export type ReviewQuestion = {
  id: number;
  type: QuestionType;
  prompt: string;
  options: string[] | MatchPair[];
  option_figures?: (Figure | null)[] | null;
  answer_figure?: Figure | null;
  points: number;
  correct_index: number | null;
  correct_answer: string | null;
  student_index: number | null;
  student_text: string | null;
  left?: string[];
  student_list?: (string | null)[] | null;
  correct_list?: string[] | null;
  earned?: number | null;
  is_correct: boolean | null;
};

/**
 * Read-only review of an answered OBJECTIVE question (everything except
 * "open"): what the student chose, what was right, what it earned. Shared by
 * the teacher's submission detail and the student's own result page.
 */
export function AnswerReview({ q }: { q: ReviewQuestion }) {
  const { t } = useI18n();

  if (q.type === "mcq" || q.type === "true_false") {
    const options = q.options as string[];
    return (
      <div className="mt-2 space-y-1">
        {options.map((opt, oi) => {
          const isCorrect = oi === q.correct_index;
          const isStudent = oi === q.student_index;
          return (
            <div
              key={oi}
              className={`flex flex-wrap items-center gap-2 rounded border px-2 py-1 text-sm ${
                isCorrect
                  ? "border-emerald-300 bg-emerald-50"
                  : isStudent
                    ? "border-red-300 bg-red-50"
                    : "border-transparent"
              }`}
            >
              <span className="w-4 text-slate-400">{LETTERS[oi] ?? oi + 1}</span>
              <Content source={opt} />
              {isCorrect && (
                <span className="ml-auto text-xs font-medium text-emerald-700">
                  {t("correct")}
                  {isStudent ? ` ✓ ${t("chosen")}` : ""}
                </span>
              )}
              {isStudent && !isCorrect && (
                <span className="ml-auto text-xs font-medium text-red-700">{t("chosen")} ✗</span>
              )}
              {q.option_figures?.[oi] && <FigureView figure={q.option_figures[oi]} className="w-full max-w-[260px]" />}
            </div>
          );
        })}
        {q.student_index === null && <p className="text-xs text-slate-400">{t("no_answer_given")}</p>}
        {q.answer_figure && <FigureView figure={q.answer_figure} className="mt-2" />}
      </div>
    );
  }

  if (q.type === "fill_blank") {
    return (
      <div className="mt-2 space-y-1 text-sm">
        <div
          className={`flex items-center gap-2 rounded border px-2 py-1 ${
            q.is_correct
              ? "border-emerald-300 bg-emerald-50"
              : q.student_text
                ? "border-red-300 bg-red-50"
                : "border-slate-200"
          }`}
        >
          <span className="text-xs text-slate-500">{t("student_answer")}:</span>
          <span className="text-slate-800">{q.student_text || "–"}</span>
          {q.is_correct !== null && (
            <span className={`ml-auto text-xs font-medium ${q.is_correct ? "text-emerald-700" : "text-red-700"}`}>
              {q.is_correct ? "✓" : "✗"}
            </span>
          )}
        </div>
        {!q.is_correct && q.correct_answer && (
          <div className="flex items-center gap-2 rounded bg-emerald-50 px-2 py-1">
            <span className="text-xs text-slate-500">{t("answer_key_label")}:</span>
            <Content source={q.correct_answer} />
          </div>
        )}
      </div>
    );
  }

  if (q.type === "matching") {
    const left = q.left ?? [];
    return (
      <div className="mt-2 space-y-1 text-sm">
        {left.map((item, li) => {
          const chosen = q.student_list?.[li] ?? null;
          const correct = q.correct_list?.[li] ?? "";
          const ok = chosen !== null && chosen === correct;
          return (
            <div
              key={li}
              className={`flex flex-wrap items-center gap-2 rounded border px-2 py-1 ${
                ok ? "border-emerald-300 bg-emerald-50" : chosen ? "border-red-300 bg-red-50" : "border-slate-200"
              }`}
            >
              <span className="text-slate-700">
                {li + 1}. <Content source={item} />
              </span>
              <ChevronRight size={14} className="shrink-0 text-slate-400" />
              <span className={ok ? "text-emerald-800" : "text-slate-800"}>
                {chosen ? <Content source={chosen} /> : "–"}
              </span>
              {!ok && (
                <span className="ml-auto text-xs text-emerald-700">
                  {t("correct")}: <Content source={correct} />
                </span>
              )}
              {ok && <span className="ml-auto text-xs font-medium text-emerald-700">✓</span>}
            </div>
          );
        })}
      </div>
    );
  }

  if (q.type === "ordering") {
    const student = q.student_list ?? [];
    const correct = q.correct_list ?? [];
    return (
      <div className="mt-2 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <p className="text-xs text-slate-500">{t("student_answer")}</p>
          <ol className="mt-1 space-y-1">
            {(student.length ? student : [null]).map((item, i) => {
              const ok = item !== null && item === correct[i];
              return (
                <li
                  key={i}
                  className={`rounded border px-2 py-1 ${
                    ok ? "border-emerald-300 bg-emerald-50" : "border-red-200 bg-red-50/50"
                  }`}
                >
                  {i + 1}. {item ? <Content source={item} /> : "–"}
                </li>
              );
            })}
          </ol>
        </div>
        <div>
          <p className="text-xs text-slate-500">{t("answer_key_label")}</p>
          <ol className="mt-1 space-y-1">
            {correct.map((item, i) => (
              <li key={i} className="rounded bg-emerald-50 px-2 py-1 text-slate-800">
                {i + 1}. <Content source={item} />
              </li>
            ))}
          </ol>
        </div>
      </div>
    );
  }

  return null;
}
