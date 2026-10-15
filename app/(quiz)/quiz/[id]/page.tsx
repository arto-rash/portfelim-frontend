"use client";

import { isNeutralCaption } from "@/lib/figures/types";
import { FigureView } from "@/components/figures/FigureView";
import { MusicAnswerInput } from "@/components/figures/MusicAnswerInput";
import { DiagramMatchInput } from "@/components/figures/DiagramMatchInput";
import { VennAnswerInput } from "@/components/figures/VennAnswerInput";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, Clock, SearchX } from "lucide-react";
import { api, ApiError, type Integrity, type PublicQuestion, type QuizAnswerValue } from "@/lib/api";
import { deviceId, enterFullscreen, loadAttempt, saveAttempt, useIntegrity } from "@/lib/quizIntegrity";
import { Content } from "@/components/Content";
import { EmptyState } from "@/components/ui/EmptyState";
import { CodeLanguage, useCodeLanguages } from "@/components/CodeLanguage";
import { SortableList } from "@/components/SortableList";
import { useConfirm } from "@/components/ConfirmProvider";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";
import { passageRangeText, passageRuns } from "@/lib/passages";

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
  const [missing, setMissing] = useState(false);
  const [title, setTitle] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");

  // Prefill the name for logged-in users (still editable).
  useEffect(() => {
    if (user) setName((n) => n || user.name);
  }, [user]);
  const [token, setToken] = useState("");
  const [questions, setQuestions] = useState<PublicQuestion[]>([]);
  // Inline code coloured as in the editor: the server sends each question's language (code_lang).
  const codeLangs = useCodeLanguages(questions);
  // Each shared reading text, numbered as this student sees the questions.
  const passageRunsShown = useMemo(() => passageRuns(questions), [questions]);
  const [answers, setAnswers] = useState<Record<number, QuizAnswerValue>>({});
  const [result, setResult] = useState<{ score?: number; max_score?: number; submitted?: boolean } | null>(null);
  const [alreadyDone, setAlreadyDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Timed attempts: server-provided deadline → countdown → auto-submit at 0.
  const [deadlineAt, setDeadlineAt] = useState<Date | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const autoSubmitted = useRef(false);

  // What the page notices (leaving it, pasting, leaving full screen), carried over a reload.
  const [startedAt, setStartedAt] = useState(0);
  const [carried, setCarried] = useState<Integrity | null>(null);
  const { snapshot, outOfFullscreen, version } = useIntegrity(step === "quiz", startedAt, carried, !!info?.fullscreen);

  /**
   * Start, or carry on: the server resumes the attempt this browser began
   * (same questions, same order, same clock); answers and what the page
   * noticed come back from this browser's copy.
   */
  const begin = useCallback(
    async (who: string, pass: string, quiet = false) => {
      setError(null);
      setBusy(true);
      try {
        const data = await api.quizStart(id, who, pass, deviceId());
        const saved = loadAttempt(id);
        const same = data.resumed && saved?.token === data.token ? saved : null;
        setToken(data.token);
        setQuestions(data.questions);
        // Ordering questions: the displayed arrangement IS the answer, so
        // register the initial (shuffled) order — untouched still submits.
        const restored: Record<number, QuizAnswerValue> = { ...(same?.answers ?? {}) };
        for (const q of data.questions) {
          if (q.type === "ordering" && !Array.isArray(restored[q.id])) restored[q.id] = q.options.map((_: string, i: number) => i);
        }
        setAnswers(restored);
        // Reopening the page means it was left: that counts too.
        const before = same?.integrity ?? null;
        setCarried(data.resumed && before ? { ...before, leaves: before.leaves + 1, events: [...(before.events ?? []), { t: Math.round((Date.now() - same!.started) / 1000), type: "leave" }] } : before);
        const started = same?.started ?? Date.now();
        setStartedAt(started);
        if (data.student_name) setName(data.student_name);
        saveAttempt(id, { token: data.token, name: data.student_name ?? who, answers: restored, integrity: before ?? { leaves: 0 }, started, password: pass });
        setTitle(data.title);
        setDeadlineAt(data.deadline_at ? new Date(data.deadline_at) : null);
        setStep("quiz");
      } catch (err) {
        if (err instanceof ApiError && err.status === 409 && err.data?.submitted) {
          // One attempt — show the "already submitted" state.
          saveAttempt(id, null);
          setAlreadyDone(err.message);
          setStep("done");
        } else if (!quiet) {
          setError(err instanceof ApiError ? err.message : t("quiz_start_failed"));
        } else {
          saveAttempt(id, null);
        }
      } finally {
        setBusy(false);
      }
    },
    [id],
  );

  // The quiz's state — and an attempt this browser began, carried on straight away.
  const loadInfo = useCallback(async () => {
    let data: Info;
    try {
      data = await api.quizInfo(id);
    } catch (err) {
      // No such test (a mistyped or old link): one plain card. Anything else: say so, with a way to try again.
      if (err instanceof ApiError && err.status === 404) setMissing(true);
      else setError(t("quiz_load_failed"));
      return;
    }
    setInfo(data);
    setTitle(data.title);
    const saved = loadAttempt(id);
    if (data.open && !data.requires_login && saved?.token) await begin(saved.name, saved.password ?? "", true);
  }, [id, t, begin]);

  useEffect(() => {
    loadInfo();
  }, [loadInfo]);

  function start(e: React.FormEvent) {
    e.preventDefault();
    // Asked for from the click itself: browsers allow full screen only then.
    if (info?.fullscreen) enterFullscreen();
    void begin(name.trim(), password.trim());
  }

  // Keep this browser's copy of the attempt up to date.
  useEffect(() => {
    if (step !== "quiz" || !token) return;
    const saved = loadAttempt(id);
    if (saved?.token === token) saveAttempt(id, { ...saved, answers, integrity: snapshot() });
  }, [step, token, answers, version, id, snapshot]);

  const doSubmit = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      setResult(await api.quizSubmit(id, token, answers, snapshot()));
      saveAttempt(id, null);
      setStep("done");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("quiz_submit_failed"));
    } finally {
      setBusy(false);
    }
  }, [id, token, answers, snapshot]);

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

  if (missing) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10">
        <EmptyState icon={SearchX} title={t("quiz_not_found")} description={t("quiz_not_found_hint")} action={{ label: t("quiz_enter_code"), href: "/quiz" }} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      {error && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          <span>{error}</span>
          {!info && (
            <button type="button" onClick={() => void loadInfo()} className="shrink-0 font-semibold underline">
              {t("retry")}
            </button>
          )}
        </div>
      )}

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
                className="mt-3 block w-full rounded-lg bg-brand-600 py-2.5 text-center font-semibold text-white hover:bg-brand-700"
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
              <p className="mt-2 text-xs text-slate-500">{t(info.fullscreen ? "fair_notice_fullscreen" : "fair_notice")}</p>
              {!user && <p className="mt-1 text-sm text-slate-500">{t("enter_name")}</p>}
              {!user && (
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("your_full_name")}
                  className="mt-4 w-full rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-brand-500"
                />
              )}
              {needsPassword && (
                <input
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t("password")}
                  className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono tracking-widest outline-none focus:border-brand-500"
                />
              )}
              <button
                disabled={busy || !canStart}
                className="mt-4 w-full rounded-lg bg-brand-600 py-2.5 font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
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
          {outOfFullscreen && (
            <div className="sticky top-16 z-10 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              {t("fair_back_fullscreen")}
              <button type="button" onClick={enterFullscreen} className="rounded-md bg-amber-600 px-3 py-1 text-xs font-semibold text-white">
                {t("fair_back_fullscreen_btn")}
              </button>
            </div>
          )}
          <h1 className="text-xl font-bold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{user?.name ?? name}</p>
          <p className="mt-1 text-xs text-slate-400">{t("fair_notice_short")}</p>

          {/* Question text is not for copying out (a light deterrent; answers stay editable). */}
          <div
            className="mt-5 space-y-4 select-none [&_input]:select-text [&_textarea]:select-text"
            onCopy={(e) => e.preventDefault()}
            onCut={(e) => e.preventDefault()}
            onContextMenu={(e) => e.preventDefault()}
          >
            {questions.map((q, qi) => (
              <CodeLanguage key={q.id} lang={codeLangs[qi]}>
              <div>
                {/* Shared reading passage — shown once per consecutive group */}
                {passageRunsShown.has(qi) && (
                  <div className="mb-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700">
                    <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {t("read_passage")}
                    </div>
                    <div className="mb-2 font-semibold text-slate-800">
                      {passageRangeText(t("passage_one"), t("passage_range"), qi + 1, passageRunsShown.get(qi)! + 1)}
                    </div>
                    <Content source={q.passage ?? ""} />
                  </div>
                )}

                <div className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="font-medium text-slate-800">
                    <span className="mr-2 rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                      Q{qi + 1}
                    </span>
                    <Content source={q.prompt} />
                  </div>
                  {/* Notes as the answer: the figure itself is where they are written (below). */}
                  {q.figure && !(q.type === "fill_blank" && q.music_input && q.figure.kind === "music") && !(q.type === "open" && q.venn_input && q.figure.kind === "venn") && (
                    <FigureView figure={q.figure} className="mt-3" interactive />
                  )}

                  {(q.type === "mcq" || q.type === "true_false") && (
                    // Choices that are figures sit in a grid, each picture inside its choice.
                    <div className={q.option_figures?.some(Boolean) ? "mt-3 grid gap-2 sm:grid-cols-2" : "mt-3 space-y-2"}>
                      {q.options.map((opt, oi) => (
                        <label
                          key={oi}
                          className={`flex cursor-pointer flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                            answers[q.id] === oi ? "border-brand-400 bg-brand-50" : "border-slate-200 hover:bg-slate-50"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q-${q.id}`}
                            checked={answers[q.id] === oi}
                            onChange={() => setAnswers((a) => ({ ...a, [q.id]: oi }))}
                            className="h-4 w-4 accent-brand-600"
                          />
                          <span className="font-medium text-slate-400">{LETTERS[oi] ?? oi + 1}.</span>
                          {!(q.option_figures?.[oi] && isNeutralCaption(opt)) && <Content source={opt} />}
                          {q.option_figures?.[oi] && <FigureView figure={q.option_figures[oi]} className="w-full" />}
                        </label>
                      ))}
                    </div>
                  )}

                  {q.type === "fill_blank" && q.music_input && q.figure?.kind === "music" && (
                    <MusicAnswerInput figure={q.figure} mode={q.music_input} value={(answers[q.id] as string) ?? ""} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} />
                  )}
                  {q.type === "fill_blank" && !q.music_input && q.matrix && (
                    <>
                      <textarea
                        value={(answers[q.id] as string) ?? ""}
                        onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                        placeholder={"1 2\n3 4"}
                        rows={4}
                        className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm outline-none focus:border-brand-500"
                      />
                      <p className="mt-1 text-xs text-slate-500">{t("matrix_answer_hint")}</p>
                    </>
                  )}
                  {q.type === "fill_blank" && !q.music_input && !q.matrix && (
                    <input
                      value={(answers[q.id] as string) ?? ""}
                      onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                      placeholder={t("your_answer")}
                      className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-500"
                    />
                  )}

                  {/* Names placed on the numbers of the question's diagram. */}
                  {q.type === "matching" && q.diagram_match && (
                    <DiagramMatchInput left={q.left ?? []} options={q.options} value={answers[q.id] as number[] | undefined} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} />
                  )}
                  {q.type === "matching" && !q.diagram_match && (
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
                                className={`w-20 shrink-0 rounded-lg border px-2 py-1.5 text-sm outline-none focus:border-brand-500 ${
                                  chosen >= 0 ? "border-brand-300 bg-brand-50/50" : "border-slate-200"
                                }`}
                              >
                                <option value={-1}>–</option>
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
                    <div className="mt-3">
                      <SortableList
                        keys={orderArrangement(q)}
                        onReorder={(next) =>
                          setAnswers((a) => ({ ...a, [q.id]: next as number[] }))
                        }
                        handleLabel={(pos, total) =>
                          `${t("order_move_handle")} – ${pos + 1}/${total}`
                        }
                        announce={(pos, total) => `${t("order_moved_to")} ${pos + 1}/${total}`}
                        rowClassName="px-2 py-2 text-sm"
                        renderRow={(display, pos) => (
                          <>
                            <span className="w-5 shrink-0 font-semibold text-brand-600">
                              {pos + 1}.
                            </span>
                            <span className="min-w-0 flex-1 text-slate-700">
                              <Content source={q.options[display as number] ?? ""} />
                            </span>
                          </>
                        )}
                      />
                      <p className="mt-2 text-xs text-slate-400">{t("order_pick_hint")}</p>
                    </div>
                  )}

                  {/* Written into the parts of the question's Venn diagram. */}
                  {q.type === "open" && q.venn_input && q.figure?.kind === "venn" && (
                    <VennAnswerInput figure={q.figure} value={(answers[q.id] as string) ?? ""} onChange={(v) => setAnswers((a) => ({ ...a, [q.id]: v }))} />
                  )}
                  {q.type === "open" && !(q.venn_input && q.figure?.kind === "venn") && (
                    <textarea
                      value={(answers[q.id] as string) ?? ""}
                      onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                      rows={3}
                      placeholder={t("your_answer")}
                      className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-brand-500"
                    />
                  )}
                </div>
              </div>
              </CodeLanguage>
            ))}
          </div>

          <button
            onClick={submit}
            disabled={busy}
            className="mt-5 w-full rounded-lg bg-brand-600 py-3 font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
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
              <p className="mt-3 text-4xl font-bold text-brand-600">
                {result.score} / {result.max_score}
              </p>
              <p className="mt-3 text-xs text-slate-400">{t("open_reviewed")}</p>
            </>
          ) : (
            <p className="mt-2 text-sm text-slate-500">{t("submitted_no_results")}</p>
          )}
          {user?.role === "student" && (
            <Link href="/student" className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
              {t("back_to_dashboard")} <ChevronRight size={15} />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
