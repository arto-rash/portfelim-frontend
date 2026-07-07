"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, type Quiz, type SubmissionDetail } from "@/lib/api";
import { Content } from "@/components/Content";
import { useI18n } from "@/lib/i18n";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { RequireRole } from "@/components/RequireRole";

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

function Results() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { t } = useI18n();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<number | null>(null);
  const [details, setDetails] = useState<Record<number, SubmissionDetail | "loading">>({});

  const load = useCallback(async () => {
    try {
      setQuiz(await api.quizResults(id));
    } catch {
      setError("Could not load results.");
    } finally {
      setLoading(false);
    }
  }, [id]);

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

  if (loading) return <SkeletonRows />;
  if (!quiz) return <div className="mx-auto max-w-3xl px-4 py-10 text-red-600">{error ?? "404"}</div>;

  const subs = quiz.submissions ?? [];

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link
        href={quiz.kind === "homework" ? "/homework?tab=shared" : "/exams?tab=shared"}
        className="text-sm text-slate-500 hover:text-slate-900"
      >
        ← {t("all_quizzes")}
      </Link>

      <div className="mt-3 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{quiz.title}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {t("password")} <span className="font-mono font-semibold tracking-wider">{quiz.code}</span> ·{" "}
            {subs.length} {t("submissions")}
          </p>
        </div>
        <button
          onClick={load}
          className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          {t("refresh")}
        </button>
      </div>

      {subs.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          {t("no_submissions")}
        </div>
      ) : (
        <ul className="mt-6 space-y-2">
          {subs.map((s) => {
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
                  <span className="flex-1 font-medium text-slate-800">{s.student_name}</span>
                  {s.fully_graded === false && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                      {t("to_grade")}
                    </span>
                  )}
                  <span className="text-sm text-slate-600">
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
                        {detail.ai_grade_status === "queued" && (
                          <div className="rounded-lg bg-indigo-50 px-3 py-2 text-xs font-medium text-indigo-700">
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
                          <div key={q.id} className="rounded-lg border border-slate-200 bg-white p-3">
                            <div className="text-sm font-medium text-slate-800">
                              <span className="mr-2 text-slate-400">{i + 1}.</span>
                              <Content source={q.prompt} />
                            </div>

                            {q.type === "mcq" ? (
                              <div className="mt-2 space-y-1">
                                {q.options.map((opt, oi) => {
                                  const isCorrect = oi === q.correct_index;
                                  const isStudent = oi === q.student_index;
                                  return (
                                    <div
                                      key={oi}
                                      className={`flex items-center gap-2 rounded border px-2 py-1 text-sm ${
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
                                        <span className="ml-auto text-xs font-medium text-red-700">
                                          {t("chosen")} ✗
                                        </span>
                                      )}
                                    </div>
                                  );
                                })}
                                {q.student_index === null && (
                                  <p className="text-xs text-slate-400">{t("no_answer_given")}</p>
                                )}
                              </div>
                            ) : (
                              <div className="mt-2 space-y-2 text-sm">
                                <div>
                                  <p className="text-xs text-slate-500">{t("student_answer")}</p>
                                  <p className="rounded bg-white px-2 py-1 text-slate-800">
                                    {q.student_text || "–"}
                                  </p>
                                </div>
                                <div>
                                  <p className="text-xs text-slate-500">{t("answer_key_label")}</p>
                                  <div className="rounded bg-emerald-50 px-2 py-1 text-slate-800">
                                    <Content source={q.correct_answer} />
                                  </div>
                                </div>
                                {q.ai_score !== null && q.ai_score !== undefined && (
                                  <div className="rounded bg-indigo-50 px-2 py-1.5">
                                    <p className="text-xs font-medium text-indigo-700">
                                      {t("ai_suggested")}: {q.ai_score} / {q.points}
                                    </p>
                                    {q.ai_feedback && (
                                      <p className="mt-0.5 text-xs text-indigo-900/80">{q.ai_feedback}</p>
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
                                    className="w-16 rounded border border-slate-300 px-2 py-1 text-sm outline-none focus:border-indigo-500"
                                  />
                                  <span className="text-xs text-slate-500">/ {q.points}</span>
                                  {q.awarded === null && q.ai_score !== null && q.ai_score !== undefined && (
                                    <span className="text-[11px] text-slate-400">{t("ai_grade_in_effect")}</span>
                                  )}
                                </div>
                              </div>
                            )}

                            {q.explanation && (
                              <p className="mt-2 text-xs italic text-slate-500">
                                <Content source={q.explanation} />
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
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
