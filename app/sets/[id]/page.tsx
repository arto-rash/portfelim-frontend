"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, ApiError, downloadPdf, type Question, type QuestionSet } from "@/lib/api";
import { RequireAuth } from "@/components/RequireAuth";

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
    points: q.points,
  };
}

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

function Editor() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);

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

  async function handleDownload(kind: "test" | "answers") {
    if (dirty) {
      const ok = await handleSave();
      if (!ok) return;
    }
    const suffix = kind === "test" ? "test" : "answer-key";
    await downloadPdf(id, kind, `${title || "exam"}-${suffix}.pdf`);
  }

  if (loading) return <div className="grid place-items-center py-24 text-slate-400">Loading…</div>;
  if (!set) return <div className="mx-auto max-w-3xl px-4 py-10 text-red-600">{error ?? "Not found."}</div>;

  let mcqNo = 0;
  let openNo = 0;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <div className="mb-4 flex items-center justify-between">
        <Link href="/dashboard" className="text-sm text-slate-500 hover:text-slate-900">
          ← Back to exams
        </Link>
        <div className="flex items-center gap-2">
          <button
            onClick={() => handleDownload("test")}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Download test PDF
          </button>
          <button
            onClick={() => handleDownload("answers")}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Download answer key
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !dirty}
            className="rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {saving ? "Saving…" : dirty ? "Save changes" : "Saved"}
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
          placeholder="Exam title"
        />
        <div className="mt-2 flex items-center gap-2 text-sm text-slate-500">
          <span>Language:</span>
          <input
            value={language}
            onChange={(e) => {
              setLanguage(e.target.value);
              setDirty(true);
            }}
            className="rounded border border-slate-200 px-2 py-0.5 outline-none focus:border-indigo-500"
          />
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
                    {q.type === "mcq" ? "Multiple choice" : "Open question"}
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

              <textarea
                value={q.prompt}
                onChange={(e) => patchQuestion(i, { prompt: e.target.value })}
                rows={2}
                placeholder="Question text"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-slate-800 outline-none focus:border-indigo-500"
              />

              {q.type === "mcq" && (
                <div className="mt-3 space-y-2">
                  {q.options.map((opt, oi) => (
                    <div key={oi} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`correct-${i}`}
                        checked={q.correctIndex === oi}
                        onChange={() => patchQuestion(i, { correctIndex: oi })}
                        title="Mark as correct answer"
                        className="h-4 w-4 accent-emerald-600"
                      />
                      <span className="w-5 text-sm font-medium text-slate-400">{LETTERS[oi] ?? oi + 1}</span>
                      <input
                        value={opt}
                        onChange={(e) => patchOption(i, oi, e.target.value)}
                        placeholder={`Option ${LETTERS[oi] ?? oi + 1}`}
                        className={`flex-1 rounded-lg border px-3 py-1.5 text-sm outline-none focus:border-indigo-500 ${
                          q.correctIndex === oi ? "border-emerald-300 bg-emerald-50" : "border-slate-200"
                        }`}
                      />
                      <button
                        onClick={() => removeOption(i, oi)}
                        className="px-1 text-slate-400 hover:text-red-600"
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
                    + Add option
                  </button>
                  <p className="text-xs text-slate-400">The green-highlighted option is the correct answer.</p>
                </div>
              )}

              {q.type === "open" && (
                <div className="mt-3">
                  <label className="block text-xs font-medium text-slate-500">Model answer (answer key)</label>
                  <textarea
                    value={q.answer}
                    onChange={(e) => patchQuestion(i, { answer: e.target.value })}
                    rows={2}
                    placeholder="Expected answer / marking guidance"
                    className="mt-1 w-full rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-slate-800 outline-none focus:border-emerald-400"
                  />
                </div>
              )}

              <div className="mt-3 flex items-center gap-4">
                <label className="flex items-center gap-2 text-xs text-slate-500">
                  Points
                  <input
                    type="number"
                    min={1}
                    value={q.points}
                    onChange={(e) => patchQuestion(i, { points: Math.max(1, Number(e.target.value)) })}
                    className="w-16 rounded border border-slate-200 px-2 py-1 outline-none focus:border-indigo-500"
                  />
                </label>
                <input
                  value={q.explanation}
                  onChange={(e) => patchQuestion(i, { explanation: e.target.value })}
                  placeholder="Explanation (optional, shown on answer key)"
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
          + Add multiple-choice
        </button>
        <button
          onClick={() => addQuestion("open")}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          + Add open question
        </button>
      </div>
    </div>
  );
}

export default function EditorPage() {
  return (
    <RequireAuth>
      <Editor />
    </RequireAuth>
  );
}
