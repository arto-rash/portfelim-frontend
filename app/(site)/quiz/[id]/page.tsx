"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronRight, ChevronUp, Clock } from "lucide-react";
import { api, ApiError, type PublicQuestion, type QuizAnswerValue } from "@/lib/api";
import { Content } from "@/components/Content";
import { useConfirm } from "@/components/ConfirmProvider";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];
type Step = "form" | "quiz" | "done";
type Info = Awaited<ReturnType<typeof api.quizInfo>>;

function fmtCountdown(totalSeconds: number): string {
  const s = Math.max(0, totalSeconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${m}:${ss.padStart(2, "0")}`;
}

export default function StudentQuizPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { t } = useI18n();
  const confirm = useConfirm();
  const { user, loading: authLoading } = useAuth();

  const [step, setStep] = useState<Step>("form");
  const [info, setInfo] = useState<Info | null>(null);
  const [title, setTitle] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");

  // Prefill the name for logged-in users (still editable).
  useEffect(() => {
    if (user) setName((n) => n || user.name);
  }, [user]);
  const [token, setToken] = useState("");
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, QuizAnswerValue>>({});
  const [result, setResult] = useState<{ score?: number; max_score?: number; submitted?: boolean } | null>(null);
  const [alreadyDone, setAlreadyDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Timed attempts: server-provided deadline → countdown → auto-submit at 0.
  const [deadlineAt, setDeadlineAt] = useState<Date | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const autoSubmitted = useRef(false);

  const loadInfo = useCallback(async () => {
    try {
      const data = await api.quizInfo(id);
      setInfo(data);
      setTitle(data.title);
    } catch {
      setError(t("no_quiz_code"));
    }
  }, [id, t]);

  useEffect(() => {
    loadInfo();
  }, [loadInfo]);

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const data = await api.quizStart(id, name.trim(), password.trim());
      setToken(data.token);
      setQuestions(data.questions);
      // Ordering questions: the displayed arrangement IS the answer, so
      // register the initial (shuffled) order — untouched still submits.
      setAnswers((prev) => {
        const next = { ...prev };
        for (const q of data.questions) {
          if (q.type === "ordering" && !Array.isArray(next[q.id])) {
            next[q.id] = q.options.map((_: string, i: number) => i);
          }
        }
        return next;
      });
      setTitle(data.title);
      setDeadlineAt(data.deadline_at ? new Date(data.deadline_at) : null);
      setStep("quiz");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409 && info?.requires_login) {
        // One attempt per class member — show the "already submitted" state.
        setAlreadyDone(err.message);
        setStep("done");
      } else {
        setError(err instanceof ApiError ? err.message : "Could not start the quiz.");
      }
    } finally {
      setBusy(false);
    }
  }

  const doSubmit = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      setResult(await api.quizSubmit(id, token, answers));
      setStep("done");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not submit.");
    } finally {
      setBusy(false);
    }
  }, [id, token, answers]);

  async function submit() {
    if (!(await confirm({ message: t("confirm_submit"), confirmLabel: t("submit_answers") }))) return;
    await doSubmit();
  }

  // Tick the countdown once a second; hand in automatically when it hits 0.
  useEffect(() => {
    if (step !== "quiz" || !deadlineAt) return;
    const tick = () => setSecondsLeft(Math.ceil((deadlineAt.getTime() - Date.now()) / 1000));
    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, [step, deadlineAt]);

  useEffect(() => {
    if (step === "quiz" && secondsLeft !== null && secondsLeft <= 0 && !autoSubmitted.current) {
      autoSubmitted.current = true;
      void doSubmit();
    }
  }, [step, secondsLeft, doSubmit]);

  // Ordering: the student's current arrangement, as display indexes. Starts in
  // the served (shuffled) order and is registered as the answer immediately.
  function orderArrangement(q: PublicQuestion): number[] {
    const current = answers[q.id];
    return Array.isArray(current) ? current : q.options.map((_, i) => i);
  }

  function moveOrderItem(q: PublicQuestion, pos: number, dir: -1 | 1) {
    const arr = [...orderArrangement(q)];
    const j = pos + dir;
    if (j < 0 || j >= arr.length) return;
    [arr[pos], arr[j]] = [arr[j], arr[pos]];
    setAnswers((a) => ({ ...a, [q.id]: arr }));
  }

  function setMatch(q: PublicQuestion, leftIndex: number, display: number) {
    const current = answers[q.id];
    const arr = Array.isArray(current) ? [...current] : (q.left ?? []).map(() => -1);
    arr[leftIndex] = display;
    setAnswers((a) => ({ ...a, [q.id]: arr }));
  }

  const needsPassword = info?.password_required ?? true;
  const needsLogin = info?.requires_login ?? false;
  const canStart =
    (needsLogin || name.trim().length >= 2 || !!user) && (!needsPassword || password.trim().length >= 3);

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      {error && <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      {step === "form" && (
        <form onSubmit={start} className="rounded-xl border border-slate-200 bg-white p-6">
          <h1 className="text-xl font-bold text-slate-900">{title || t("join_quiz")}</h1>

          {!info ? null : info.expired ? (
            <p className="mt-2 text-sm text-red-600">{t("quiz_expired")}</p>
          ) : info.not_yet_open ? (
            <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2.5 text-sm text-amber-800">
              {t("quiz_opens_at")}{" "}
              <span className="font-semibold">
                {info.opens_at ? new Date(info.opens_at).toLocaleString() : ""}
              </span>
            </div>
          ) : !info.open ? (
            <p className="mt-2 text-sm text-red-600">{t("quiz_closed")}</p>
          ) : needsLogin && !authLoading && !user ? (
            <div className="mt-3">
              <p className="text-sm text-slate-600">{t("quiz_login_first")}</p>
              <Link
                href="/login"
                className="mt-3 block w-full rounded-lg bg-indigo-600 py-2.5 text-center font-semibold text-white hover:bg-indigo-700"
              >
                {t("log_in")}
              </Link>
            </div>
          ) : needsLogin && user && user.role !== "student" ? (
            <p className="mt-2 text-sm text-slate-600">{t("quiz_students_only")}</p>
          ) : (
            <>
              {info.duration_minutes != null && (
                <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-600">
                  <Clock size={14} className="text-slate-400" />
                  {t("duration_notice")} <span className="font-semibold">{info.duration_minutes} {t("duration_minutes_suffix")}</span>
                </p>
              )}
              {!user && <p className="mt-1 text-sm text-slate-500">{t("enter_name")}</p>}
              {!user && (
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("your_full_name")}
                  className="mt-4 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-indigo-500"
                />
              )}
              {needsPassword && (
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t("password")}
                  className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono tracking-widest outline-none focus:border-indigo-500"
                />
              )}
              <button
                disabled={busy || !canStart}
                className="mt-4 w-full rounded-lg bg-indigo-600 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {busy ? t("starting") : t("start_quiz")}
              </button>
            </>
          )}
        </form>
      )}

      {step === "quiz" && (
        <div>
          {secondsLeft !== null && (
            <div
              className={`sticky top-3 z-10 mb-4 flex items-center justify-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold shadow-sm backdrop-blur ${
                secondsLeft <= 60
                  ? "border-red-200 bg-red-50/95 text-red-700"
                  : secondsLeft <= 300
                    ? "border-amber-200 bg-amber-50/95 text-amber-800"
                    : "border-slate-200 bg-white/95 text-slate-700"
              }`}
              role="timer"
              aria-live="polite"
            >
              <Clock size={15} />
              {t("time_left")}: <span className="tabular-nums">{fmtCountdown(secondsLeft)}</span>
            </div>
          )}
          <h1 className="text-xl font-bold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{user?.name ?? name}</p>

          <div className="mt-5 space-y-4">
            {questions.map((q, qi) => (
              <div key={q.id}>
                {/* Shared reading passage — shown once per consecutive group */}
                {q.passage && q.passage !== questions[qi - 1]?.passage && (
                  <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                    <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {t("read_passage")}
                    </div>
                    <Content source={q.passage} />
                  </div>
                )}

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="font-medium text-slate-800">
                    <span className="mr-2 rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                      Q{qi + 1}
                    </span>
                    <Content source={q.prompt} />
                  </div>

                  {(q.type === "mcq" || q.type === "true_false") && (
                    <div className="mt-3 space-y-2">
                      {q.options.map((opt, oi) => (
                        <label
                          key={oi}
                          className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                            answers[q.id] === oi ? "border-indigo-400 bg-indigo-50" : "border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${q.id}`}
                            checked={answers[q.id] === oi}
                            onChange={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                            className="h-4 w-4 accent-indigo-600"
                          />
                          <span className="font-medium text-slate-400">{LETTERS[oi] ?? oi + 1}.</span>
                          <Content source={opt} />
                        </label>
                      ))}
                    </div>
                  )}

                  {q.type === "fill_blank" && (
                    <input
                      value={(answers[q.id] as string) ?? ""}
                      onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                      placeholder={t("your_answer")}
                      className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    />
                  )}

                  {q.type === "matching" && (
                    <div className="mt-3 space-y-3">
                      {/* Right column rendered once as a lettered legend, so math
                          shows properly (a <select> can only display plain text). */}
                      <div className="grid gap-1 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-2">
                        {q.options.map((opt, oi) => (
                          <div key={oi} className="flex gap-1.5">
                            <span className="font-semibold text-slate-500">{LETTERS[oi] ?? oi + 1}.</span>
                            <Content source={opt} />
                          </div>
                        ))}
                      </div>
                      <div className="space-y-2">
                        {(q.left ?? []).map((leftItem, li) => {
                          const chosen = Array.isArray(answers[q.id]) ? (answers[q.id] as number[])[li] ?? -1 : -1;
                          return (
                            <div key={li} className="flex items-center gap-2 text-sm">
                              <span className="min-w-0 flex-1 text-slate-700">
                                {li + 1}. <Content source={leftItem} />
                              </span>
                              <select
                                value={chosen}
                                onChange={(e) => setMatch(q, li, Number(e.target.value))}
                                className={`w-20 shrink-0 rounded-lg border px-2 py-1.5 text-sm outline-none focus:border-indigo-500 ${
                                  chosen >= 0 ? "border-indigo-300 bg-indigo-50/50" : "border-slate-200"
                                }`}
                              >
                                <option value={-1}>—</option>
                                {q.options.map((_, oi) => (
                                  <option key={oi} value={oi}>
                                    {LETTERS[oi] ?? oi + 1}
                                  </option>
                                ))}
                              </select>
                            </div>
                          );
                        })}
                      </div>
                      <p className="text-xs text-slate-400">{t("match_pick_hint")}</p>
                    </div>
                  )}

                  {q.type === "ordering" && (
                    <div className="mt-3 space-y-2">
                      {orderArrangement(q).map((display, pos) => (
                        <div
                          key={display}
                          className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm"
                        >
                          <span className="w-5 shrink-0 font-semibold text-indigo-600">{pos + 1}.</span>
                          <span className="min-w-0 flex-1 text-slate-700">
                            <Content source={q.options[display] ?? ""} />
                          </span>
                          <button
                            type="button"
                            onClick={() => moveOrderItem(q, pos, -1)}
                            disabled={pos === 0}
                            className="px-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                            aria-label="Up"
                          >
                            <ChevronUp size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => moveOrderItem(q, pos, 1)}
                            disabled={pos === orderArrangement(q).length - 1}
                            className="px-1.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                            aria-label="Down"
                          >
                            <ChevronDown size={16} />
                          </button>
                        </div>
                      ))}
                      <p className="text-xs text-slate-400">{t("order_pick_hint")}</p>
                    </div>
                  )}

                  {q.type === "open" && (
                    <textarea
                      value={(answers[q.id] as string) ?? ""}
                      onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                      rows={3}
                      placeholder={t("your_answer")}
                      className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    />
                  )}
                </div>
              </div>
            ))}
          </div>

          <button
            onClick={submit}
            disabled={busy}
            className="mt-5 w-full rounded-lg bg-indigo-600 py-3 font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {busy ? t("submitting") : t("submit_answers")}
          </button>
        </div>
      )}

      {step === "done" && (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <h1 className="text-xl font-bold text-slate-900">{t("submitted")}</h1>
          {alreadyDone ? (
            <p className="mt-2 text-sm text-slate-500">{alreadyDone}</p>
          ) : result?.score !== undefined ? (
            <>
              <p className="mt-2 text-sm text-slate-500">
                {user?.name ?? name} — {t("thanks_score")}
              </p>
              <p className="mt-3 text-4xl font-bold text-indigo-600">
                {result.score} / {result.max_score}
              </p>
              <p className="mt-3 text-xs text-slate-400">{t("open_reviewed")}</p>
            </>
          ) : (
            <p className="mt-2 text-sm text-slate-500">{t("submitted_no_results")}</p>
          )}
          {user?.role === "student" && (
            <Link href="/student" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-indigo-600 hover:underline">
              {t("back_to_dashboard")} <ChevronRight size={15} />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
