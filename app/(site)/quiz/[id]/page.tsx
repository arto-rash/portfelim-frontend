"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, type PublicQuestion } from "@/lib/api";
import { Content } from "@/components/Content";
import { useConfirm } from "@/components/ConfirmProvider";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];
type Step = "form" | "quiz" | "done";
type Info = Awaited<ReturnType<typeof api.quizInfo>>;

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
  const [answers, setAnswers] = useState<Record<number, number | string>>({});
  const [result, setResult] = useState<{ score?: number; max_score?: number; submitted?: boolean } | null>(null);
  const [alreadyDone, setAlreadyDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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
      setTitle(data.title);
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

  async function submit() {
    if (!(await confirm({ message: t("confirm_submit"), confirmLabel: t("submit_answers") }))) return;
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
  }

  let mcqNo = 0;
  let openNo = 0;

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
          <h1 className="text-xl font-bold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{user?.name ?? name}</p>

          <div className="mt-5 space-y-4">
            {questions.map((q) => {
              const label = q.type === "mcq" ? `Q${++mcqNo}` : `Q${++openNo}`;
              return (
                <div key={q.id} className="rounded-xl border border-slate-200 bg-white p-5">
                  <div className="font-medium text-slate-800">
                    <span className="mr-2 rounded bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                      {label}
                    </span>
                    <Content source={q.prompt} />
                  </div>

                  {q.type === "mcq" ? (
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
                  ) : (
                    <textarea
                      value={(answers[q.id] as string) ?? ""}
                      onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                      rows={3}
                      placeholder={t("your_answer")}
                      className="mt-3 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                    />
                  )}
                </div>
              );
            })}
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
            <Link href="/student" className="mt-4 inline-block text-sm font-medium text-indigo-600 hover:underline">
              {t("back_to_dashboard")} →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
