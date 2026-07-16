"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, downloadExport, type Question, type QuestionSet } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { RequireRole } from "@/components/RequireRole";
import { RichField } from "@/components/RichField";
import { DownloadMenu } from "@/components/DownloadMenu";
import { RetryButton } from "@/components/RetryButton";

type EditQ = {
  type: "mcq" | "open";
  prompt: string;
  options: string[];
  correctIndex: number; // for mcq
  answer: string; // model answer for open
  explanation: string;
  points: number;
};

function toEdit(q: Question): EditQ {
  const options = q.options ?? [];
  return {
    type: q.type,
    prompt: q.prompt,
    options,
    correctIndex: Math.max(0, options.indexOf(q.answer)),
    answer: q.type === "open" ? q.answer : "",
    explanation: q.explanation ?? "",
    points: q.points ?? 1,
  };
}

function toApi(q: EditQ): Question {
  return {
    type: q.type,
    prompt: q.prompt,
    options: q.type === "mcq" ? q.options : [],
    answer: q.type === "mcq" ? q.options[q.correctIndex] ?? "" : q.answer,
    explanation: q.explanation,
    points: q.points >= 1 ? q.points : 1,
  };
}

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

function Editor() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { t } = useI18n();

  const [set, setSet] = useState<QuestionSet | null>(null);
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState("");
  const [questions, setQuestions] = useState<EditQ[]>([]);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api.getSet(id);
      setSet(data);
      setTitle(data.title);
      setLanguage(data.language);
      setQuestions((data.questions ?? []).map(toEdit));
    } catch {
      setError("Could not load this exam.");
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // While generating in the background, poll until it's ready, then hydrate the editor.
  useEffect(() => {
    if (set?.status !== "processing") return;
    const timer = setInterval(() => {
      api
        .getSet(id)
        .then((d) => {
          setSet(d);
          if (d.status !== "processing") {
            setTitle(d.title);
            setLanguage(d.language);
            setQuestions((d.questions ?? []).map(toEdit));
          }
        })
        .catch(() => {});
    }, 4000);
    return () => clearInterval(timer);
  }, [set?.status, id]);

  function patchQuestion(i: number, patch: Partial<EditQ>) {
    setQuestions((prev) => prev.map((q, idx) => (idx === i ? { ...q, ...patch } : q)));
    setDirty(true);
  }

  function patchOption(qi: number, oi: number, value: string) {
    setQuestions((prev) =>
      prev.map((q, idx) =>
        idx === qi ? { ...q, options: q.options.map((o, j) => (j === oi ? value : o)) } : q,
      ),
    );
    setDirty(true);
  }

  function addOption(qi: number) {
    setQuestions((prev) =>
      prev.map((q, idx) => (idx === qi ? { ...q, options: [...q.options, ""] } : q)),
    );
    setDirty(true);
  }

  function removeOption(qi: number, oi: number) {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qi) return q;
        const options = q.options.filter((_, j) => j !== oi);
        let correctIndex = q.correctIndex;
        if (oi === correctIndex) correctIndex = 0;
        else if (oi < correctIndex) correctIndex -= 1;
        return { ...q, options, correctIndex };
      }),
    );
    setDirty(true);
  }

  function addQuestion(type: "mcq" | "open") {
    const blank: EditQ =
      type === "mcq"
        ? { type, prompt: "", options: ["", "", "", ""], correctIndex: 0, answer: "", explanation: "", points: 1 }
        : { type, prompt: "", options: [], correctIndex: 0, answer: "", explanation: "", points: 1 };
    setQuestions((prev) => [...prev, blank]);
    setDirty(true);
  }

  function removeQuestion(i: number) {
    setQuestions((prev) => prev.filter((_, idx) => idx !== i));
    setDirty(true);
  }

  function move(i: number, dir: -1 | 1) {
    setQuestions((prev) => {
      const next = [...prev];
      const j = i + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    setDirty(true);
  }

  async function handleSave(): Promise<boolean> {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await api.updateSet(id, {
        title,
        language,
        questions: questions.map(toApi),
      });
      setSet(updated);
      setQuestions((updated.questions ?? []).map(toEdit));
      setDirty(false);
      setNotice("Saved.");
      setTimeout(() => setNotice(null), 2000);
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        setError(Object.values(err.errors).flat().join(" "));
      } else {
        setError(err instanceof ApiError ? err.message : "Could not save.");
      }
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleDownload(kind: "test" | "answers", fmt: "pdf" | "docx") {
    if (dirty) {
      const ok = await handleSave();
      if (!ok) return;
    }
    const suffix = kind === "test" ? "test" : "answer-key";
    await downloadExport(id, fmt, kind, `${title || "exam"}-${suffix}.${fmt}`);
  }

  if (loading) return <div className="grid place-items-center py-24 text-slate-400">Loading…</div>;
  if (!set) return <div className="mx-auto max-w-3xl px-4 py-10 text-red-600">{error ?? "Not found."}</div>;

  if (set.status === "processing")
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-indigo-600" />
        <p className="mt-4 font-medium text-slate-700">{t("preparing_exam")}</p>
        <p className="mt-1 text-sm text-slate-500">{t("preparing_sub")}</p>
        <Link href="/exams" className="mt-4 inline-block text-sm text-indigo-600 hover:underline">
          ← {t("back_to_exams")}
        </Link>
      </div>
    );

  if (set.status === "failed")
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center">
        <p className="font-medium text-red-600">{t("gen_failed")}</p>
        <p className="mt-1 text-sm text-slate-500">
          {set.error_message || ""} {t("credits_refunded")}
        </p>
        <div className="mt-4 flex items-center justify-center gap-4">
          <RetryButton id={id} onDone={load} />
          <Link href="/exams" className="text-sm text-indigo-600 hover:underline">
            ← {t("back_to_exams")}
          </Link>
        </div>
      </div>
    );

  let mcqNo = 0;
  let openNo = 0;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-4 flex items-center justify-between">
        <Link href="/exams" className="text-sm text-slate-500 hover:text-slate-900">
          ← {t("back_to_exams")}
        </Link>
        <div className="flex items-center gap-2">
          <DownloadMenu label={t("download_test")} onSelect={(f) => handleDownload("test", f)} />
          <DownloadMenu label={t("download_answers")} onSelect={(f) => handleDownload("answers", f)} />
          <button
            onClick={handleSave}
            disabled={saving || !dirty}
            className="rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? t("saving") : dirty ? t("save_changes") : t("saved")}
          </button>
        </div>
      </div>

      {error && <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {notice && <div className="mb-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{notice}</div>}

      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <input
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setDirty(true);
          }}
          className="w-full text-xl font-bold text-slate-900 outline-none"
          placeholder={t("exam_title_ph")}
        />
        <div className="mt-2 flex items-center text-sm text-slate-500">
          <span className="ml-auto text-xs text-slate-400">
            {questions.length} questions · {questions.reduce((s, q) => s + (q.points || 0), 0)} points
          </span>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {questions.map((q, i) => {
          const label = q.type === "mcq" ? `Q${++mcqNo}` : `Q${++openNo}`;
          return (
            <div key={i} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                    {label}
                  </span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                      q.type === "mcq" ? "bg-indigo-50 text-indigo-700" : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {q.type === "mcq" ? t("mc_badge") : t("open_badge")}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-slate-400">
                  <button onClick={() => move(i, -1)} className="px-1 hover:text-slate-700" title="Move up">
                    ↑
                  </button>
                  <button onClick={() => move(i, 1)} className="px-1 hover:text-slate-700" title="Move down">
                    ↓
                  </button>
                  <button
                    onClick={() => removeQuestion(i)}
                    className="px-1 hover:text-red-600"
                    title="Delete question"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <RichField
                value={q.prompt}
                onChange={(v) => patchQuestion(i, { prompt: v })}
                rows={2}
                placeholder="Question text"
              />

              {q.type === "mcq" && (
                <div className="mt-3 space-y-2">
                  {q.options.map((opt, oi) => (
                    <div key={oi} className="flex items-start gap-2">
                      <input
                        type="radio"
                        name={`correct-${i}`}
                        checked={q.correctIndex === oi}
                        onChange={() => patchQuestion(i, { correctIndex: oi })}
                        title="Mark as correct answer"
                        className="mt-7 h-4 w-4 accent-emerald-600"
                      />
                      <span className="mt-7 w-5 text-sm font-medium text-slate-400">{LETTERS[oi] ?? oi + 1}</span>
                      <div
                        className={`flex-1 rounded-lg ${q.correctIndex === oi ? "bg-emerald-50/60 p-1" : ""}`}
                      >
                        <RichField value={opt} onChange={(v) => patchOption(i, oi, v)} compact />
                      </div>
                      <button
                        onClick={() => removeOption(i, oi)}
                        className="mt-7 px-1 text-slate-400 hover:text-red-600"
                        title="Remove option"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => addOption(i)}
                    className="text-xs font-medium text-indigo-600 hover:underline"
                  >
                    + {t("add_option")}
                  </button>
                  <p className="text-xs text-slate-400">{t("correct_hint")}</p>
                </div>
              )}

              {q.type === "open" && (
                <div className="mt-3">
                  <label className="block text-xs font-medium text-slate-500">{t("model_answer_field")}</label>
                  <RichField
                    value={q.answer}
                    onChange={(v) => patchQuestion(i, { answer: v })}
                    rows={2}
                    placeholder="Expected answer / marking guidance"
                    className="mt-1"
                  />
                </div>
              )}

              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                <label className="flex shrink-0 items-center gap-2 text-xs text-slate-500">
                  {t("points")}
                  <input
                    type="number"
                    min={1}
                    value={q.points || ""}
                    onChange={(e) =>
                      patchQuestion(i, {
                        points: e.target.value === "" ? 0 : Math.max(0, Math.floor(Number(e.target.value))),
                      })
                    }
                    className="w-16 rounded border border-slate-200 px-2 py-1 outline-none focus:border-indigo-500"
                  />
                </label>
                <input
                  value={q.explanation}
                  onChange={(e) => patchQuestion(i, { explanation: e.target.value })}
                  placeholder={t("explanation_ph")}
                  className="flex-1 rounded border border-slate-200 px-2 py-1 text-xs text-slate-600 outline-none focus:border-indigo-500"
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex gap-2">
        <button
          onClick={() => addQuestion("mcq")}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          + {t("add_mcq")}
        </button>
        <button
          onClick={() => addQuestion("open")}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          + {t("add_open")}
        </button>
      </div>
    </div>
  );
}

export default function EditorPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <Editor />
    </RequireRole>
  );
}
