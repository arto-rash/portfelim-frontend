"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, RotateCcw, Sparkles } from "lucide-react";
import {
  api,
  ApiError,
  downloadExport,
  type MatchPair,
  type Question,
  type QuestionMeta,
  type QuestionSet,
  type QuestionType,
} from "@/lib/api";
import { useI18n, type MessageKey } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { useConfirm } from "@/components/ConfirmProvider";
import { Button } from "@/components/ui/Button";
import { Textarea } from "@/components/ui/Field";
import { RequireRole } from "@/components/RequireRole";
import { RichField } from "@/components/RichField";
import { Markup } from "@/components/Markup";
import { DownloadMenu } from "@/components/DownloadMenu";
import { OrderingItemsEditor } from "@/components/OrderingItemsEditor";
import { RetryButton } from "@/components/RetryButton";
import { hasMarkup } from "@/lib/examMarkup";
import { FEATURES } from "@/lib/features";
import type { Figure } from "@/lib/figures/types";
import { FigureView } from "@/components/figures/FigureView";
import { GraphEditor } from "@/components/figures/GraphEditor";
import { SolidEditor } from "@/components/figures/SolidEditor";
import { ShapeEditor } from "@/components/figures/ShapeEditor";
import { ImagePicker } from "@/components/figures/ImagePicker";

type EditQ = {
  /**
   * The saved question's id, sent back on save so it is updated in place:
   * quiz answers are keyed by question id, and a fresh id would zero the
   * score of a student who opened the quiz before the save. New cards have none.
   */
  id?: number;
  type: QuestionType;
  prompt: string;
  passage: string;
  figure: Figure | null;
  options: string[]; // mcq/true_false choices; ordering items (correct order)
  pairs: MatchPair[]; // matching only
  correctIndex: number; // for mcq/true_false
  answer: string; // model answer (open) / expected text (fill_blank)
  accept: string; // fill_blank alternates, comma-separated in the UI
  explanation: string;
  meta: QuestionMeta;
  points: number;
};

const CHOICE_TYPES: QuestionType[] = ["mcq", "true_false"];

function isPairArray(options: Question["options"]): options is MatchPair[] {
  return options.length > 0 && typeof options[0] === "object";
}

function toEdit(q: Question): EditQ {
  const raw = q.options ?? [];
  const pairs = q.type === "matching" && isPairArray(raw) ? raw : [];
  const options = q.type !== "matching" && !isPairArray(raw) ? raw : [];
  return {
    id: q.id,
    type: q.type,
    prompt: q.prompt,
    passage: q.passage ?? "",
    figure: q.figure ?? null,
    options,
    pairs,
    correctIndex: Math.max(0, (options as string[]).indexOf(q.answer)),
    answer: q.type === "open" || q.type === "fill_blank" ? q.answer : "",
    accept: (q.meta?.accept ?? []).join(", "),
    explanation: q.explanation ?? "",
    meta: q.meta ?? {},
    points: q.points ?? 1,
  };
}

function toApi(q: EditQ): Question {
  const isChoice = CHOICE_TYPES.includes(q.type);
  const accept = q.accept
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const meta: QuestionMeta = { ...q.meta };
  if (q.type === "fill_blank" && accept.length) meta.accept = accept;
  else delete meta.accept;

  return {
    id: q.id,
    type: q.type,
    prompt: q.prompt,
    passage: q.passage.trim() || null,
    figure: q.figure,
    options: q.type === "matching" ? q.pairs : isChoice || q.type === "ordering" ? q.options : [],
    answer: isChoice ? q.options[q.correctIndex] ?? "" : q.answer,
    explanation: q.explanation,
    meta,
    points: q.points >= 1 ? q.points : 1,
  };
}

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

function Editor() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { t } = useI18n();
  const confirm = useConfirm();
  const { refresh } = useAuth();

  const [set, setSet] = useState<QuestionSet | null>(null);
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState("");
  const [questions, setQuestions] = useState<EditQ[]>([]);
  /** The question whose figure is open for editing; one at a time keeps the page calm. */
  const [editingFigure, setEditingFigure] = useState<number | null>(null);
  /** The question whose "add figure" choice is open. */
  const [figurePicker, setFigurePicker] = useState<number | null>(null);
  /** The question choosing its first picture (no figure yet). */
  const [pickingPicture, setPickingPicture] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refineText, setRefineText] = useState("");
  const [refining, setRefining] = useState(false);
  const [undoing, setUndoing] = useState(false);
  // Set when this tab asked for the rewrite, so only that tab announces the
  // result — a poll landing after a reload should not claim credit for it.
  const awaitingRefine = useRef(false);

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
            setDirty(false);

            if (awaitingRefine.current) {
              awaitingRefine.current = false;
              // A refine that fails leaves the exam completed and intact, with
              // the reason on the set — so success is "completed and quiet".
              if (d.error_message) setError(d.error_message);
              else {
                setNotice(t("refine_done"));
                setTimeout(() => setNotice(null), 3000);
              }
              refresh();
            }
          }
        })
        .catch(() => {});
    }, 4000);
    return () => clearInterval(timer);
  }, [set?.status, id, t, refresh]);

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

  function addQuestion(type: QuestionType) {
    const base: EditQ = {
      type,
      prompt: "",
      passage: "",
      figure: null,
      options: [],
      pairs: [],
      correctIndex: 0,
      answer: "",
      accept: "",
      explanation: "",
      meta: {},
      points: 1,
    };
    if (type === "mcq") base.options = ["", "", "", ""];
    if (type === "true_false") base.options = [t("tf_true"), t("tf_false")];
    if (type === "matching") base.pairs = [{ l: "", r: "" }, { l: "", r: "" }, { l: "", r: "" }];
    if (type === "ordering") base.options = ["", "", ""];
    setQuestions((prev) => [...prev, base]);
    setDirty(true);
  }

  function patchPair(qi: number, pi: number, side: "l" | "r", value: string) {
    setQuestions((prev) =>
      prev.map((q, idx) =>
        idx === qi
          ? { ...q, pairs: q.pairs.map((p, j) => (j === pi ? { ...p, [side]: value } : p)) }
          : q,
      ),
    );
    setDirty(true);
  }

  function patchMeta(i: number, patch: Partial<QuestionMeta>) {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== i) return q;
        const meta = { ...q.meta, ...patch };
        for (const key of Object.keys(meta) as (keyof QuestionMeta)[]) {
          if (meta[key] === "" || meta[key] === undefined) delete meta[key];
        }
        return { ...q, meta };
      }),
    );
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

  /**
   * Ask the AI to rewrite the exam. Unsaved edits are written first, or the
   * model would rewrite a version the teacher can no longer see.
   */
  /**
   * How many quizzes built on this exam students can open right now. A refine
   * (or undoing one) replaces every question, so answers already given in
   * those quizzes no longer line up — the teacher should know before that.
   * Read fresh at click time; an error counts as none rather than blocking.
   */
  async function liveQuizCount(): Promise<number> {
    if (!set?.group_id) return 0;
    const now = Date.now();
    const quizzes = await api.listQuizzes().catch(() => []);

    return quizzes.filter(
      (q) =>
        q.group_id === set.group_id &&
        q.is_open &&
        (!q.opens_at || new Date(q.opens_at).getTime() <= now) &&
        (!q.expires_at || new Date(q.expires_at).getTime() > now),
    ).length;
  }

  /** Ask before replacing the questions; warn harder when a quiz is open. */
  async function confirmReplace(message: string, confirmLabel: string): Promise<boolean> {
    const live = await liveQuizCount();
    if (live > 0) {
      return confirm({
        title: t("refine_live_title"),
        message: t("refine_live_warning").replace("{n}", String(live)),
        confirmLabel: t("refine_live_confirm"),
        danger: true,
      });
    }

    return message ? confirm({ message, confirmLabel }) : true;
  }

  async function handleRefine() {
    const instruction = refineText.trim();
    if (!instruction) return;

    if (dirty) {
      const saved = await handleSave();
      if (!saved) return;
    }

    if (!(await confirmReplace(t("refine_confirm"), t("refine_cta")))) return;

    setRefining(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await api.refineSet(id, instruction);
      setSet(updated);
      setRefineText("");

      if (updated.status === "processing") {
        // The usual path: a queued worker picks it up and the poll below
        // hydrates the editor when it lands.
        awaitingRefine.current = true;
      } else {
        // The job already ran (a synchronous queue, or it finished before the
        // response was serialised), so the rewrite is in hand — show it now
        // rather than waiting for a poll that will never start.
        setTitle(updated.title);
        setLanguage(updated.language);
        setQuestions((updated.questions ?? []).map(toEdit));
        setDirty(false);
        if (updated.error_message) setError(updated.error_message);
        else {
          setNotice(t("refine_done"));
          setTimeout(() => setNotice(null), 3000);
        }
        refresh();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("refine_failed"));
    } finally {
      setRefining(false);
    }
  }

  async function handleUndoRefine() {
    // Undo brings the old questions back as new rows, so it needs the same
    // warning when a quiz is open (and no extra click when none is).
    if (!(await confirmReplace("", ""))) return;

    setUndoing(true);
    setError(null);
    setNotice(null);
    try {
      const restored = await api.undoRefine(id);
      setSet(restored);
      setTitle(restored.title);
      setLanguage(restored.language);
      setQuestions((restored.questions ?? []).map(toEdit));
      setDirty(false);
      setNotice(t("refine_undone"));
      setTimeout(() => setNotice(null), 3000);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("refine_failed"));
    } finally {
      setUndoing(false);
    }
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
      setNotice(t("saved"));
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
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-slate-200 border-t-brand-600" />
        <p className="mt-4 font-medium text-slate-700">
          {set.refine_instruction ? t("refine_working") : t("preparing_exam")}
        </p>
        <p className="mt-1 text-sm text-slate-500">
          {set.refine_instruction ? set.refine_instruction : t("preparing_sub")}
        </p>
        <Link href="/exams" className="mt-4 inline-block text-sm text-brand-600 hover:underline">
          <ChevronLeft size={15} className="inline align-[-0.15em]" /> {t("back_to_exams")}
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
          <Link href="/exams" className="text-sm text-brand-600 hover:underline">
            <ChevronLeft size={15} className="inline align-[-0.15em]" /> {t("back_to_exams")}
          </Link>
        </div>
      </div>
    );

  const TYPE_BADGE: Record<QuestionType, string> = {
    mcq: "bg-brand-50 text-brand-700",
    true_false: "bg-sky-50 text-sky-700",
    fill_blank: "bg-amber-50 text-amber-700",
    matching: "bg-violet-50 text-violet-700",
    ordering: "bg-teal-50 text-teal-700",
    open: "bg-emerald-50 text-emerald-700",
  };
  const typeLabel = (type: QuestionType) => t(`qt_${type}` as MessageKey);

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      {/* One row. On a phone the back link is just the arrow (the words took
          a whole line of their own) and the actions keep single-line labels;
          on a narrow phone the actions may still wrap under the arrow. */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-2 gap-y-3">
        <Link
          href="/exams"
          aria-label={t("back_to_exams")}
          title={t("back_to_exams")}
          className="-ml-2 inline-flex items-center whitespace-nowrap rounded-lg p-2 text-sm text-slate-500 hover:text-slate-900 sm:ml-0 sm:p-0"
        >
          <ChevronLeft size={20} className="sm:hidden" />
          <span className="hidden items-center gap-1 sm:inline-flex">
            <ChevronLeft size={15} /> {t("back_to_exams")}
          </span>
        </Link>
        <div className="flex items-center gap-2">
          <DownloadMenu label={t("download_test")} shortLabel={t("download_test_short")} onSelect={(f) => handleDownload("test", f)} />
          <DownloadMenu
            label={t("download_answers")}
            shortLabel={t("download_answers_short")}
            onSelect={(f) => handleDownload("answers", f)}
          />
          <button
            onClick={handleSave}
            disabled={saving || !dirty}
            className="whitespace-nowrap rounded-lg bg-brand-600 px-3 py-1.5 sm:px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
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
            {questions.length} {t("questions")} ·{" "}
            {questions.reduce((s, q) => s + (q.points || 0), 0)} {t("points").toLocaleLowerCase()}
          </span>
        </div>
      </div>

      {/* Refine with AI — the teacher's own words, over the finished exam. Sits
          above the questions because that is what it rewrites, and it is the
          fastest way to change all of them at once. */}
      <div className="mt-5 rounded-[var(--radius-card)] border border-brand-200 bg-brand-50 p-4">
        <div className="flex items-center gap-2">
          <Sparkles size={16} className="shrink-0 text-brand-600" aria-hidden />
          <h2 className="font-display text-sm font-bold text-ink">{t("refine_title")}</h2>
        </div>
        <p className="mt-0.5 text-xs text-ink-secondary">{t("refine_sub")}</p>

        <Textarea
          value={refineText}
          onChange={(e) => setRefineText(e.target.value)}
          rows={2}
          placeholder={t("refine_ph")}
          className="bg-surface"
          aria-label={t("refine_title")}
        />

        <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
          {set.refine_instruction && (
            <span className="mr-auto min-w-0 truncate text-xs text-ink-muted">
              {t("refine_last")}: {set.refine_instruction}
            </span>
          )}
          {set.can_undo_refine && (
            <Button
              variant="secondary"
              size="sm"
              onClick={handleUndoRefine}
              loading={undoing}
              iconLeft={<RotateCcw size={14} />}
            >
              {t("refine_undo")}
            </Button>
          )}
          <Button
            size="sm"
            onClick={handleRefine}
            loading={refining}
            disabled={!refineText.trim()}
            iconLeft={<Sparkles size={14} />}
          >
            {t("refine_cta")}
          </Button>
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {questions.map((q, i) => {
          return (
            <div key={i} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                    Q{i + 1}
                  </span>
                  <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${TYPE_BADGE[q.type]}`}>
                    {typeLabel(q.type)}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-slate-400">
                  <button onClick={() => move(i, -1)} className="px-1 hover:text-slate-700" title="Move up">
                    <ChevronUp size={16} />
                  </button>
                  <button onClick={() => move(i, 1)} className="px-1 hover:text-slate-700" title="Move down">
                    <ChevronDown size={16} />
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

              {q.passage !== "" ? (
                <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-slate-500">{t("passage_label")}</label>
                    <button
                      onClick={() => patchQuestion(i, { passage: "" })}
                      className="text-xs text-slate-400 hover:text-red-600"
                    >
                      ✕ {t("remove_passage")}
                    </button>
                  </div>
                  <textarea
                    value={q.passage}
                    onChange={(e) => patchQuestion(i, { passage: e.target.value })}
                    rows={4}
                    className="mt-1 w-full rounded border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-700 outline-none focus:border-brand-500"
                  />
                </div>
              ) : (
                <div className="mb-2 flex flex-wrap gap-x-4">
                  <button
                    onClick={() => patchQuestion(i, { passage: questions[i - 1]?.passage || t("passage_ph") })}
                    className="text-xs text-slate-400 hover:text-brand-600"
                  >
                    + {t("add_passage")}
                  </button>
                  {/* One quiet link; the kinds appear only when asked for. */}
                  {FEATURES.figures && !q.figure && (
                    <span className="inline-flex flex-wrap items-center gap-x-3">
                      <button
                        onClick={() => setFigurePicker(figurePicker === i ? null : i)}
                        className="text-xs text-slate-400 hover:text-brand-600"
                      >
                        + {t("fig_add")}
                      </button>
                      {figurePicker === i &&
                        ([
                          ["graph", { v: 1, kind: "graph", functions: [{ expr: "x^2" }] }],
                          ["solid", { v: 1, kind: "solid", shape: "cylinder" }],
                          ["shape", { v: 1, kind: "shape", shape: "triangle" }],
                          ["image", null],
                        ] as const).map(([kind, figure]) => (
                          <button
                            key={kind}
                            onClick={() => {
                              // A picture has nothing to show until one is chosen.
                              if (figure) patchQuestion(i, { figure: structuredClone(figure) as Figure });
                              else setPickingPicture(i);
                              setEditingFigure(i);
                              setFigurePicker(null);
                            }}
                            className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-xs text-slate-600 hover:border-brand-500 hover:text-brand-700"
                          >
                            {t(`fig_kind_${kind}`)}
                          </button>
                        ))}
                    </span>
                  )}
                </div>
              )}

              <RichField
                value={q.prompt}
                onChange={(v) => patchQuestion(i, { prompt: v })}
                rows={2}
                placeholder="Question text"
              />

              {pickingPicture === i && !q.figure && (
                <div className="mt-3">
                  <ImagePicker
                    figure={null}
                    onChange={(figure) => {
                      patchQuestion(i, { figure });
                      setPickingPicture(null);
                    }}
                  />
                  <button onClick={() => setPickingPicture(null)} className="mt-1.5 text-xs text-slate-400 hover:text-red-600">
                    {t("cancel")}
                  </button>
                </div>
              )}

              {/* The figure under the prompt, where students see it. */}
              {q.figure && (
                <div className="mt-3">
                  {editingFigure === i && q.figure.kind === "graph" ? (
                    <GraphEditor figure={q.figure} onChange={(figure) => patchQuestion(i, { figure })} />
                  ) : editingFigure === i && q.figure.kind === "solid" ? (
                    <SolidEditor figure={q.figure} onChange={(figure) => patchQuestion(i, { figure })} />
                  ) : editingFigure === i && q.figure.kind === "shape" ? (
                    <ShapeEditor figure={q.figure} onChange={(figure) => patchQuestion(i, { figure })} />
                  ) : editingFigure === i && q.figure.kind === "image" ? (
                    <ImagePicker figure={q.figure} onChange={(figure) => patchQuestion(i, { figure })} />
                  ) : (
                    <FigureView figure={q.figure} />
                  )}
                  <div className="mt-1.5 flex gap-4 text-xs">
                    {q.figure && (
                      <button
                        onClick={() => setEditingFigure(editingFigure === i ? null : i)}
                        className="text-slate-500 hover:text-brand-600"
                      >
                        {editingFigure === i ? t("fig_done") : t("fig_edit")}
                      </button>
                    )}
                    <button
                      onClick={() => {
                        patchQuestion(i, { figure: null });
                        if (editingFigure === i) setEditingFigure(null);
                      }}
                      className="text-slate-400 hover:text-red-600"
                    >
                      {t("fig_remove")}
                    </button>
                  </div>
                </div>
              )}

              {(q.type === "mcq" || q.type === "true_false") && (
                <div className="mt-3 space-y-2">
                  {q.options.map((opt, oi) => (
                    // Bottom-aligned, with the controls in a box one input-line
                    // tall: they stay centred on the field whether or not its
                    // toolbar (shown above it while editing) is open.
                    <div key={oi} className="flex items-end gap-2">
                      <label className="flex h-11 shrink-0 cursor-pointer items-center gap-2">
                        <input
                          type="radio"
                          name={`correct-${i}`}
                          checked={q.correctIndex === oi}
                          onChange={() => patchQuestion(i, { correctIndex: oi })}
                          title="Mark as correct answer"
                          className="h-4 w-4 accent-emerald-600"
                        />
                        <span className="w-5 text-sm font-medium text-slate-400">{LETTERS[oi] ?? oi + 1}</span>
                      </label>
                      {/* Tint only — padding here made the correct answer smaller than the rest. */}
                      <div className={`flex-1 rounded-lg ${q.correctIndex === oi ? "bg-emerald-50/60" : ""}`}>
                        <RichField value={opt} onChange={(v) => patchOption(i, oi, v)} compact />
                      </div>
                      {q.type === "mcq" && (
                        <button
                          onClick={() => removeOption(i, oi)}
                          className="flex h-11 shrink-0 items-center px-1 text-slate-400 hover:text-red-600"
                          title="Remove option"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                  {q.type === "mcq" && (
                    <button
                      onClick={() => addOption(i)}
                      className="text-xs font-medium text-brand-600 hover:underline"
                    >
                      + {t("add_option")}
                    </button>
                  )}
                  <p className="text-xs text-slate-400">{t("correct_hint")}</p>
                </div>
              )}

              {q.type === "fill_blank" && (
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-500">{t("fill_answer")}</label>
                    <input
                      value={q.answer}
                      onChange={(e) => patchQuestion(i, { answer: e.target.value })}
                      className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-brand-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-500">{t("fill_accept")}</label>
                    <input
                      value={q.accept}
                      onChange={(e) => patchQuestion(i, { accept: e.target.value })}
                      placeholder={t("fill_accept_ph")}
                      className="mt-1 w-full rounded border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-brand-500"
                    />
                  </div>
                  <p className="text-xs text-slate-400 sm:col-span-2">{t("fill_hint")}</p>
                </div>
              )}

              {q.type === "matching" && (
                <div className="mt-3 space-y-2">
                  {q.pairs.map((pair, pi) => (
                    <div key={pi} className="flex items-start gap-2">
                      <span className="mt-2 w-5 text-sm font-medium text-slate-400">{pi + 1}.</span>
                      <div className="flex-1">
                        <input
                          value={pair.l}
                          onChange={(e) => patchPair(i, pi, "l", e.target.value)}
                          placeholder={t("match_left")}
                          className="w-full rounded border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-brand-500"
                        />
                        {hasMarkup(pair.l) && <Markup source={pair.l} className="mt-1 block px-1 text-sm text-slate-500" />}
                      </div>
                      <ChevronRight size={16} className="mt-2 shrink-0 text-slate-400" />
                      <div className="flex-1">
                        <input
                          value={pair.r}
                          onChange={(e) => patchPair(i, pi, "r", e.target.value)}
                          placeholder={t("match_right")}
                          className="w-full rounded border border-slate-200 px-2 py-1.5 text-sm outline-none focus:border-brand-500"
                        />
                        {hasMarkup(pair.r) && <Markup source={pair.r} className="mt-1 block px-1 text-sm text-slate-500" />}
                      </div>
                      <button
                        onClick={() => {
                          patchQuestion(i, { pairs: q.pairs.filter((_, j) => j !== pi) });
                        }}
                        className="mt-2 px-1 text-slate-400 hover:text-red-600"
                        title="Remove pair"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => patchQuestion(i, { pairs: [...q.pairs, { l: "", r: "" }] })}
                    className="text-xs font-medium text-brand-600 hover:underline"
                  >
                    + {t("add_pair")}
                  </button>
                  <p className="text-xs text-slate-400">{t("match_edit_hint")}</p>
                </div>
              )}

              {q.type === "ordering" && (
                <OrderingItemsEditor
                  items={q.options}
                  onReorder={(options) => patchQuestion(i, { options })}
                  onPatch={(oi, value) => patchOption(i, oi, value)}
                  onRemove={(oi) => removeOption(i, oi)}
                  onAdd={() => addOption(i)}
                />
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
                    className="w-16 rounded border border-slate-200 px-2 py-1 outline-none focus:border-brand-500"
                  />
                </label>
              </div>

              {/* The same formula-aware field as the question: a plain input
                  showed the AI's LaTeX as raw "$\sqrt{25}$" code. */}
              <div className="mt-3">
                <label className="block text-xs font-medium text-slate-500">{t("explanation_label")}</label>
                <RichField
                  value={q.explanation}
                  onChange={(v) => patchQuestion(i, { explanation: v })}
                  placeholder={t("explanation_ph")}
                  className="mt-1"
                  compact
                />
              </div>

              {/* Assessment metadata — Bloom level and difficulty */}
              <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 text-xs">
                <select
                  value={q.meta.bloom ?? ""}
                  onChange={(e) => patchMeta(i, { bloom: (e.target.value || undefined) as QuestionMeta["bloom"] })}
                  className="rounded border border-slate-200 px-1.5 py-1 text-xs text-slate-600 outline-none focus:border-brand-500"
                  title={t("bloom_mix")}
                >
                  <option value="">Bloom –</option>
                  {(["remember", "understand", "apply", "analyze", "evaluate", "create"] as const).map((b) => (
                    <option key={b} value={b}>
                      {t(`bloom_${b}` as MessageKey)}
                    </option>
                  ))}
                </select>
                <select
                  value={q.meta.difficulty ?? ""}
                  onChange={(e) =>
                    patchMeta(i, { difficulty: (e.target.value || undefined) as QuestionMeta["difficulty"] })
                  }
                  className="rounded border border-slate-200 px-1.5 py-1 text-xs text-slate-600 outline-none focus:border-brand-500"
                  title={t("difficulty")}
                >
                  <option value="">{t("difficulty")} —</option>
                  {(["easy", "medium", "hard", "olympiad"] as const).map((d) => (
                    <option key={d} value={d}>
                      {t(`diff_${d}` as MessageKey)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap gap-2">
        {(["mcq", "true_false", "fill_blank", "matching", "ordering", "open"] as QuestionType[]).map((type) => (
          <button
            key={type}
            onClick={() => addQuestion(type)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            + {typeLabel(type)}
          </button>
        ))}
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
