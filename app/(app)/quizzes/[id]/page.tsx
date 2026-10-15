"use client";

import { FigureView } from "@/components/figures/FigureView";
import { VennAnswerView } from "@/components/figures/VennAnswerInput";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, downloadQuizExcel, type Integrity, type Quiz, type QuizAnalysis, type SubmissionDetail } from "@/lib/api";
import { QuizAnalysisView } from "@/components/results/QuizAnalysisView";
import { useConfirm } from "@/components/ConfirmProvider";
import { AnswerReview } from "@/components/AnswerReview";
import { Content } from "@/components/Content";
import { CodeLanguage } from "@/components/CodeLanguage";
import { codeLanguageAt } from "@/lib/codeLanguage";
import { useI18n } from "@/lib/i18n";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { RequireRole } from "@/components/RequireRole";

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

/** "1 dəq 40 san" — minutes and seconds, as a teacher would say it. */
function duration(seconds: number, t: (k: "minutes_short" | "seconds_short") => string): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m ? `${m} ${t("minutes_short")}${s ? ` ${s} ${t("seconds_short")}` : ""}` : `${s} ${t("seconds_short")}`;
}

/** What the page noticed, in a few words; amber when the student left or pasted. */
function IntegrityBadge({ integrity, t }: { integrity: Integrity; t: ReturnType<typeof useI18n>["t"] }) {
  const parts: string[] = [];
  if (integrity.leaves) parts.push(t("integrity_left").replace("{n}", String(integrity.leaves)));
  if (integrity.away_seconds) parts.push(t("integrity_away").replace("{time}", duration(integrity.away_seconds, t)));
  if (integrity.pastes) parts.push(t("integrity_pastes").replace("{n}", String(integrity.pastes)));
  if (integrity.fullscreen_exits) parts.push(t("integrity_fs").replace("{n}", String(integrity.fullscreen_exits)));
  const flagged = parts.length > 0;
  return (
    <span
      className={`hidden rounded-full px-2 py-0.5 text-xs font-medium sm:inline ${flagged ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-500"}`}
      title={flagged ? parts.join(" · ") : t("integrity_clean")}
    >
      {flagged ? parts[0] : "✓"}
    </span>
  );
}

function Results() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { t } = useI18n();
  const confirm = useConfirm();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  // A big class: find a student, order by score, see only the work still to grade.
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"newest" | "name" | "high" | "low">("newest");
  const [toGradeOnly, setToGradeOnly] = useState(false);
  const [details, setDetails] = useState<Record<number, SubmissionDetail | "loading">>({});
  const [tab, setTab] = useState<"students" | "analysis">("students");
  const [analysis, setAnalysis] = useState<QuizAnalysis | null>(null);
  const [exporting, setExporting] = useState(false);

  async function showAnalysis() {
    setTab("analysis");
    setAnalysis(await api.quizAnalysis(id).catch(() => null));
  }

  async function exportExcel() {
    setExporting(true);
    try {
      await downloadQuizExcel(id, `${(quiz?.title ?? "quiz").replace(/[\\/:*?"<>|]+/g, " ").trim()} — ${t("results_file")}.xlsx`);
    } finally {
      setExporting(false);
    }
  }

  const load = useCallback(async () => {
    try {
      setQuiz(await api.quizResults(id));
    } catch {
      setError(t("load_failed"));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggle(subId: number) {
    if (openId === subId) {
      setOpenId(null);
      return;
    }
    setOpenId(subId);
    if (!details[subId]) {
      setDetails((d) => ({ ...d, [subId]: "loading" }));
      try {
        const detail = await api.quizSubmission(id, subId);
        setDetails((d) => ({ ...d, [subId]: detail }));
      } catch {
        setDetails((d) => {
          const next = { ...d };
          delete next[subId];
          return next;
        });
      }
    }
  }

  async function retryAi(subId: number) {
    try {
      await api.retryAiGrading(id, subId);
      setDetails((d) => {
        const c = d[subId];
        if (!c || c === "loading") return d;
        return { ...d, [subId]: { ...c, ai_grade_status: "queued" } };
      });
    } catch {
      /* ignore */
    }
  }

  async function saveGrade(subId: number, questionId: number, points: number) {
    const cur = details[subId];
    if (!cur || cur === "loading") return;

    // Send only TEACHER grades (existing manual ones + this change) — an
    // AI-graded question without an override must stay AI-graded, not be
    // silently zeroed.
    const grades: Record<number, number> = {};
    cur.questions.forEach((q) => {
      if (q.type !== "open") return;
      if (q.id === questionId) grades[q.id] = points;
      else if (q.awarded !== null && q.awarded !== undefined) grades[q.id] = q.awarded;
    });

    setDetails((d) => {
      const c = d[subId];
      if (!c || c === "loading") return d;
      return {
        ...d,
        [subId]: { ...c, questions: c.questions.map((q) => (q.id === questionId ? { ...q, awarded: points } : q)) },
      };
    });

    try {
      const res = await api.gradeSubmission(id, subId, grades);
      setDetails((d) => {
        const c = d[subId];
        if (!c || c === "loading") return d;
        return { ...d, [subId]: { ...c, total: res.total, total_max: res.total_max, fully_graded: res.fully_graded } };
      });
      setQuiz((q) =>
        q
          ? {
              ...q,
              submissions: q.submissions?.map((s) =>
                s.id === subId
                  ? { ...s, total: res.total, total_max: res.total_max, fully_graded: res.fully_graded }
                  : s,
              ),
            }
          : q,
      );
    } catch {
      /* ignore; teacher can retry */
    }
  }

  async function removeAttempt(subId: number) {
    if (!(await confirm({ message: t("allow_retake_confirm"), confirmLabel: t("allow_retake"), danger: true }))) return;
    await api.deleteSubmission(id, subId);
    setOpenId(null);
    await load();
  }

  if (loading) return <SkeletonRows />;
  if (!quiz) return <div className="mx-auto max-w-3xl px-4 py-10 text-red-600">{error ?? "404"}</div>;

  const subs = quiz.submissions ?? [];
  const pctOf = (s: (typeof subs)[number]) => {
    const max = s.total_max ?? s.max_score;
    return max ? ((s.total ?? s.score) / max) * 100 : 0;
  };
  const average = subs.length ? Math.round(subs.reduce((a, s) => a + pctOf(s), 0) / subs.length) : null;
  const toGradeCount = subs.filter((s) => s.fully_graded === false).length;
  const big = subs.length > 10;
  const needle = query.trim().toLocaleLowerCase();
  const shown = subs
    .filter((s) => !needle || s.student_name.toLocaleLowerCase().includes(needle))
    .filter((s) => !toGradeOnly || s.fully_graded === false)
    .sort((a, b) => (sort === "name" ? a.student_name.localeCompare(b.student_name) : sort === "high" ? pctOf(b) - pctOf(a) : sort === "low" ? pctOf(a) - pctOf(b) : 0));

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link
        href={quiz.kind === "homework" ? "/homework?tab=shared" : "/exams?tab=shared"}
        className="text-sm text-slate-500 hover:text-slate-900"
      >
        ← {t("all_quizzes")}
      </Link>

      {/* On a phone the title and code come first and the buttons wrap under them;
          side by side from sm up. */}
      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-bold text-slate-900">{quiz.title}</h1>
          <p className="mt-1 text-sm text-slate-500">
            <span className="whitespace-nowrap">
              {t("password")} <span className="font-mono font-semibold tracking-wider">{quiz.code}</span>
            </span>{" "}
            · <span className="whitespace-nowrap">{subs.length} {t("submissions")}</span>
            {average !== null && subs.length > 1 && (
              <>
                {" "}
                · <span className="whitespace-nowrap">{t("results_average")} {average}%</span>
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2 sm:shrink-0 sm:justify-end">
          <Link
            href={`/check?group=${quiz.group_id}`}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {t("check_results_link")}
          </Link>
          <button
            onClick={exportExcel}
            disabled={exporting || subs.length === 0}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {exporting ? "…" : t("export_excel")}
          </button>
          <button
            onClick={() => (load(), tab === "analysis" && showAnalysis())}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            {t("refresh")}
          </button>
        </div>
      </div>

      <div className="mt-5 flex gap-1 border-b border-slate-200 text-sm" role="tablist">
        {(["students", "analysis"] as const).map((k) => (
          <button
            key={k}
            role="tab"
            aria-selected={tab === k}
            onClick={() => (k === "analysis" ? showAnalysis() : setTab("students"))}
            className={`-mb-px border-b-2 px-3 py-2 font-medium ${tab === k ? "border-brand-600 text-brand-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}
          >
            {t(k === "students" ? "tab_students" : "tab_analysis")}
          </button>
        ))}
      </div>

      {tab === "analysis" ? (
        analysis ? <QuizAnalysisView data={analysis} /> : <SkeletonRows />
      ) : (
      <>

      {(quiz.writing?.length ?? 0) > 0 && (
        <div className="mt-5 rounded-xl border border-brand-100 bg-brand-50/60 px-4 py-3 text-sm">
          <span className="font-semibold text-brand-700">
            {t("writing_now")} ({quiz.writing!.length}):
          </span>{" "}
          <span className="text-slate-700">{quiz.writing!.map((w) => w.student_name).join(", ")}</span>
        </div>
      )}

      {subs.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          {t("no_submissions")}
        </div>
      ) : (
        <>
        {big && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("results_search")}
              aria-label={t("results_search")}
              className="min-h-11 min-w-0 flex-1 basis-48 rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none focus:border-brand-500 md:min-h-9"
            />
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              aria-label={t("results_sort")}
              className="min-h-11 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-700 outline-none focus:border-brand-500 md:min-h-9"
            >
              {(["newest", "name", "high", "low"] as const).map((k) => (
                <option key={k} value={k}>
                  {t(`results_sort_${k}`)}
                </option>
              ))}
            </select>
            {toGradeCount > 0 && (
              <button
                type="button"
                aria-pressed={toGradeOnly}
                onClick={() => setToGradeOnly((v) => !v)}
                className={`min-h-11 rounded-full border px-3 text-sm font-medium md:min-h-9 ${toGradeOnly ? "border-amber-400 bg-amber-100 text-amber-800" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"}`}
              >
                {t("results_to_grade")} ({toGradeCount})
              </button>
            )}
          </div>
        )}
        {shown.length === 0 && <p className="mt-6 text-sm text-slate-500">{t("results_none_match")}</p>}
        <ul className="mt-4 space-y-2">
          {shown.map((s) => {
            const total = s.total ?? s.score;
            const totalMax = s.total_max ?? s.max_score;
            const pct = totalMax ? Math.round((total / totalMax) * 100) : 0;
            const open = openId === s.id;
            const detail = details[s.id];
            return (
              <li key={s.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <button
                  onClick={() => toggle(s.id)}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50"
                >
                  {/* The name with its marks under it: on a phone a row has no room for both side by side. */}
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-slate-800">{s.student_name}</span>
                    {(s.integrity || s.fully_graded === false) && (
                      <span className="mt-1 flex flex-wrap items-center gap-1.5">
                        {s.integrity && <IntegrityBadge integrity={s.integrity} t={t} />}
                        {s.fully_graded === false && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                            {t("to_grade")}
                          </span>
                        )}
                      </span>
                    )}
                  </span>
                  <span className="whitespace-nowrap text-sm text-slate-600">
                    {total} / {totalMax}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      pct >= 50 ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
                    }`}
                  >
                    {pct}%
                  </span>
                  <span className="text-slate-400">{open ? "▲" : "▼"}</span>
                </button>

                {open && (
                  <div className="border-t border-slate-100 bg-slate-50/50 px-4 py-3">
                    {detail === "loading" || !detail ? (
                      <p className="text-sm text-slate-400">{t("loading")}</p>
                    ) : (
                      <div className="space-y-3">
                        {detail.integrity && (
                          <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
                            <span className="font-semibold text-slate-700">{t("integrity_title")}:</span>{" "}
                            {(detail.integrity.events ?? []).length === 0
                              ? t("integrity_clean")
                              : (detail.integrity.events ?? [])
                                  .map((e) => `${Math.floor(e.t / 60)}:${String(e.t % 60).padStart(2, "0")} ${t(`integrity_ev_${e.type}`)}`)
                                  .join(" · ")}
                          </div>
                        )}
                        {detail.ai_grade_status === "queued" && (
                          <div className="rounded-lg bg-brand-50 px-3 py-2 text-xs font-medium text-brand-700">
                            {t("ai_grading_pending")}
                          </div>
                        )}
                        {detail.ai_grade_status === "failed" && (
                          <div className="flex items-center justify-between rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
                            <span>{t("ai_grading_failed")}</span>
                            <button onClick={() => retryAi(s.id)} className="font-semibold underline">
                              {t("retry")}
                            </button>
                          </div>
                        )}
                        {detail.questions.map((q, i) => (
                          <CodeLanguage key={q.id} lang={codeLanguageAt(detail.questions, i)}>
                          <div className="rounded-lg border border-slate-200 bg-white p-3">
                            <div className="text-sm font-medium text-slate-800">
                              <span className="mr-2 text-slate-400">{i + 1}.</span>
                              <Content source={q.prompt} />
                            </div>
                            {q.figure && <FigureView figure={q.figure} className="mt-2" />}

                            {q.type !== "open" ? (
                              <AnswerReview q={q} />
                            ) : (
                              <div className="mt-2 space-y-2 text-sm">
                                <div>
                                  <p className="text-xs text-slate-500">{t("student_answer")}</p>
                                  {q.meta?.venn_input && q.figure?.kind === "venn" ? (
                                    <VennAnswerView figure={q.figure} value={q.student_text} />
                                  ) : (
                                    <p className="rounded bg-white px-2 py-1 text-slate-800">{q.student_text || "–"}</p>
                                  )}
                                </div>
                                <div>
                                  <p className="text-xs text-slate-500">{t("answer_key_label")}</p>
                                  <div className="rounded bg-emerald-50 px-2 py-1 text-slate-800">
                                    <Content source={q.correct_answer} />
                                  </div>
                                </div>
                                {q.ai_score !== null && q.ai_score !== undefined && (
                                  <div className="rounded bg-brand-50 px-2 py-1.5">
                                    <p className="text-xs font-medium text-brand-700">
                                      {t("ai_suggested")}: {q.ai_score} / {q.points}
                                    </p>
                                    {q.ai_feedback && (
                                      <p className="mt-0.5 text-xs text-brand-900/80">{q.ai_feedback}</p>
                                    )}
                                  </div>
                                )}
                                <div className="flex items-center gap-2 pt-1">
                                  <span className="text-xs font-medium text-slate-600">{t("grade_label")}:</span>
                                  <input
                                    type="number"
                                    min={0}
                                    max={q.points}
                                    step={0.5}
                                    value={q.awarded ?? q.ai_score ?? ""}
                                    onChange={(e) =>
                                      saveGrade(
                                        s.id,
                                        q.id,
                                        e.target.value === "" ? 0 : Math.min(q.points, Math.max(0, Number(e.target.value))),
                                      )
                                    }
                                    className="w-16 rounded border border-slate-300 px-2 py-1 text-sm outline-none focus:border-brand-500"
                                  />
                                  <span className="text-xs text-slate-500">/ {q.points}</span>
                                  {q.awarded === null && q.ai_score !== null && q.ai_score !== undefined && (
                                    <span className="text-[11px] text-slate-400">{t("ai_grade_in_effect")}</span>
                                  )}
                                </div>
                              </div>
                            )}

                            {/* A div, not a <p>: an explanation may hold code, lists and tables. */}
                            {q.explanation && (
                              <div className="mt-2 text-xs italic text-slate-500 [&_pre]:not-italic [&_table]:not-italic">
                                <Content source={q.explanation} />
                              </div>
                            )}
                          </div>
                          </CodeLanguage>
                        ))}
                        <div className="text-right">
                          <button onClick={() => removeAttempt(s.id)} className="text-xs text-slate-400 hover:text-red-600">
                            {t("allow_retake")}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        </>
      )}

      </>
      )}

      <p className="mt-4 text-xs text-slate-400">{t("results_note")}</p>
    </div>
  );
}

export default function ResultsPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <Results />
    </RequireRole>
  );
}
