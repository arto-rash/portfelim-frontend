"use client";

import Link from "next/link";
import { VariantTabs } from "@/components/exams/VariantTabs";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CloudOff, CopyPlus, EyeOff, Loader2, Plus, RotateCcw, Sparkles, TriangleAlert, X } from "lucide-react";
import { azOrdinal } from "@/lib/oneBox";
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
import { passageRangeText, passageRunOf } from "@/lib/passages";
import { useAuth } from "@/lib/auth";
import { useChoice, useConfirm } from "@/components/ConfirmProvider";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { NotFoundView } from "@/components/NotFoundView";
import { controlCompactClasses, Textarea } from "@/components/ui/Field";
import { RequireRole } from "@/components/RequireRole";
import { RichField } from "@/components/RichField";
import { Markup } from "@/components/Markup";
import { CodeLanguage, useCodeLanguages } from "@/components/CodeLanguage";
import { DownloadMenu } from "@/components/DownloadMenu";
import { OrderingItemsEditor } from "@/components/OrderingItemsEditor";
import { RetryButton } from "@/components/RetryButton";
import { clearedField, editorHtmlToMarkup } from "@/lib/examMarkup";
import { FEATURES } from "@/lib/features";
import type { Figure } from "@/lib/figures/types";
import { diagramPairs } from "@/lib/figures/diagrams";
import { FigureView } from "@/components/figures/FigureView";
import { FIGURE_ADD_BUTTON, FigureSlot } from "@/components/figures/FigureSlot";
import { MusicAnswerInput } from "@/components/figures/MusicAnswerInput";
import { parseVennAnswer, VennAnswerInput } from "@/components/figures/VennAnswerInput";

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
  /** The passage box is open (it may still be empty while the teacher writes it). */
  passageOpen: boolean;
  figure: Figure | null;
  options: string[]; // mcq/true_false choices; ordering items (correct order)
  optionFigures: (Figure | null)[]; // aligned with options (mcq/true_false)
  answerFigure: Figure | null; // answer key only
  pairs: MatchPair[]; // matching only
  correctIndex: number; // for mcq/true_false
  answer: string; // model answer (open) / expected text (fill_blank)
  accept: string[]; // fill_blank alternates, one line field each (plain markup, as the answer)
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
    passageOpen: !!q.passage,
    figure: q.figure ?? null,
    options,
    optionFigures: (options as string[]).map((_, i) => q.option_figures?.[i] ?? null),
    answerFigure: q.answer_figure ?? null,
    pairs,
    correctIndex: Math.max(0, (options as string[]).indexOf(q.answer)),
    answer: q.type === "open" || q.type === "fill_blank" ? q.answer : "",
    accept: [...(q.meta?.accept ?? [])],
    explanation: q.explanation ?? "",
    meta: q.meta ?? {},
    points: q.points ?? 1,
  };
}

function toApi(q: EditQ): Question {
  const isChoice = CHOICE_TYPES.includes(q.type);
  const accept = q.accept.map((a) => clearedField(a).trim()).filter(Boolean);
  const meta: QuestionMeta = { ...q.meta };
  if (q.type === "fill_blank" && accept.length) meta.accept = accept;
  else delete meta.accept;
  // Notes as the answer follow the figure: its view, and only while it is music.
  if (meta.music_input && q.type === "fill_blank" && q.figure?.kind === "music") {
    meta.music_input = q.figure.view;
    delete meta.accept;
  } else delete meta.music_input;
  // Names placed on a diagram's numbers: only a matching question on a library diagram; the pairs come from the figure.
  const diagramMatch = !!meta.diagram_match && q.type === "matching" && q.figure?.kind === "diagram";
  if (!diagramMatch) delete meta.diagram_match;
  // Written into a Venn diagram's parts: only an open question on a Venn figure (the API words the model answer from the parts).
  if (!(meta.venn_input && q.type === "open" && q.figure?.kind === "venn")) {
    delete meta.venn_input;
    delete meta.venn_key;
  }

  return {
    id: q.id,
    type: q.type,
    prompt: clearedField(q.prompt),
    passage: clearedField(q.passage).trim() || null,
    figure: q.figure,
    option_figures: isChoice && q.optionFigures.some(Boolean) ? q.options.map((_, i) => q.optionFigures[i] ?? null) : null,
    answer_figure: q.answerFigure,
    options: q.type === "matching" ? (diagramMatch && q.figure?.kind === "diagram" ? diagramPairs(q.figure) : q.pairs) : isChoice || q.type === "ordering" ? q.options.map(clearedField) : [],
    answer: isChoice ? clearedField(q.options[q.correctIndex] ?? "") : q.type === "fill_blank" ? q.answer.trim() : clearedField(q.answer),
    explanation: clearedField(q.explanation),
    meta,
    points: q.points >= 1 ? q.points : 1,
  };
}

const LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];
/** A test title fits two lines on a phone; older longer ones stay as they are. */
const TITLE_MAX = 120;

// Finger-sized (44px) on a phone, compact from md up.
const ICON_BTN = "grid h-11 w-11 shrink-0 place-items-center rounded-lg md:h-8 md:w-8";
const ADD_BTN = "-ml-2 inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-medium text-brand-600 hover:underline md:min-h-8 md:text-xs";

/** The meta without the answer check's flag: the teacher has decided. */
function settled(meta: QuestionMeta): QuestionMeta {
  const rest = { ...meta };
  delete rest.check_key;
  delete rest.key_suggestion;
  delete rest.ambiguous;
  return rest;
}

function Editor() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const { t } = useI18n();
  const confirm = useConfirm();
  const choose = useChoice();
  const router = useRouter();
  const { refresh } = useAuth();

  const [set, setSet] = useState<QuestionSet | null>(null);
  const [title, setTitle] = useState("");
  const titleRef = useRef<HTMLTextAreaElement>(null);
  // The title box grows with its text (and with the width, on a turned phone).
  useLayoutEffect(() => {
    const el = titleRef.current;
    if (!el) return;
    const fit = () => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [title]);
  const [language, setLanguage] = useState("");
  const [questions, setQuestions] = useState<EditQ[]>([]);
  // The language each question's inline code is coloured in, recomputed as it is typed.
  const codeLangs = useCodeLanguages(questions);
  /** Questions whose choices were opened up for figures (one quiet link per question, not one per choice). */
  const [figureChoices, setFigureChoices] = useState<Set<number>>(new Set());
  const [dirty, setDirty] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** Why the test did not open: gone or not this teacher's, or the request failed. */
  const [failure, setFailure] = useState<"missing" | "failed" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [refineText, setRefineText] = useState("");
  const [refining, setRefining] = useState(false);
  const [undoing, setUndoing] = useState(false);
  // Variants asked for from this page ("+ Yeni variant", or the refine box): being made, with a link each.
  const [newVariants, setNewVariants] = useState<QuestionSet[]>([]);
  const [makingVariant, setMakingVariant] = useState(false);
  // Set when this tab asked for the rewrite, so only that tab announces the
  // result — a poll landing after a reload should not claim credit for it.
  const awaitingRefine = useRef(false);
  /** Questions before the last rewrite this tab asked for, to say what changed. */
  const countBefore = useRef(0);
  /** After a rewrite: how many questions before and after, shown with "undo" until dismissed. */
  const [refined, setRefined] = useState<{ before: number; after: number } | null>(null);
  /** The teacher asked for the answers apart from the questions: they already are, for students. */
  const [answersApart, setAnswersApart] = useState(false);
  /** The job's reason, in words: a rewrite kept as it was because it would have changed the questions unasked. */
  const refineError = useCallback((m: string) => (m === "refine:count_kept" ? t("refine_count_kept") : m), [t]);

  const load = useCallback(async () => {
    try {
      const data = await api.getSet(id);
      setSet(data);
      setTitle(data.title);
      setLanguage(data.language);
      setQuestions((data.questions ?? []).map(toEdit));
      setFailure(null);
    } catch (err) {
      setFailure(err instanceof ApiError && (err.status === 404 || err.status === 403) ? "missing" : "failed");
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
              if (d.error_message) setError(refineError(d.error_message));
              else setRefined({ before: countBefore.current, after: (d.questions ?? []).length });
              refresh();
            }
          }
        })
        .catch(() => {});
    }, 4000);
    return () => clearInterval(timer);
  }, [set?.status, id, refresh, refineError]);

  function patchQuestion(i: number, patch: Partial<EditQ>) {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== i) return q;
        // Changing the answer settles a key the AI flagged.
        const answerChanged =
          "correctIndex" in patch || "answer" in patch || "pairs" in patch || (q.type === "ordering" && "options" in patch);
        return { ...q, ...patch, ...(answerChanged && q.meta.check_key ? { meta: settled(q.meta) } : {}) };
      }),
    );
    setDirty(true);
  }

  /** The teacher checked a flagged key and keeps it. */
  function confirmKey(i: number) {
    setQuestions((prev) => prev.map((q, idx) => (idx === i ? { ...q, meta: settled(q.meta) } : q)));
    setDirty(true);
  }

  function patchOption(qi: number, oi: number, value: string) {
    setQuestions((prev) =>
      prev.map((q, idx) =>
        idx === qi ? { ...q, options: q.options.map((o, j) => (j === oi ? clearedField(value) : o)) } : q,
      ),
    );
    setDirty(true);
  }

  function addOption(qi: number) {
    setQuestions((prev) =>
      prev.map((q, idx) => (idx === qi ? { ...q, options: [...q.options, ""], optionFigures: [...q.optionFigures, null] } : q)),
    );
    setDirty(true);
  }

  function removeOption(qi: number, oi: number) {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qi) return q;
        const options = q.options.filter((_, j) => j !== oi);
        const optionFigures = q.optionFigures.filter((_, j) => j !== oi);
        let correctIndex = q.correctIndex;
        if (oi === correctIndex) correctIndex = 0;
        else if (oi < correctIndex) correctIndex -= 1;
        return { ...q, options, optionFigures, correctIndex };
      }),
    );
    setDirty(true);
  }

  function addQuestion(type: QuestionType) {
    const base: EditQ = {
      type,
      prompt: "",
      passage: "",
      passageOpen: false,
      figure: null,
      optionFigures: [],
      answerFigure: null,
      options: [],
      pairs: [],
      correctIndex: 0,
      answer: "",
      accept: [],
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
          ? { ...q, pairs: q.pairs.map((p, j) => (j === pi ? { ...p, [side]: clearedField(value) } : p)) }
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

    setRefining(true);
    setError(null);
    setNotice(null);
    setRefined(null);
    setAnswersApart(false);
    countBefore.current = questions.length;
    try {
      // "Make a second variant" makes a new test beside this one and leaves
      // this one alone: asked first, so only a real rewrite asks to replace.
      const first = await api.refineSet(id, instruction, true);
      // "Cavablar altında olmasın": nothing to rewrite – the page explains and offers both files.
      if ("kind" in first && first.kind === "answers_apart") {
        setAnswersApart(true);
        setRefineText("");
        return;
      }
      if ("variants" in first) {
        setNewVariants((prev) => [...prev, ...first.variants]);
        setRefineText("");
        refresh();
        return;
      }
      if (!(await confirmReplace(t("refine_confirm"), t("refine_cta")))) return;

      const answer = await api.refineSet(id, instruction);
      if ("variants" in answer) {
        setNewVariants((prev) => [...prev, ...answer.variants]);
        setRefineText("");
        refresh();
        return;
      }
      if (!("id" in answer)) return;
      const updated = answer;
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
        if (updated.error_message) setError(refineError(updated.error_message));
        else setRefined({ before: countBefore.current, after: (updated.questions ?? []).length });
        refresh();
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("refine_failed"));
    } finally {
      setRefining(false);
    }
  }

  async function handleNewVariant() {
    // The AI writes a whole new test: ask first, so a stray tap costs nothing.
    if (!(await confirm({ title: t("new_variant_confirm_title"), message: t("new_variant_hint"), confirmLabel: t("new_variant_confirm") }))) return;
    setMakingVariant(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.newVariant(id);
      setNewVariants((prev) => [...prev, ...res.variants]);
      refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("refine_failed"));
    } finally {
      setMakingVariant(false);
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
      setRefined(null);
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
        setError(err instanceof ApiError ? err.message : t("save_failed"));
      }
      return false;
    } finally {
      setSaving(false);
    }
  }

  // Unsaved edits are not lost by accident: a reload or a closed tab gets the
  // browser's own warning, a link inside the app asks to save first.
  const saveRef = useRef(handleSave);
  saveRef.current = handleSave;
  useEffect(() => {
    if (!dirty) return;
    const onUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    const onClick = async (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download")) return;
      const url = new URL(a.href, location.href);
      if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
      e.preventDefault();
      e.stopPropagation();
      const choice = await choose({
        title: t("unsaved_title"),
        message: t("unsaved_message"),
        confirmLabel: t("unsaved_save_leave"),
        otherLabel: t("unsaved_discard_leave"),
      });
      const to = url.pathname + url.search + url.hash;
      if (choice === "other") {
        setDirty(false);
        router.push(to);
      } else if (choice === "confirm" && (await saveRef.current())) router.push(to);
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty, choose, router, t]);

  async function handleDownload(kind: "test" | "answers", fmt: "pdf" | "docx") {
    if (dirty) {
      const ok = await handleSave();
      if (!ok) return;
    }
    const suffix = kind === "test" ? "test" : "answer-key";
    await downloadExport(id, fmt, kind, `${title || "exam"}-${suffix}.${fmt}`);
  }

  if (loading) return <div className="grid place-items-center py-24 text-slate-400">Loading…</div>;
  if (!set) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        {failure === "failed" ? (
          <EmptyState icon={CloudOff} title={t("set_load_failed")} description={t("set_load_failed_hint")} action={{ label: t("retry"), onClick: () => { setLoading(true); void load(); } }} />
        ) : (
          <NotFoundView title={t("set_not_found")} body={t("set_not_found_hint")} action={{ label: t("back_to_exams"), href: "/exams" }} />
        )}
      </div>
    );
  }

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

  // This test's variants, and the ones just asked for here (being made until they open).
  const knownVariants = set?.siblings?.length ? set.siblings : set ? [{ id: set.id, variant_number: set.variant_number, status: set.status }] : [];
  const allVariants = [
    ...knownVariants,
    ...newVariants.filter((v) => !knownVariants.some((k) => k.id === v.id)).map((v) => ({ id: v.id, variant_number: v.variant_number, status: v.status })),
  ].sort((a, b) => a.variant_number - b.variant_number);

  const tabbed = allVariants.length > 1;

  // The test's actions, shown in the pinned row from sm up and as their own row on a phone.
  const actions = (
    <>
      {/* A new test modelled on this one. A plain link, so the
          unsaved-changes guard asks first like any way out. On a phone the
          row has room for the icon only; its name is the tooltip. */}
      {set?.status === "completed" && (
        <Link
          href={`/new?like=${set.id}${set.purpose === "homework" ? "&purpose=homework" : ""}`}
          title={t("like_make")}
          aria-label={t("like_make")}
          className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[var(--radius-control)] border border-line-strong bg-surface px-2.5 py-1.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle sm:self-stretch sm:px-3"
        >
          <CopyPlus size={14} className="text-ink-muted" />
        </Link>
      )}
      {/* Another variant of this same test for other students; this one stays as it is. */}
      {set?.status === "completed" && (
        <button
          type="button"
          onClick={handleNewVariant}
          disabled={makingVariant}
          title={t("new_variant_hint")}
          className="flex items-center justify-center gap-1.5 whitespace-nowrap rounded-[var(--radius-control)] border border-line-strong bg-surface px-2.5 py-1.5 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle disabled:opacity-50 sm:px-3"
        >
          {makingVariant && <Loader2 size={14} className="animate-spin text-ink-muted" />}
          {t("new_variant_short")}
        </button>
      )}
      <DownloadMenu stretch label={t("download_test")} shortLabel={t("download_test_short")} onSelect={(f) => handleDownload("test", f)} />
      <DownloadMenu
        stretch
        label={t("download_answers")}
        shortLabel={t("download_answers_short")}
        onSelect={(f) => handleDownload("answers", f)}
      />
    </>
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      {/* ← and save stay pinned under the top bar while the test scrolls, so saving is always one tap
          away. From sm up the actions sit in the same row; on a phone they are an even row below,
          which scrolls away with the page. */}
      <div className="sticky top-14 z-30 -mx-4 mb-2 flex items-center gap-2 bg-[var(--background)]/90 px-4 py-2 backdrop-blur">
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
        <div className="ml-auto hidden min-w-0 flex-wrap items-center justify-end gap-2 sm:flex">{actions}</div>
        <span className="ml-auto sm:hidden" />
        {/* Violet only while there is something to save; saved, it is a quiet note, so the screen's one
            filled violet button is the next real step. */}
        <button
          onClick={handleSave}
          disabled={saving || !dirty}
          className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-sm font-semibold sm:px-4 ${
            dirty || saving ? "bg-brand-600 text-white hover:bg-brand-700 disabled:opacity-50" : "text-ink-muted"
          }`}
        >
          {!dirty && !saving && <Check size={15} aria-hidden />}
          {saving ? t("saving") : dirty ? t("save_changes") : t("saved")}
        </button>
      </div>
      <div
        className={`mb-4 grid gap-2 sm:hidden ${
          // The copy button is an icon only: a narrow column; the words share the rest evenly.
          set?.status === "completed" ? "grid-cols-[2.75rem_repeat(3,minmax(0,1fr))]" : "grid-cols-2"
        }`}
      >
        {actions}
      </div>

      {error && <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
      {notice && <div className="mb-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">{notice}</div>}

      {/* The test's variants as tabs, and the open one's tab holds the whole test: title, AI box,
          questions (plain links: the unsaved-changes guard asks first). */}
      {tabbed && (
        <VariantTabs variants={allVariants} currentId={set?.id} onAdd={set?.status === "completed" ? handleNewVariant : undefined} adding={makingVariant} />
      )}
      <div
        className={
          tabbed
            ? `rounded-2xl border border-line bg-white p-4 shadow-card sm:p-6 ${allVariants[0]?.id === set?.id ? "rounded-tl-none" : ""}`
            : ""
        }
      >
      {/* In the tab's white sheet the title and questions need no cards of their own. */}
      <div className={tabbed ? "px-1 pb-1" : "rounded-xl border border-slate-200 bg-white p-5"}>
        {/* A long title wraps onto more lines instead of running out of sight. */}
        <textarea
          ref={titleRef}
          rows={1}
          value={title}
          maxLength={Math.max(TITLE_MAX, title.length)}
          onChange={(e) => {
            setTitle(e.target.value.replace(/\s*\n\s*/g, " "));
            setDirty(true);
          }}
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          className="block w-full resize-none overflow-hidden text-xl font-bold leading-snug text-slate-900 outline-none"
          placeholder={t("exam_title_ph")}
        />
        <div className="mt-2 flex items-center text-sm text-slate-500">
          {title.length > TITLE_MAX - 20 && (
            <span className={`text-xs ${title.length > TITLE_MAX ? "text-red-600" : "text-slate-400"}`}>
              {title.length}/{TITLE_MAX}
            </span>
          )}
          <span className="ml-auto text-xs text-slate-400">
            {questions.length} {t("questions")} ·{" "}
            {questions.reduce((s, q) => s + (q.points || 0), 0)} {t("points").toLocaleLowerCase()}
          </span>
        </div>
      </div>
      {/* The editor shows the key under every question; say plainly that students never see it. */}
      <p className="mt-2 flex items-start gap-1.5 px-1 text-xs text-ink-muted">
        <EyeOff size={14} className="mt-px shrink-0" aria-hidden />
        {t("editor_private_note")}
      </p>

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

        {newVariants.length > 0 && (
          <div className="mt-2 space-y-1.5 rounded-[var(--radius-control)] border border-brand-200 bg-surface px-3 py-2" aria-live="polite">
            {newVariants.map((v) => (
              <div key={v.id} className="flex items-center gap-2 text-sm text-ink">
                <Loader2 size={14} className="shrink-0 animate-spin text-brand-600" aria-hidden />
                <span className="min-w-0 flex-1">
                  {t("variant_preparing")
                    .replace("{nth}", azOrdinal(v.variant_number))
                    .replace("{n}", String(v.variant_number))}
                </span>
                <Link href={`/sets/${v.id}`} className="shrink-0 font-medium text-brand-700 hover:underline">
                  {t("variant_open")}
                </Link>
              </div>
            ))}
            <p className="text-xs text-ink-muted">{t("variant_this_stays")}</p>
          </div>
        )}

        {answersApart && (
          <div className="mt-2 rounded-[var(--radius-control)] border border-brand-200 bg-surface px-3 py-3" aria-live="polite">
            <p className="flex items-start gap-2 text-sm text-ink">
              <EyeOff size={16} className="mt-0.5 shrink-0 text-brand-600" aria-hidden />
              <span>{t("refine_answers_apart")}</span>
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <DownloadMenu label={t("download_test_students")} shortLabel={t("download_test_students")} onSelect={(f) => handleDownload("test", f)} />
              <DownloadMenu label={t("download_answers")} shortLabel={t("download_answers")} onSelect={(f) => handleDownload("answers", f)} />
            </div>
          </div>
        )}

        {refined && (
          <div className="mt-2 rounded-[var(--radius-control)] border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-900" aria-live="polite">
            <div className="flex items-start gap-2">
              <span className="min-w-0 flex-1 pt-1.5">
                {t("refine_done")}
                {refined.after !== refined.before &&
                  ` ${t("refine_count_changed").replace("{before}", String(refined.before)).replace("{after}", String(refined.after))}`}
              </span>
              <button
                type="button"
                onClick={() => setRefined(null)}
                aria-label={t("close")}
                className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-emerald-700 hover:bg-emerald-100"
              >
                <X size={16} />
              </button>
            </div>
            {set.can_undo_refine && (
              <Button variant="secondary" size="sm" className="mt-2" onClick={handleUndoRefine} loading={undoing} iconLeft={<RotateCcw size={14} />}>
                {t("refine_undo_prompt")}
              </Button>
            )}
          </div>
        )}

        <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
          {set.refine_instruction && (
            <span className="mr-auto min-w-0 truncate text-xs text-ink-muted">
              {t("refine_last")}: {set.refine_instruction}
            </span>
          )}
          {set.can_undo_refine && !refined && (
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

      <div className={tabbed ? "mt-6" : "mt-5 space-y-4"}>
        {questions.map((q, i) => {
          return (
            <CodeLanguage key={i} lang={codeLangs[i]}>
            <div className={tabbed ? "border-t border-line px-1 py-6" : "rounded-xl border border-slate-200 bg-white p-5"}>
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600">
                    Q{i + 1}
                  </span>
                  <span className={`rounded-md px-2 py-0.5 text-xs font-medium ${TYPE_BADGE[q.type]}`}>
                    {typeLabel(q.type)}
                  </span>
                </div>
                <div className="-my-2 -mr-2 flex items-center text-slate-400 md:my-0 md:mr-0 md:gap-1">
                  <button onClick={() => move(i, -1)} className={`${ICON_BTN} hover:bg-slate-100 hover:text-slate-700`} title={t("q_move_up")} aria-label={t("q_move_up")}>
                    <ChevronUp size={18} />
                  </button>
                  <button onClick={() => move(i, 1)} className={`${ICON_BTN} hover:bg-slate-100 hover:text-slate-700`} title={t("q_move_down")} aria-label={t("q_move_down")}>
                    <ChevronDown size={18} />
                  </button>
                  <button
                    onClick={() => removeQuestion(i)}
                    className={`${ICON_BTN} hover:bg-red-50 hover:text-red-600`}
                    title={t("q_delete")}
                    aria-label={t("q_delete")}
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              {q.passageOpen ? (
                <div className="mb-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
                  <div className="flex items-center justify-between">
                    <span className="block text-xs font-semibold text-slate-500">
                      {t("passage_label")}
                      {/* Which questions share it, so a move that splits the group shows. */}
                      {(() => {
                        const run = passageRunOf(questions, i);
                        return run ? <span className="font-normal"> · {passageRangeText(t("passage_for_one"), t("passage_for_range"), run.from, run.to)}</span> : null;
                      })()}
                    </span>
                    <button
                      onClick={() => patchQuestion(i, { passage: "", passageOpen: false })}
                      className="-my-2 -mr-2 inline-flex min-h-11 items-center rounded-lg px-2 text-xs text-slate-500 hover:text-red-600 md:min-h-8"
                    >
                      ✕ {t("remove_passage")}
                    </button>
                  </div>
                  {/* The same field as the question: a formula shows as a formula, not as $…$ code. */}
                  <RichField
                    pictures
                    value={q.passage}
                    onChange={(v) => patchQuestion(i, { passage: clearedField(v) })}
                    rows={4}
                    placeholder={t("passage_ph")}
                    className="mt-1"
                  />
                </div>
              ) : (
                <div className="mb-2 flex flex-wrap gap-x-4">
                  {/* Opens empty (or with the passage of the question before, which it most likely shares). */}
                  <button
                    onClick={() => patchQuestion(i, { passage: questions[i - 1]?.passage ?? "", passageOpen: true })}
                    className="-ml-2 inline-flex min-h-11 items-center rounded-lg px-2 text-sm text-slate-500 hover:text-brand-600 md:min-h-8 md:text-xs"
                  >
                    + {t("add_passage")}
                  </button>
                </div>
              )}

              <RichField
                pictures
                value={q.prompt}
                onChange={(v) => patchQuestion(i, { prompt: clearedField(v) })}
                rows={2}
                placeholder={t("prompt_ph")}
              />

              {/* The figure under the prompt, where students see it. */}
              {FEATURES.figures ? (
                <FigureSlot className="mt-2" figure={q.figure} onChange={(figure) => patchQuestion(i, { figure })} />
              ) : (
                q.figure && <FigureView figure={q.figure} className="mt-3" />
              )}

              {(q.type === "mcq" || q.type === "true_false") && (
                <div className="mt-3 space-y-2">
                  {q.options.map((opt, oi) => (
                    // Top-aligned, with the controls in a box one input-line tall:
                    // they stay centred on the field whether or not its toolbar
                    // (shown under it while editing) is open.
                    <div key={oi} className="flex items-start gap-2">
                      <label className="flex h-11 shrink-0 cursor-pointer items-center gap-2">
                        <input
                          type="radio"
                          name={`correct-${i}`}
                          checked={q.correctIndex === oi}
                          onChange={() => patchQuestion(i, { correctIndex: oi })}
                          title={t("mark_correct")}
                          aria-label={t("mark_correct")}
                          className="h-4 w-4 accent-emerald-600"
                        />
                        <span className="w-5 text-sm font-medium text-slate-400">{LETTERS[oi] ?? oi + 1}</span>
                      </label>
                      {/* Tint only — padding here made the correct answer smaller than the rest. */}
                      <div className={`min-w-0 flex-1 rounded-lg ${q.correctIndex === oi ? "bg-emerald-50/60" : ""}`}>
                        <RichField
                          value={opt}
                          onChange={(v) => patchOption(i, oi, v)}
                          compact
                          placeholder={t("option_ph").replace("{l}", LETTERS[oi] ?? String(oi + 1))}
                        />
                        {/* A choice can be a figure: "which graph shows y = x²?" */}
                        {FEATURES.figures && (figureChoices.has(i) || q.optionFigures.some(Boolean)) && (
                          <FigureSlot
                            className="mt-1"
                            small
                            addLabel={t("fig_add_option")}
                            figure={q.optionFigures[oi]}
                            onChange={(figure) =>
                              patchQuestion(i, { optionFigures: q.options.map((_, j) => (j === oi ? figure : (q.optionFigures[j] ?? null))) })
                            }
                          />
                        )}
                      </div>
                      {q.type === "mcq" && (
                        <button
                          onClick={() => removeOption(i, oi)}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-red-600 md:w-8"
                          title={t("remove_option")}
                          aria-label={t("remove_option")}
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    {q.type === "mcq" && (
                      <button onClick={() => addOption(i)} className={ADD_BTN}>
                        + {t("add_option")}
                      </button>
                    )}
                    {FEATURES.figures && !figureChoices.has(i) && !q.optionFigures.some(Boolean) && (
                      <button
                        onClick={() => setFigureChoices((prev) => new Set(prev).add(i))}
                        className={FIGURE_ADD_BUTTON}
                      >
                        <Plus size={16} aria-hidden /> {t("fig_add_options")}
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-400">{t("correct_hint")}</p>
                </div>
              )}

              {/* A music figure: the student may write the answer as notes on it. */}
              {q.type === "fill_blank" && q.figure?.kind === "music" && (
                <label className="mt-3 flex min-h-11 items-center gap-2 text-sm text-ink-secondary md:min-h-9">
                  <input
                    type="checkbox"
                    checked={!!q.meta.music_input}
                    onChange={(e) => patchQuestion(i, { meta: { ...q.meta, music_input: e.target.checked && q.figure?.kind === "music" ? q.figure.view : undefined }, answer: "" })}
                    className="h-5 w-5 accent-brand-600"
                  />
                  {t("music_answer_toggle")}
                </label>
              )}
              {q.type === "fill_blank" && q.meta.music_input && q.figure?.kind === "music" && (
                <div className="mt-2">
                  <span className="block text-xs font-medium text-slate-500">{t("music_answer_key")}</span>
                  <MusicAnswerInput figure={q.figure} mode={q.figure.view} value={q.answer} onChange={(answer) => patchQuestion(i, { answer })} />
                </div>
              )}
              {q.type === "fill_blank" && !(q.meta.music_input && q.figure?.kind === "music") && (
                <div className="mt-3 grid gap-x-3 gap-y-2 sm:grid-cols-2">
                  {/* Kept as plain markup ($x^2$, `code`): a student's typed answer is compared with it. */}
                  <div>
                    <span className="block text-xs font-medium text-slate-500">{t("fill_answer")}</span>
                    <RichField
                      compact
                      value={q.answer}
                      onChange={(v) => patchQuestion(i, { answer: editorHtmlToMarkup(v) })}
                      placeholder={t("fill_answer_ph")}
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <span className="block text-xs font-medium text-slate-500">{t("fill_accept")}</span>
                    <div className="mt-1 space-y-2">
                      {q.accept.map((alt, ai) => (
                        <div key={ai} className="flex items-start gap-1">
                          <RichField
                            compact
                            value={alt}
                            onChange={(v) => patchQuestion(i, { accept: q.accept.map((x, j) => (j === ai ? editorHtmlToMarkup(v) : x)) })}
                            placeholder={t("fill_accept_ph")}
                            className="min-w-0 flex-1"
                          />
                          <button
                            onClick={() => patchQuestion(i, { accept: q.accept.filter((_, j) => j !== ai) })}
                            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-red-600 md:w-8"
                            title={t("remove_accept")}
                            aria-label={t("remove_accept")}
                          >
                            ✕
                          </button>
                        </div>
                      ))}
                      <button onClick={() => patchQuestion(i, { accept: [...q.accept, ""] })} className={ADD_BTN}>
                        + {t("add_accept")}
                      </button>
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 sm:col-span-2">{t("fill_hint")}</p>
                </div>
              )}

              {/* A diagram: students may place the parts' names on its numbers (the pairs come from the figure). */}
              {q.type === "matching" && q.figure?.kind === "diagram" && (
                <label className="mt-3 flex min-h-11 items-center gap-2 text-sm text-ink-secondary md:min-h-9">
                  <input type="checkbox" checked={!!q.meta.diagram_match} onChange={(e) => patchQuestion(i, { meta: { ...q.meta, diagram_match: e.target.checked || undefined } })} className="h-5 w-5 accent-brand-600" />
                  {t("diag_match_toggle")}
                </label>
              )}
              {q.type === "matching" && q.meta.diagram_match && q.figure?.kind === "diagram" && (
                <div className="mt-2 space-y-1">
                  <div className="flex flex-wrap gap-1.5">
                    {diagramPairs(q.figure).map((p) => (
                      <span key={p.l} className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-white py-1 pl-1 pr-3 text-sm">
                        <span className="grid h-7 w-7 place-items-center rounded-full border-[1.5px] border-ink text-xs font-bold">{p.l}</span>
                        {p.r}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-ink-muted">{t("diag_match_teacher_hint")}</p>
                </div>
              )}
              {q.type === "matching" && !(q.meta.diagram_match && q.figure?.kind === "diagram") && (
                <div className="mt-3 space-y-2">
                  {q.pairs.map((pair, pi) => (
                    // On a phone the two sides stack (left above, its match below), so
                    // neither is squeezed to a word per line; side by side from sm up.
                    <div key={pi} className="flex items-start gap-2">
                      <span className="flex h-11 w-5 shrink-0 items-center text-sm font-medium text-slate-400">{pi + 1}.</span>
                      <div className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-start sm:gap-2">
                        {/* The same formula-aware field as the options: math shows rendered, a tap edits it. */}
                        <RichField value={pair.l} onChange={(v) => patchPair(i, pi, "l", v)} compact placeholder={t("match_left_ph")} className="min-w-0 sm:flex-1" />
                        <span className="flex shrink-0 items-center pl-2 text-slate-400 sm:h-11 sm:pl-0" aria-hidden>
                          <ChevronDown size={16} className="sm:hidden" />
                          <ChevronRight size={16} className="hidden sm:block" />
                        </span>
                        <RichField value={pair.r} onChange={(v) => patchPair(i, pi, "r", v)} compact placeholder={t("match_right_ph")} className="min-w-0 sm:flex-1" />
                      </div>
                      <button
                        onClick={() => {
                          patchQuestion(i, { pairs: q.pairs.filter((_, j) => j !== pi) });
                        }}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:text-red-600 md:w-8"
                        title={t("remove_pair")}
                        aria-label={t("remove_pair")}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  <button
                    onClick={() => patchQuestion(i, { pairs: [...q.pairs, { l: "", r: "" }] })}
                    className={ADD_BTN}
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

              {/* A Venn figure: the student may write in each of its parts. */}
              {q.type === "open" && q.figure?.kind === "venn" && (
                <label className="mt-3 flex min-h-11 items-center gap-2 text-sm text-ink-secondary md:min-h-9">
                  <input
                    type="checkbox"
                    checked={!!q.meta.venn_input}
                    onChange={(e) => patchQuestion(i, { meta: { ...q.meta, venn_input: e.target.checked || undefined, venn_key: e.target.checked ? q.meta.venn_key : undefined } })}
                    className="h-5 w-5 accent-brand-600"
                  />
                  {t("venn_answer_toggle")}
                </label>
              )}
              {q.type === "open" && q.meta.venn_input && q.figure?.kind === "venn" && (
                <div className="mt-2">
                  <span className="block text-xs font-medium text-slate-500">{t("venn_answer_key")}</span>
                  <VennAnswerInput
                    figure={q.figure}
                    value={q.meta.venn_key ? JSON.stringify(Object.fromEntries(Object.entries(q.meta.venn_key).map(([r, l]) => [r, (l ?? []).join("\n")]))) : ""}
                    // Lines as typed (an Enter starts the next point); empty ones are dropped when saved.
                    onChange={(v) => patchQuestion(i, { meta: { ...q.meta, venn_key: Object.fromEntries(Object.entries(parseVennAnswer(v)).map(([r, txt]) => [r, (txt ?? "").split("\n")])) } })}
                  />
                </div>
              )}
              {q.type === "open" && !(q.meta.venn_input && q.figure?.kind === "venn") && (
                <div className="mt-3">
                  <label className="block text-xs font-medium text-slate-500">{t("model_answer_field")}</label>
                  <RichField
                    pictures
                    value={q.answer}
                    onChange={(v) => patchQuestion(i, { answer: clearedField(v) })}
                    rows={2}
                    placeholder={t("model_answer_ph")}
                    className="mt-1"
                  />
                </div>
              )}

              {/* The answer check found several right options: only new options fix it. */}
              {(q.meta.ambiguous?.length ?? 0) > 1 && (
                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                  <p className="flex items-start gap-2">
                    <TriangleAlert size={16} className="mt-0.5 shrink-0 text-amber-600" aria-hidden />
                    <span>
                      {t("key_several")} <span className="font-medium">{q.meta.ambiguous?.join(", ")}</span>. {t("key_several_fix")}
                    </span>
                  </p>
                  <button
                    onClick={() => confirmKey(i)}
                    className="mt-2 min-h-9 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm font-medium text-amber-900 hover:bg-amber-100"
                  >
                    {t("key_several_ok")}
                  </button>
                </div>
              )}

              {/* The answer check solved it again and got another answer. */}
              {q.meta.check_key && !((q.meta.ambiguous?.length ?? 0) > 1) && (
                <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
                  <p className="flex items-start gap-2">
                    <TriangleAlert size={16} className="mt-0.5 shrink-0 text-amber-600" aria-hidden />
                    <span>
                      {t("key_check_note")}
                      {q.meta.key_suggestion && (
                        <>
                          {" "}
                          {t("key_check_suggestion")} <Markup source={q.meta.key_suggestion} className="font-medium" />
                        </>
                      )}
                    </span>
                  </p>
                  <button
                    onClick={() => confirmKey(i)}
                    className="mt-2 min-h-9 rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm font-medium text-amber-900 hover:bg-amber-100"
                  >
                    {t("key_check_ok")}
                  </button>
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
                    className={`w-20 ${controlCompactClasses}`}
                  />
                </label>
              </div>

              {/* The same formula-aware field as the question: a plain input
                  showed the AI's LaTeX as raw "$\sqrt{25}$" code. */}
              {/* Closed by default, so the card stays calm; the exports always carry it. */}
              <Collapsible label={t("explanation_label")} className="mt-3">
                <RichField
                  pictures
                  value={q.explanation}
                  onChange={(v) => patchQuestion(i, { explanation: clearedField(v) })}
                  rows={2}
                  placeholder={t("explanation_ph")}
                  className="mt-1"
                />
              </Collapsible>

              {/* For the answer key only: never shown to students before they answer. */}
              {FEATURES.figures && (
                <FigureSlot
                  className="mt-2"
                  addLabel={t("fig_add_answer")}
                  figure={q.answerFigure}
                  onChange={(answerFigure) => patchQuestion(i, { answerFigure })}
                />
              )}

              {/* Assessment metadata — Bloom level and difficulty */}
              <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 text-xs">
                <select
                  value={q.meta.bloom ?? ""}
                  onChange={(e) => patchMeta(i, { bloom: (e.target.value || undefined) as QuestionMeta["bloom"] })}
                  className="rounded border border-slate-200 px-1.5 py-1 text-xs text-slate-600 outline-none focus:border-brand-500"
                  title={t("bloom_level_hint")}
                >
                  <option value="">{t("bloom_level")} –</option>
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
            </CodeLanguage>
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
        {/* The bank adds on the server: unsaved edits are saved first. */}
        {dirty ? (
          <span title={t("bank_save_first")} className="cursor-not-allowed rounded-lg border border-dashed border-slate-300 px-3 py-2 text-sm font-medium text-slate-400">
            {t("add_from_bank")}
          </span>
        ) : (
          <Link href={`/bank?into=${id}`} className="rounded-lg border border-dashed border-brand-300 bg-brand-50/40 px-3 py-2 text-sm font-medium text-brand-700 hover:bg-brand-50">
            {t("add_from_bank")}
          </Link>
        )}
      </div>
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

/** A small labelled section that opens with a chevron; closed until the teacher opens it. */
function Collapsible({ label, className, children }: { label: string; className?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={className}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex min-h-11 items-center gap-1 text-xs font-medium text-slate-500 hover:text-ink md:min-h-8"
      >
        <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        {label}
      </button>
      {open && children}
    </div>
  );
}
