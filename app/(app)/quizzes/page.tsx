"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, type Quiz } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { RequireRole } from "@/components/RequireRole";
import { useConfirm } from "@/components/ConfirmProvider";

function Quizzes() {
  const { t } = useI18n();
  const confirm = useConfirm();
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setQuizzes(await api.listQuizzes());
    } catch {
      setError("Could not load your quizzes.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function toggle(q: Quiz) {
    const updated = await api.toggleQuiz(q.id, !q.is_open);
    setQuizzes((prev) => prev.map((x) => (x.id === q.id ? { ...x, is_open: updated.is_open } : x)));
  }

  async function remove(id: number) {
    if (!(await confirm({ message: t("confirm_delete_quiz"), confirmLabel: t("delete"), danger: true }))) return;
    await api.deleteQuiz(id);
    setQuizzes((prev) => prev.filter((q) => q.id !== id));
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-2xl font-bold text-slate-900">{t("shared_quizzes")}</h1>
      <p className="mt-1 text-sm text-slate-500">{t("shared_quizzes_sub")}</p>

      {error && <div className="mt-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

      {loading ? (
        <p className="mt-10 text-slate-400">{t("loading")}</p>
      ) : quizzes.length === 0 ? (
        <div className="mt-10 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
          {t("no_quizzes")}
        </div>
      ) : (
        <ul className="mt-6 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {quizzes.map((q) => (
            <li key={q.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <Link href={`/quizzes/${q.id}`} className="font-medium text-slate-800 hover:text-indigo-600">
                  {q.title}
                </Link>
                <p className="text-xs text-slate-400">
                  {t("code")}{" "}
                  <span className="font-mono font-semibold tracking-wider text-slate-600">{q.code}</span> ·{" "}
                  {q.submissions_count ?? 0} {t("submissions")}
                </p>
              </div>
              <button
                onClick={() => toggle(q)}
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  q.is_open ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                }`}
              >
                {q.is_open ? t("open_status") : t("closed_status")}
              </button>
              <Link href={`/quizzes/${q.id}`} className="text-sm font-medium text-indigo-600 hover:underline">
                {t("results")}
              </Link>
              <button onClick={() => remove(q.id)} className="text-sm text-slate-400 hover:text-red-600">
                {t("delete")}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function QuizzesPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <Quizzes />
    </RequireRole>
  );
}
