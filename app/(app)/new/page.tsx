"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  BookCheck,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  FileText,
  History,
  Loader2,
  Paperclip,
  Search,
  Settings2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import {
  api,
  ApiError,
  type AssessmentType,
  type BankTest,
  type BloomLevel,
  type CurriculumLookup,
  type Difficulty,
  type QuestionSet,
  type QuestionType,
  type Resource,
  type SetProgress,
} from "@/lib/api";
import { BLOOM_LEVELS, QUESTION_TYPES, proposeBalance, totalOf } from "@/lib/blueprint";
import { useAuth } from "@/lib/auth";
import { EXAM_LANGUAGES } from "@/lib/examLanguages";
import { labelsIn, useI18n, type MessageKey } from "@/lib/i18n";
import {
  AUTO,
  EXAMS,
  EXAM_PREFIX,
  MAX_REFS,
  OTHER,
  SECTORS,
  SUBJECT_KEYS,
  defaultLanguage,
  subjectLanguage,
  fallbackRead,
  gradeLabel,
  figureTick,
  hintTicks,
  layered,
  mentionedTest,
  norm,
  liveStage,
  progressFraction,
  progressStage,
  recentTopics,
  secondsLeft,
  resizeMix,
  rotatingIndex,
  totalOfMix,
  withStarter,
  type Interpretation,
  type Mix,
  type Sector,
} from "@/lib/oneBox";
import { RequireRole } from "@/components/RequireRole";
import { BoxHint } from "@/components/exams/BoxHint";
import { VoiceButton } from "@/components/exams/VoiceButton";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chips } from "@/components/ui/Chips";
import { Field, Input, Select, Textarea, controlClasses } from "@/components/ui/Field";
import { CountInput } from "@/components/ui/CountInput";
import { FileInput } from "@/components/ui/FileInput";
import { Modal } from "@/components/ui/Modal";
import { Switch } from "@/components/ui/Switch";
import { FadeIn } from "@/components/ui/motion";
import { FEATURES } from "@/lib/features";

/** Mirrors the `passage_text` max on the API, so the box stops where it stops. */
const PASSAGE_MAX = 5000;
/** School subjects are grounded in the national curriculum's textbooks. */
const NATIONAL_CURRICULUM = "Azerbaijani national curriculum";
/** How long the box waits after the last keystroke before reading the sentence. */
const READ_DELAY = 700;
const FILE_TYPES = "image/*,application/pdf,.docx,.pptx";

const PURPOSES: AssessmentType[] = ["diagnostic", "formative", "summative", "exam_prep", "homework", "competition"];
const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard", "olympiad"];
const PLACEHOLDERS: MessageKey[] = ["nb_ph_1", "nb_ph_2", "nb_ph_3", "nb_ph_4"];
const STAGES: MessageKey[] = ["nb_stage_read", "nb_stage_write", "nb_stage_check"];

/** Stable segment colors for the balance bar, one per question type. */
const TYPE_COLORS: Record<QuestionType, string> = {
  mcq: "bg-brand-600",
  true_false: "bg-sky-500",
  fill_blank: "bg-amber-500",
  matching: "bg-violet-500",
  ordering: "bg-teal-500",
  open: "bg-rose-500",
};

/**
 * Everything the full form has always had. Each value comes from four layers
 * (lib/oneBox `layered`): the page's defaults, a model test's settings, what
 * the teacher's sentence says, and what the teacher set by hand — so a chip
 * changed by hand is never overwritten by the next reading of the sentence.
 */
type Fields = {
  /** A school subject's label, OTHER, or `exam:<slug>` for a standardized exam. */
  subject: string;
  customSubject: string;
  examSubject: MessageKey | "";
  grade: string;
  topic: string;
  assessType: AssessmentType;
  difficulty: Difficulty;
  total: number | "";
  /** Null = the automatic balance for the purpose and difficulty. */
  counts: Mix | null;
  bloom: Partial<Record<BloomLevel, number>> | null;
  langChoice: string;
  customLang: string;
  instructions: string;
  /** How many variants; the total is per variant. */
  variants: number | "";
  /** The school's sector ("rus bölməsi"), from the sentence or the detailed settings; "" = not said. */
  sector: Sector;
};

type Ref = { id: number; title: string };

/** A title cut at the last whole word within 120 characters (the editor's limit), "…" when cut. */
function shortTitle(text: string, max = 120): string {
  const t = text.replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[\s,;:(–-]+$/, "")}…`;
}
type Sheet = "subject" | "grade" | "count" | "difficulty" | "purpose" | "lang" | "variants" | "attach" | "materials" | "tests";
type Job = {
  id: number;
  started: number;
  questions: number;
  status: "processing" | "failed" | "completed";
  error?: string | null;
  /** What the server says it is doing; absent on older backends, then the timer guesses. */
  progress?: SetProgress | null;
};

function NewExam() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, refresh } = useAuth();
  const { t, lang } = useI18n();

  // Same generator, two products: exams and homework (smaller by default).
  const urlPurpose = searchParams.get("purpose") === "homework" ? "homework" : "exam";

  // ── The box ───────────────────────────────────────────────────────────
  const [text, setText] = useState("");
  // What was in the box when the mic was tapped; live voice text goes after it.
  const voiceBase = useRef("");
  // While talking, the box changes every second: read it once, after the stop.
  const [listening, setListening] = useState(false);
  // The last reading and the sentence it was for; data null = the interpreter
  // could not be reached, and the sentence itself becomes the brief.
  const [read, setRead] = useState<{ text: string; data: Interpretation | null } | null>(null);
  const [reading, setReading] = useState(false);
  const readSeq = useRef(0);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [tick, setTick] = useState(0);

  // ── Layers ────────────────────────────────────────────────────────────
  const [manual, setManual] = useState<Partial<Fields>>({});
  const [base, setBase] = useState<{ id: number; fields: Partial<Fields> } | null>(null);
  // Tests chosen by hand (or by ?like=), and read ones the teacher removed.
  const [handRefs, setHandRefs] = useState<Ref[]>([]);
  const [droppedRefs, setDroppedRefs] = useState<number[]>([]);

  // ── Material ──────────────────────────────────────────────────────────
  const [files, setFiles] = useState<File[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [tests, setTests] = useState<BankTest[] | null>(null);
  const [showRefs, setShowRefs] = useState(false);
  const [refQuery, setRefQuery] = useState("");

  // ── The rest of the full form ─────────────────────────────────────────
  const [usePassage, setUsePassage] = useState(false);
  // The teacher's own reading text; empty means the model writes one. The count
  // is how many of the exam's questions hang off it – a slice of the total, not
  // an addition to it, so it is clamped rather than allowed to exceed it.
  const [passageText, setPassageText] = useState("");
  const [passageCount, setPassageCount] = useState(4);
  const passageTextId = useId();
  const passageCountId = useId();
  // Null = the model balances by its own judgment; a number is the teacher's
  // chosen share of PRACTICAL questions (0 = fully theoretical).
  const [practicePct, setPracticePct] = useState<number | null>(null);
  const [curriculumInfo, setCurriculumInfo] = useState<CurriculumLookup | null>(null);
  const [useCurriculum, setUseCurriculum] = useState(true);

  // ── Page ──────────────────────────────────────────────────────────────
  const [showMore, setShowMore] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [askNudge, setAskNudge] = useState(0);
  const [job, setJob] = useState<Job | null>(null);

  useEffect(() => {
    api.listResources().then(setResources).catch(() => {});
    api.questionBankTests().then(setTests).catch(() => setTests([]));
  }, []);

  /** The fields a finished test brings as the model for a new one. The topic stays empty: what changes is the teacher's to say. */
  const fieldsFrom = useCallback(
    (set: QuestionSet): Partial<Fields> => {
      const f: Partial<Fields> = {};
      const examDef = set.exam ? EXAMS.find((e) => e.slug === set.exam) : undefined;
      if (examDef) {
        f.subject = EXAM_PREFIX + examDef.slug;
        const key = examDef.subjects?.find((k) => set.subject && labelsIn(k).includes(set.subject));
        if (key) f.examSubject = key;
      } else if (set.subject) {
        const key = SUBJECT_KEYS.find((k) => labelsIn(k).includes(set.subject as string));
        if (key) f.subject = t(key);
        else {
          f.subject = OTHER;
          f.customSubject = set.subject;
        }
      }
      if (!set.exam && set.grade && /^(\d{1,2}|university)$/.test(set.grade)) f.grade = set.grade;
      if (set.language && set.language.toLowerCase() !== AUTO) {
        if (EXAM_LANGUAGES.some((l) => l.value === set.language)) f.langChoice = set.language;
        else {
          f.langChoice = OTHER;
          f.customLang = set.language;
        }
      }
      if (set.assessment_type) f.assessType = set.assessment_type;
      if (set.difficulty) f.difficulty = set.difficulty;
      const mix: Mix = {};
      for (const q of set.questions ?? []) {
        if (QUESTION_TYPES.includes(q.type)) mix[q.type] = (mix[q.type] ?? 0) + 1;
      }
      const n = totalOf(mix);
      if (n > 0 && n <= 50) {
        f.total = n;
        f.counts = mix;
      }
      return f;
    },
    [t],
  );

  // "Bənzərini yarat" on a test lands here with ?like=<id>.
  const likeId = Number(searchParams.get("like")) || 0;
  useEffect(() => {
    if (!likeId) return;
    let cancelled = false;
    api
      .getSet(likeId)
      .then((set) => {
        if (cancelled || set.status !== "completed") return;
        setHandRefs([{ id: set.id, title: set.title }]);
        setBase({ id: set.id, fields: fieldsFrom(set) });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // Once per link: later changes are the teacher's.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [likeId]);

  // ── Reading the sentence ──────────────────────────────────────────────
  const interpret = useCallback(
    async (clean: string, purpose: "exam" | "homework"): Promise<Interpretation | null> => {
      const seq = ++readSeq.current;
      setReading(true);
      let data: Interpretation | null = null;
      try {
        data = await Promise.race([
          api.interpretExam(clean, lang, purpose),
          // Longer than the API's own wait on the model (8 s), so its reply
          // with the sentence's plain numbers still arrives.
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 11000)),
        ]);
      } catch {
        data = null;
      }
      if (seq === readSeq.current) {
        setRead({ text: clean, data });
        setReading(false);
      }
      return data;
    },
    [lang],
  );

  const clean = text.replace(/\s+/g, " ").trim();
  useEffect(() => {
    if (listening || clean.length < 2 || read?.text === clean) return;
    const timer = setTimeout(() => void interpret(clean, urlPurpose), READ_DELAY);
    return () => clearTimeout(timer);
  }, [clean, read?.text, interpret, urlPurpose, listening]);

  // One clock for the rotating examples and the progress steps.
  const ticking = (!clean && !job) || job?.status === "processing";
  useEffect(() => {
    if (!ticking) return;
    const timer = setInterval(() => setTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ticking]);
  const [mountedAt] = useState(() => Date.now());

  // Grow the box with what is written in it.
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight + 2, 320)}px`;
  }, [text, job]);

  /**
   * Everything the page shows and submits, from the layers. A pure read of
   * state, so the submit can run it again on a fresher reading.
   */
  function derive(r: { text: string; data: Interpretation | null } | null) {
    const current = clean && r ? r : null;
    let data = current?.data ?? null;
    // Unreachable interpreter: the sentence as topic and instructions, and a
    // model test found by name on this side.
    if (current && !data) {
      const named = tests?.length ? mentionedTest(current.text, tests) : null;
      data = {
        understood: false, subject: null, exam: null, exam_subject: null, grade: null, topic: null, total: null,
        counts: null, difficulty: null, assessment_type: null, purpose: null, language: null, sentence_language: null,
        variants: null, reference_set_ids: named ? [named.id] : [], references: named ? [{ id: named.id, title: named.title }] : [],
        instructions: null, needs: null,
      };
    }
    const fallback = current && data && !data.understood ? fallbackRead(current.text) : null;

    const readFields: Partial<Fields> = data
      ? {
          subject: data.exam ? EXAM_PREFIX + data.exam : data.course ? OTHER : data.subject ? t(data.subject as MessageKey) : undefined,
          customSubject: !data.exam && data.course ? data.course : undefined,
          examSubject: data.exam && data.exam_subject ? (data.exam_subject as MessageKey) : undefined,
          grade: data.grade ?? undefined,
          topic: data.topic ?? fallback?.topic,
          instructions: data.instructions ?? fallback?.instructions,
          total: data.total ?? undefined,
          counts: data.counts ?? undefined,
          difficulty: data.difficulty ?? undefined,
          assessType: data.assessment_type ?? undefined,
          langChoice: data.language ?? undefined,
          variants: data.variants ?? undefined,
          sector: data.sector && SECTORS.includes(data.sector as (typeof SECTORS)[number]) ? data.sector : undefined,
        }
      : {};

    const readRefs = (data?.references ?? []).filter((x) => !droppedRefs.includes(x.id));
    const refs: Ref[] = [];
    for (const x of [...handRefs, ...readRefs]) {
      if (refs.length < MAX_REFS && !refs.some((y) => y.id === x.id)) refs.push(x);
    }
    const baseFields = base && base.id === refs[0]?.id ? base.fields : {};

    const purpose: "exam" | "homework" = urlPurpose === "homework" || data?.purpose === "homework" ? "homework" : "exam";
    const defaults: Fields = {
      subject: "", customSubject: "", examSubject: "", grade: "", topic: "",
      assessType: purpose === "homework" ? "homework" : "formative",
      difficulty: "medium",
      total: purpose === "homework" ? 8 : 12,
      counts: null, bloom: null, langChoice: AUTO, customLang: "", instructions: "", variants: 1, sector: "",
    };
    const f = layered(defaults, baseFields, readFields, manual);

    const exam = f.subject.startsWith(EXAM_PREFIX) ? EXAMS.find((e) => EXAM_PREFIX + e.slug === f.subject) ?? null : null;
    const examSubject: MessageKey | "" = exam
      ? exam.subjects?.includes(f.examSubject as MessageKey) ? f.examSubject : exam.subjects?.[0] ?? ""
      : "";
    const subjectValue = exam ? (examSubject ? t(examSubject) : "") : (f.subject === OTHER ? f.customSubject : f.subject).trim();
    const subjectKey = exam ? examSubject || null : SUBJECT_KEYS.find((k) => t(k) === f.subject) ?? null;

    const hasMaterial = files.length > 0 || selectedIds.length > 0;
    // The sector ("rus bölməsi") sets the default language and, for
    // Azərbaycan dili, the state-language programme. The language the API
    // derived from the sentence's sector gives way when the sector is
    // changed by hand; a language the teacher asked for never does.
    const sector = f.sector;
    const readLang =
      manual.sector !== undefined && readFields.langChoice === subjectLanguage(data?.subject ?? null, data?.sector)
        ? undefined
        : readFields.langChoice;
    const langChoice =
      manual.langChoice ??
      readLang ??
      exam?.language ??
      baseFields.langChoice ??
      defaultLanguage({ subjectKey, hasMaterial, sentenceLanguage: data?.sentence_language ?? null, uiLang: lang, sector });
    const customLang = manual.customLang ?? baseFields.customLang ?? "";
    const language = (langChoice === OTHER ? customLang : langChoice).trim();

    const totalNum = f.total === "" ? 0 : f.total;
    const source = manual.counts !== undefined ? manual.counts : readFields.counts ?? baseFields.counts ?? null;
    const mixSet = source !== null && totalOfMix(source) > 0;
    const counts: Mix =
      manual.counts !== undefined && manual.counts !== null
        ? manual.counts
        : mixSet && source
          ? totalNum > 0 && totalOfMix(source) !== totalNum ? resizeMix(source, totalNum) : source
          : proposeBalance(f.assessType, f.difficulty, totalNum).counts;
    const bloom = f.bloom ?? proposeBalance(f.assessType, f.difficulty, totalNum).bloom;
    const effectiveTotal = totalOf(counts);

    const hasSomething = f.topic.trim() !== "" || hasMaterial || refs.length > 0 || !!exam;
    const needs = !hasSomething ? (data?.needs ?? (current ? t("nb_ask_topic") : null)) : null;

    return {
      ...f, exam, examSubject, subjectValue, subjectKey, langChoice, customLang, language, counts, bloom,
      effectiveTotal, mixSet, refs, purpose, needs, hasSomething, understood: !!data?.understood,
      variantCount: f.variants === "" ? 1 : f.variants, data,
    };
  }

  const d = derive(read);
  const { exam, subjectValue, counts, bloom, effectiveTotal, refs, purpose } = d;
  // Shown (and sent) only while it still fits the subject and grade.
  const curriculum = !exam && subjectValue && Number(d.grade) ? curriculumInfo : null;
  const set = (patch: Partial<Fields>) => setManual((m) => ({ ...m, ...patch }));

  // The model test's settings, once per first reference.
  const firstRef = refs[0]?.id ?? 0;
  useEffect(() => {
    if (!firstRef || base?.id === firstRef) return;
    let cancelled = false;
    api
      .getSet(firstRef)
      .then((s) => !cancelled && setBase({ id: firstRef, fields: fieldsFrom(s) }))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [firstRef, base?.id, fieldsFrom]);

  // Is there an official textbook for this subject + grade? (national curriculum)
  useEffect(() => {
    const gradeNum = Number(d.grade);
    // An exam has no grade and brings its own format, so no textbook.
    if (exam || !subjectValue || !gradeNum) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .curriculumLookup(subjectValue, gradeNum, NATIONAL_CURRICULUM)
        .then((r) => !cancelled && setCurriculumInfo(r))
        .catch(() => !cancelled && setCurriculumInfo(null));
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [subjectValue, d.grade, exam]);

  // Poll the set like the rest of the app does, then open it.
  useEffect(() => {
    if (!job || job.status !== "processing") return;
    const timer = setInterval(() => {
      api
        .getSet(job.id)
        .then((s) => {
          if (s.status === "completed") {
            setJob((j) => (j ? { ...j, status: "completed" } : j));
            refresh();
            router.push(`/sets/${job.id}`);
          } else if (s.status === "failed") {
            setJob((j) => (j ? { ...j, status: "failed", error: s.error_message } : j));
            refresh();
          } else if (s.progress) {
            const progress = s.progress;
            setJob((j) =>
              j && j.status === "processing" && JSON.stringify(j.progress) !== JSON.stringify(progress) ? { ...j, progress } : j,
            );
          }
        })
        .catch(() => {});
    }, 2000);
    return () => clearInterval(timer);
  }, [job, refresh, router]);

  // ── Actions ───────────────────────────────────────────────────────────
  function pickSubject(value: string) {
    const picked = EXAMS.find((e) => EXAM_PREFIX + e.slug === value);
    set({ subject: value, examSubject: picked?.subjects?.[0] ?? "" });
  }

  function addRef(id: number, title: string) {
    if (refs.some((r) => r.id === id) || refs.length >= MAX_REFS) return;
    setHandRefs((h) => [...h, { id, title }]);
    setDroppedRefs((dr) => dr.filter((x) => x !== id));
  }

  function removeRef(id: number) {
    setHandRefs((h) => h.filter((r) => r.id !== id));
    setDroppedRefs((dr) => [...dr, id]);
  }

  function setCount(type: QuestionType, n: number) {
    const next = { ...counts, [type]: Math.max(0, Math.min(50, n)) };
    set({ counts: next, total: totalOfMix(next) });
  }

  function setTotal(n: number | "") {
    set({ total: n, counts: manual.counts ? (n === "" ? manual.counts : resizeMix(manual.counts, n)) : manual.counts });
  }

  function pickFiles() {
    setSheet(null);
    fileRef.current?.click();
  }

  /** A quick start writes into the box, caret at the end, ready for more. */
  function fill(value: string) {
    setText(value);
    requestAnimationFrame(() => {
      const el = boxRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(value.length, value.length);
    });
  }

  async function generate(e?: React.FormEvent) {
    e?.preventDefault();
    if (submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      // A sentence not read yet (typed and sent at once) is read first, and
      // one whose reading failed is read once more.
      let r = read;
      if (clean && (read?.text !== clean || !read.data?.understood)) {
        r = { text: clean, data: await interpret(clean, urlPurpose) };
      }
      const s = derive(r);

      if (!s.hasSomething) {
        setAskNudge((n) => n + 1);
        boxRef.current?.focus();
        return;
      }
      if (s.effectiveTotal < 1) {
        setError(t("need_one_question"));
        return;
      }
      if (s.langChoice === OTHER && !s.customLang.trim()) {
        setError(t("specify_language"));
        setShowMore(true);
        return;
      }

      const variants = s.variantCount;
      const passageQs = Math.max(1, Math.min(passageCount, s.effectiveTotal || 1));
      const fd = new FormData();
      // No topic beside a model test: named after it, "(yeni)" once.
      const likeTitle = s.refs[0]
        ? s.refs[0].title.endsWith(t("like_title").replace("{title}", ""))
          ? s.refs[0].title
          : t("like_title").replace("{title}", s.refs[0].title)
        : "";
      const examTitle = s.exam ? [t(s.exam.key), s.examSubject ? t(s.examSubject) : ""].filter(Boolean).join(" · ") : "";
      fd.append("title", shortTitle(s.topic.trim() || likeTitle || examTitle || s.subjectValue || t("new_exam")));
      fd.append("purpose", s.purpose);
      fd.append("language", s.language);
      if (s.sector) fd.append("sector", s.sector);
      if (s.subjectValue) fd.append("subject", s.subjectValue);
      if (s.exam) {
        fd.append("exam", s.exam.slug);
      } else {
        if (s.grade) fd.append("grade", s.grade);
        fd.append("curriculum", NATIONAL_CURRICULUM);
      }
      fd.append("assessment_type", s.assessType);
      fd.append("difficulty", s.difficulty);
      for (const type of QUESTION_TYPES) {
        const n = s.counts[type] ?? 0;
        if (n > 0) fd.append(`counts[${type}]`, String(n));
      }
      for (const level of BLOOM_LEVELS) {
        const pct = s.bloom[level] ?? 0;
        if (pct > 0) fd.append(`bloom[${level}]`, String(pct));
      }
      fd.append("use_passage", usePassage ? "1" : "0");
      if (usePassage) {
        if (passageText.trim()) fd.append("passage_text", passageText.trim());
        fd.append("passage_count", String(passageQs));
      }
      if (practicePct !== null) fd.append("practice_pct", String(practicePct));
      // On unless the teacher turned it off; the job grounds only where a textbook exists.
      fd.append("use_curriculum", useCurriculum ? "1" : "0");
      if (s.instructions.trim()) fd.append("instructions", s.instructions.trim().slice(0, 5000));
      fd.append("num_variants", String(variants));
      files.forEach((f) => fd.append("files[]", f));
      selectedIds.forEach((id) => fd.append("document_ids[]", String(id)));
      s.refs.forEach((x) => fd.append("reference_set_ids[]", String(x.id)));

      const res = await api.createSet(fd);
      await refresh();
      if (res.variants.length > 1) {
        // Several variants: the list shows them all as they finish.
        router.push(s.purpose === "homework" ? "/homework" : "/exams");
        return;
      }
      setJob({ id: res.variants[0].id, started: Date.now(), questions: s.effectiveTotal, status: "processing" });
      setTick(Date.now());
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        setError(Object.values(err.errors).flat().join(" "));
      } else {
        setError(err instanceof ApiError ? err.message : t("nb_net_error"));
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function retry() {
    if (!job) return;
    setError(null);
    try {
      await api.retrySet(job.id);
      await refresh();
      setJob({ ...job, status: "processing", started: Date.now(), error: null });
      setTick(Date.now());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t("nb_net_error"));
    }
  }

  // ── Labels ────────────────────────────────────────────────────────────
  const typeLabel = (type: QuestionType) => t(`qt_${type}` as MessageKey);
  const bloomLabel = (level: BloomLevel) => t(`bloom_${level}` as MessageKey);
  const languageLabel = (value: string) =>
    value === AUTO
      ? t("nb_lang_auto")
      : EXAM_LANGUAGES.some((l) => l.value === value)
        ? t(`nb_in_${value.toLowerCase()}` as MessageKey)
        : value === OTHER
          ? d.customLang || t("other_lang")
          : value;
  const mixLabel = QUESTION_TYPES.filter((type) => (counts[type] ?? 0) > 0)
    .map((type) => `${counts[type]} ${t(`nb_t_${type}` as MessageKey)}`)
    .join(" + ");
  const variants = d.variantCount;
  const cost = Math.max(1, effectiveTotal) * variants;
  // Nothing is charged during the free-usage period, so nothing can be short.
  const notEnough = FEATURES.credits && (user?.credits ?? 0) < cost;
  const hasAttachments = files.length > 0 || selectedIds.length > 0 || refs.length > 0;
  const showChips = clean !== "" || hasAttachments;
  // The model did not read the sentence: only its plain numbers were kept.
  const readFailed = !!clean && !reading && read?.text === clean && !read.data?.understood;
  const defaultAssess: AssessmentType = purpose === "homework" ? "homework" : "formative";
  const elapsed = tick ? tick - mountedAt : 0;
  const placeholder = refs.length
    ? t("nb_ph_like")
    : files.length || selectedIds.length
      ? t("nb_ph_files")
      : t(PLACEHOLDERS[rotatingIndex(elapsed, PLACEHOLDERS.length)]);
  const quickTopics = useMemo(() => recentTopics(tests ?? []), [tests]);
  const suggested =
    refs.length === 0 && tests?.length && d.instructions.trim() ? mentionedTest(d.instructions, tests) : null;
  const shownTests = (tests ?? []).filter((x) => {
    const q = norm(refQuery);
    return !q || norm(`${x.title} ${x.subject ?? ""}`).includes(q);
  });

  // ── Shared controls (chip sheets and the full settings use the same ones) ─
  const subjectControl = (
    <div className="space-y-3">
      <Select value={d.subject} onChange={(e) => pickSubject(e.target.value)} aria-label={t("subject")}>
        <option value="">{t("subject_optional")}</option>
        <optgroup label={t("subjects_group")}>
          {SUBJECT_KEYS.map((key) => (
            <option key={key} value={t(key)}>
              {t(key)}
            </option>
          ))}
          <option value={OTHER}>{t("other_subject")}</option>
        </optgroup>
        <optgroup label={t("exams_group")}>
          {EXAMS.map((e) => (
            <option key={e.slug} value={EXAM_PREFIX + e.slug}>
              {t(e.key)}
            </option>
          ))}
        </optgroup>
      </Select>
      {d.subject === OTHER && (
        <Input
          type="text"
          value={d.customSubject}
          onChange={(e) => set({ customSubject: e.target.value })}
          placeholder={t("subject")}
        />
      )}
      {exam?.subjects && (
        <Field label={t("exam_subject")}>
          <Select value={d.examSubject} onChange={(e) => set({ examSubject: e.target.value as MessageKey })}>
            {exam.subjects.map((key) => (
              <option key={key} value={key}>
                {t(key)}
              </option>
            ))}
          </Select>
        </Field>
      )}
    </div>
  );

  const gradeSelect = (
    <Select value={d.grade} onChange={(e) => set({ grade: e.target.value })}>
      <option value="">–</option>
      {Array.from({ length: 11 }, (_, i) => String(i + 1)).map((g) => (
        <option key={g} value={g}>
          {g}
        </option>
      ))}
      <option value="university">{t("grade_university")}</option>
    </Select>
  );

  const gradeButtons = (
    <div className="grid grid-cols-4 gap-2">
      {[...Array.from({ length: 11 }, (_, i) => String(i + 1)), "university", ""].map((g) => {
        const active = d.grade === g;
        return (
          <button
            key={g || "none"}
            type="button"
            onClick={() => {
              set({ grade: g });
              setSheet(null);
            }}
            className={`rounded-[var(--radius-control)] border px-2 py-2.5 text-base font-medium transition-colors ${
              g === "university" ? "col-span-2" : ""
            } ${active ? "border-brand-600 bg-brand-600 text-white" : "border-line text-ink-secondary hover:border-brand-300"}`}
          >
            {g === "university" ? t("grade_university") : g || "–"}
          </button>
        );
      })}
    </div>
  );

  const typeMix = (wide: boolean) => (
    <div className={`grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 ${wide ? "lg:grid-cols-3" : ""}`}>
      {QUESTION_TYPES.map((type) => (
        <label key={type} title={typeLabel(type)} className="flex items-center justify-between gap-2 rounded border border-line px-2 py-1.5 text-sm">
          <span className="flex min-w-0 items-center gap-1.5 text-ink-secondary">
            <span className={`h-2 w-2 shrink-0 rounded-full ${TYPE_COLORS[type]}`} />
            <span className="truncate">{typeLabel(type)}</span>
          </span>
          <CountInput
            min={0}
            max={50}
            value={counts[type] ?? 0}
            onChange={(n) => setCount(type, n === "" ? 0 : n)}
            className="w-12 shrink-0 rounded border border-line px-1.5 py-1 text-right text-base outline-none focus:border-brand-500 sm:text-sm"
          />
        </label>
      ))}
    </div>
  );

  const purposeChips = (
    <Chips
      options={PURPOSES.map((p) => ({ id: p, label: t(`ap_${p}` as MessageKey) }))}
      value={d.assessType}
      onChange={(v) => set({ assessType: v, counts: null, bloom: null })}
    />
  );

  const difficultyChips = (
    <Chips
      options={DIFFICULTIES.map((x) => ({ id: x, label: t(`diff_${x}` as MessageKey) }))}
      value={d.difficulty}
      onChange={(v) => set({ difficulty: v, bloom: null })}
    />
  );

  const languageControl = (
    <>
      <Select value={d.langChoice} onChange={(e) => set({ langChoice: e.target.value })} aria-label={t("test_language")}>
        <option value={AUTO}>{t("auto_detect")}</option>
        {EXAM_LANGUAGES.map((l) => (
          <option key={l.value} value={l.value}>
            {t(l.key)}
          </option>
        ))}
        <option value={OTHER}>{t("other_lang")}</option>
      </Select>
      {d.langChoice === OTHER && (
        <Input
          type="text"
          value={d.customLang}
          onChange={(e) => set({ customLang: e.target.value })}
          placeholder={t("specify_language")}
          className="mt-2"
        />
      )}
    </>
  );

  const testPicker = (
    <div>
      {(tests?.length ?? 0) > 6 && (
        <div className="relative mb-2">
          <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-muted" />
          <Input
            type="search"
            value={refQuery}
            onChange={(e) => setRefQuery(e.target.value)}
            placeholder={t("like_search")}
            className="pl-8"
          />
        </div>
      )}
      <div className="max-h-72 space-y-0.5 overflow-y-auto">
        {shownTests.map((x) => {
          const checked = refs.some((r) => r.id === x.id);
          const full = !checked && refs.length >= MAX_REFS;
          return (
            <label
              key={x.id}
              className={`flex items-center gap-2 rounded px-2 py-2 text-sm transition-colors ${
                full ? "opacity-50" : "hover:bg-surface-subtle"
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                disabled={full}
                onChange={(e) => (e.target.checked ? addRef(x.id, x.title) : removeRef(x.id))}
                className="h-4 w-4 shrink-0 accent-brand-600"
              />
              <span className="min-w-0">
                <span className="block truncate text-ink-secondary">{x.title}</span>
                <span className="block truncate text-xs text-ink-muted">
                  {[x.subject, t("bank_n_questions").replace("{n}", String(x.questions_count))].filter(Boolean).join(" · ")}
                </span>
              </span>
            </label>
          );
        })}
        {tests?.length === 0 && <p className="px-2 py-2 text-sm text-ink-muted">{t("like_none")}</p>}
      </div>
      {refs.length >= MAX_REFS && <p className="mt-1 px-2 text-xs text-ink-muted">{t("like_max")}</p>}
    </div>
  );

  const materialPicker = (
    <div className="max-h-72 space-y-1 overflow-y-auto">
      {resources.map((r) => (
        <label key={r.id} className="flex items-center gap-2 rounded px-2 py-2 text-sm transition-colors hover:bg-surface-subtle">
          <input
            type="checkbox"
            checked={selectedIds.includes(r.id)}
            onChange={(e) =>
              setSelectedIds((prev) => (e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id)))
            }
            className="h-4 w-4 shrink-0 accent-brand-600"
          />
          <span className="truncate text-ink-secondary">{r.title || r.original_name}</span>
          {r.is_global && <span className="rounded bg-warning-bg px-1 text-xs text-warning">shared</span>}
        </label>
      ))}
    </div>
  );

  // ── Progress view ─────────────────────────────────────────────────────
  if (job) {
    // The server's real progress when it reports one; otherwise the timer guesses the step.
    const live = job.status === "processing" ? (job.progress ?? null) : null;
    const elapsedMs = Math.max(0, tick - job.started);
    const stage = job.status === "completed" ? 3 : live ? liveStage(live) : progressStage(elapsedMs, job.questions);
    const fraction = job.status === "completed" ? 1 : live ? progressFraction(live) : null;
    const left = live ? secondsLeft(live, elapsedMs) : null;
    const detail = !live
      ? null
      : live.stage === "write" && live.total > 0
        ? t("nb_prog_written").replace("{done}", String(live.done)).replace("{total}", String(live.total))
        : live.stage === "pictures"
          ? t("nb_prog_pictures")
          : live.stage === "check"
            ? t("nb_prog_checking")
            : t("nb_prog_planning");
    return (
      <FadeIn className="mx-auto max-w-xl px-4 py-10">
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
          {job.status === "failed" ? t("nb_failed") : t(purpose === "homework" ? "nb_progress_title_hw" : "nb_progress_title")}
        </h1>
        <p className="mt-1 line-clamp-2 text-sm text-ink-muted">{d.topic || clean || refs[0]?.title}</p>

        {job.status === "failed" ? (
          <Card className="mt-6 space-y-3">
            {job.error && <p className="text-sm text-ink-secondary">{job.error}</p>}
            <p className="text-sm text-ink-muted">{t("credits_refunded")}</p>
            {error && <p className="text-sm text-danger">{error}</p>}
            <div className="flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={retry}>
                {t("nb_try_again")}
              </Button>
              <button type="button" onClick={() => setJob(null)} className="text-sm font-medium text-brand-600 hover:underline">
                {t("nb_start_over")}
              </button>
            </div>
          </Card>
        ) : (
          <Card className="mt-6">
            <ol className="space-y-4" aria-live="polite">
              {STAGES.map((key, i) => {
                const done = i < stage;
                const now = i === stage;
                return (
                  <li key={key} className="flex items-center gap-3">
                    <span
                      className={`grid h-8 w-8 shrink-0 place-items-center rounded-full transition-colors ${
                        done ? "bg-success text-white" : now ? "bg-brand-50 text-brand-600" : "bg-surface-subtle text-ink-muted"
                      }`}
                    >
                      {done ? <Check size={16} /> : now ? <Loader2 size={16} className="animate-spin" /> : i + 1}
                    </span>
                    <span className={`text-base ${now ? "font-semibold text-ink" : done ? "text-ink-secondary" : "text-ink-muted"}`}>
                      {t(key)}
                      {now && <span className="ml-0.5 inline-block animate-pulse">…</span>}
                    </span>
                  </li>
                );
              })}
            </ol>
            {fraction !== null && (
              <div className="mt-6">
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(fraction * 100)}
                  aria-valuetext={detail ?? undefined}
                  className="h-2.5 overflow-hidden rounded-full bg-surface-subtle"
                >
                  <div
                    className="h-full rounded-full bg-brand-600 transition-[width] duration-700 ease-out"
                    style={{ width: `${Math.round(fraction * 100)}%` }}
                  />
                </div>
                {live && (
                  <div className="mt-2 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
                    <span className="font-medium text-ink">{detail}</span>
                    <span className="tabular-nums text-ink-muted">
                      {left !== null ? t("nb_prog_left").replace("{s}", String(left)) : t("nb_prog_usual")}
                    </span>
                  </div>
                )}
              </div>
            )}
            <p className="mt-5 text-sm text-ink-muted">
              {job.status === "completed" ? t("nb_progress_ready") : live ? t("nb_prog_leave") : t("nb_progress_note")}
            </p>
          </Card>
        )}
      </FadeIn>
    );
  }

  // ── The page ──────────────────────────────────────────────────────────
  const chip = (label: string, onClick: () => void, opts: { muted?: boolean; key?: string } = {}) => (
    <button
      key={opts.key ?? label}
      type="button"
      onClick={onClick}
      className={`inline-flex max-w-full items-center rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
        opts.muted
          ? "border-dashed border-line-strong text-ink-muted hover:border-brand-300 hover:text-ink"
          : "border-line bg-surface-subtle text-ink hover:border-brand-300"
      }`}
    >
      <span className="truncate">{label}</span>
    </button>
  );

  return (
    <FadeIn className="mx-auto max-w-2xl px-4 pb-6 pt-6 sm:pt-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
        {t(urlPurpose === "homework" ? "nb_title_hw" : "nb_title")}
      </h1>
      {/* What to tell the AI: ticks as the sentence is read; a tap adds a starter. */}
      <BoxHint
        ticks={hintTicks(d.data, refs.length > 0)}
        figure={figureTick(d.data)}
        hasText={clean !== ""}
        onAdd={(starter) => fill(withStarter(text, starter))}
      />

      <form id="new-exam-form" onSubmit={generate} className="mt-4">
        {/* ① The box */}
        <div className="rounded-[var(--radius-card)] border border-line-strong bg-surface shadow-card transition-colors focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
          <label htmlFor="one-box" className="sr-only">
            {t("nb_box_label")}
          </label>
          <textarea
            id="one-box"
            ref={boxRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void generate();
            }}
            rows={3}
            maxLength={2000}
            placeholder={placeholder}
            className="block w-full resize-none rounded-t-[var(--radius-card)] bg-transparent px-4 pb-2 pt-4 text-base leading-relaxed text-ink outline-none placeholder:text-ink-muted"
          />

          {/* What is attached: files, materials. */}
          {(files.length > 0 || selectedIds.length > 0) && (
            <div className="flex flex-wrap gap-1.5 px-3 pb-1">
              {files.map((f, i) => (
                <span key={`${f.name}-${i}`} className="inline-flex max-w-full items-center gap-1 rounded-full bg-surface-subtle py-1 pl-2.5 pr-1 text-xs text-ink-secondary">
                  <FileText size={12} className="shrink-0 text-ink-muted" />
                  <span className="truncate">{f.name}</span>
                  <button
                    type="button"
                    onClick={() => setFiles(files.filter((_, idx) => idx !== i))}
                    aria-label={`${t("nb_remove")}: ${f.name}`}
                    className="grid h-6 w-6 shrink-0 place-items-center rounded-full hover:bg-surface"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
              {resources
                .filter((r) => selectedIds.includes(r.id))
                .map((r) => (
                  <span key={r.id} className="inline-flex max-w-full items-center gap-1 rounded-full bg-surface-subtle py-1 pl-2.5 pr-1 text-xs text-ink-secondary">
                    <BookOpen size={12} className="shrink-0 text-ink-muted" />
                    <span className="truncate">{r.title || r.original_name}</span>
                    <button
                      type="button"
                      onClick={() => setSelectedIds((prev) => prev.filter((id) => id !== r.id))}
                      aria-label={`${t("nb_remove")}: ${r.title || r.original_name}`}
                      className="grid h-6 w-6 shrink-0 place-items-center rounded-full hover:bg-surface"
                    >
                      <X size={12} />
                    </button>
                  </span>
                ))}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 px-2 pb-2">
            <button
              type="button"
              onClick={() => setSheet("attach")}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] px-2.5 py-2 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle hover:text-ink"
            >
              <Paperclip size={16} /> {t("nb_attach")}
            </button>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept={FILE_TYPES}
              className="hidden"
              onChange={(e) => {
                const picked = Array.from(e.target.files ?? []);
                if (picked.length) setFiles((prev) => [...prev, ...picked]);
                e.target.value = "";
              }}
            />
            {/* Spoken words join what is already typed; no focus, so a phone's
                keyboard does not jump up over the result. */}
            <VoiceButton
              onStart={() => {
                voiceBase.current = text.trimEnd();
                setListening(true);
              }}
              onText={(said) => setText(voiceBase.current ? `${voiceBase.current} ${said}` : said)}
              onEnd={() => setListening(false)}
            />
          </div>
        </div>

        {/* Quick starts: one tap fills the box (or picks the model test). */}
        {!clean && !hasAttachments && (
          <div className="mt-3 flex flex-wrap gap-2">
            {(tests?.length ?? 0) > 0 && tests && (
              <button
                type="button"
                onClick={() => {
                  addRef(tests[0].id, tests[0].title);
                  fill("");
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink-secondary transition-colors hover:border-brand-300 hover:text-ink"
              >
                <History size={14} className="text-brand-600" /> {t("nb_quick_like_last")}
              </button>
            )}
            {urlPurpose !== "homework" && (
              <button
                type="button"
                onClick={() => fill(t("nb_quick_homework_text"))}
                className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink-secondary transition-colors hover:border-brand-300 hover:text-ink"
              >
                {t("nb_quick_homework")}
              </button>
            )}
            <button
              type="button"
              onClick={() => fill(t("nb_quick_prep_text"))}
              className="rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink-secondary transition-colors hover:border-brand-300 hover:text-ink"
            >
              {t("nb_quick_prep")}
            </button>
            {quickTopics.map((title) => (
              <button
                key={title}
                type="button"
                onClick={() => fill(`${title}, `)}
                className="max-w-full truncate rounded-full border border-line bg-surface px-3 py-1.5 text-sm text-ink-secondary transition-colors hover:border-brand-300 hover:text-ink"
              >
                {t("nb_quick_again").replace("{title}", title)}
              </button>
            ))}
          </div>
        )}

        {/* ② What was understood — each chip opens its own small control. */}
        {showChips && (
          <div className="mt-3" aria-live="polite">
            <div className="flex items-center gap-2 text-xs font-medium text-ink-muted">
              <span>{t("nb_understood")}</span>
              {reading && (
                <span className="inline-flex items-center gap-1 text-brand-600">
                  <Loader2 size={12} className="animate-spin" /> {t("nb_reading")}
                </span>
              )}
            </div>
            <div className={`mt-1.5 flex flex-wrap gap-1.5 transition-opacity ${reading ? "opacity-70" : ""}`}>
              {exam
                ? chip([t(exam.key), d.examSubject ? t(d.examSubject) : ""].filter(Boolean).join(" · "), () => setSheet("subject"), { key: "subject" })
                : chip(subjectValue || t("nb_add_subject"), () => setSheet("subject"), { muted: !subjectValue, key: "subject" })}
              {!exam &&
                !(d.subject === OTHER && !d.grade) &&
                chip(
                  // The sector, when the sentence names one, rides on the grade: "5-ci sinif · Rus bölməsi".
                  [d.grade ? gradeLabel(lang, d.grade, t("grade_university")) : t("nb_add_grade"), d.sector ? t(`sector_${d.sector}` as MessageKey) : ""]
                    .filter(Boolean)
                    .join(" · "),
                  () => setSheet("grade"),
                  { muted: !d.grade, key: "grade" },
                )}
              {chip(t("nb_n_questions").replace("{n}", String(effectiveTotal)), () => setSheet("count"), { key: "count" })}
              {d.mixSet && mixLabel && chip(mixLabel, () => setSheet("count"), { key: "mix" })}
              {chip(t(`diff_${d.difficulty}` as MessageKey), () => setSheet("difficulty"), { key: "difficulty" })}
              {d.assessType !== defaultAssess && chip(t(`ap_${d.assessType}` as MessageKey), () => setSheet("purpose"), { key: "purpose" })}
              {chip(languageLabel(d.langChoice), () => setSheet("lang"), { key: "lang" })}
              {refs.map((r) => chip(t("nb_like_chip").replace("{title}", r.title), () => setSheet("tests"), { key: `ref-${r.id}` }))}
              {variants > 1 &&
                chip(t("nb_variants_each").replace("{n}", String(variants)).replace("{q}", String(effectiveTotal)), () => setSheet("variants"), {
                  key: "variants",
                })}
            </div>
            {readFailed ? (
              <p className="mt-1.5 text-xs font-medium text-amber-700">{t("nb_read_failed")}</p>
            ) : (
              <p className="mt-1.5 text-xs text-ink-muted">{t("nb_chip_hint")}</p>
            )}
          </div>
        )}

        {/* ③ At most one question, answered by writing more. */}
        {d.needs && clean && !reading && (
          <button
            key={askNudge}
            type="button"
            onClick={() => {
              const value = clean.endsWith(",") ? `${clean} ` : `${clean}, `;
              fill(value);
            }}
            className={`mt-3 block w-full rounded-[var(--radius-control)] border border-warning/30 bg-warning-bg px-3 py-2.5 text-left ${
              askNudge ? "animate-[pulse_0.6s_ease-in-out_2]" : ""
            }`}
          >
            <span className="block text-base font-medium text-ink">{d.needs}</span>
            <span className="block text-xs text-ink-muted">{t("nb_ask_hint")}</span>
          </button>
        )}

        {error && <div className="mt-3 rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}

        {/* ④ Everything else, unchanged in what it can do. */}
        <button
          type="button"
          onClick={() => setShowMore((s) => !s)}
          aria-expanded={showMore}
          className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-ink-muted transition-colors hover:text-ink"
        >
          {showMore ? t("nb_less") : t("nb_more")}
          <ChevronRight size={15} className={`transition-transform ${showMore ? "rotate-90" : ""}`} />
        </button>

        {showMore && (
          <div className="mt-3 space-y-5">
            <Card className="space-y-4">
              <h2 className="text-sm font-semibold text-ink">{t("step_what")}</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                <Field label={t("subject")}>
                  <div className="mt-1">{subjectControl}</div>
                </Field>
                {!exam && <Field label={t("grade")}>{gradeSelect}</Field>}
              </div>

              <Field label={t("topic_label")} hint={t("topic_hint")}>
                <Input
                  type="text"
                  value={d.topic}
                  onChange={(e) => set({ topic: e.target.value })}
                  placeholder={t(refs.length ? "like_topic_ph" : exam ? (exam.language ? "topic_ph_exam_intl" : "topic_ph_exam_local") : "topic_ph")}
                  className="text-base sm:text-sm"
                />
              </Field>

              {/* "Like my earlier test": chips of the chosen ones, and the picker. */}
              {(refs.length > 0 || (tests?.length ?? 0) > 0) && (
                <div className="-mt-1 space-y-2">
                  {refs.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-medium text-ink-secondary">{t("like_label")}:</span>
                      {refs.map((r) => (
                        <span
                          key={r.id}
                          className="inline-flex max-w-full items-center gap-1 rounded-full bg-brand-50 py-1 pl-3 pr-1 text-sm font-medium text-brand-700"
                        >
                          <span className="truncate">{r.title}</span>
                          <button
                            type="button"
                            onClick={() => removeRef(r.id)}
                            aria-label={`${t("like_remove")}: ${r.title}`}
                            className="grid h-6 w-6 shrink-0 place-items-center rounded-full hover:bg-brand-100"
                          >
                            <X size={13} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  {refs.length > 0 && <p className="text-xs text-ink-muted">{t("like_hint")}</p>}
                  {refs.length < MAX_REFS && (tests?.length ?? 0) > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowRefs((s) => !s)}
                      aria-expanded={showRefs}
                      className="text-sm font-medium text-brand-600 hover:underline"
                    >
                      {t("like_add")}
                    </button>
                  )}
                  {showRefs && <div className="rounded-[var(--radius-control)] border border-line p-2">{testPicker}</div>}
                </div>
              )}

              {/* Official curriculum grounding — auto-detected for national curriculum */}
              {curriculum?.available && (
                <div className="flex items-start justify-between gap-3 rounded-[var(--radius-control)] border border-success/30 bg-success-bg px-3 py-2.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-sm font-medium text-success">
                      <BookCheck size={15} className="shrink-0" />
                      {t("curriculum_using").replace("{grade}", String(d.grade)).replace("{subject}", subjectValue)}
                    </div>
                    <div className="mt-0.5 truncate text-xs text-ink-muted">
                      {curriculum.topic_count} {t("curriculum_topics")}
                      {curriculum.sample_topics?.length ? ` · ${curriculum.sample_topics.slice(0, 2).join(", ")}…` : ""}
                    </div>
                  </div>
                  <Switch checked={useCurriculum} onChange={setUseCurriculum} />
                </div>
              )}

              {resources.length > 0 && (
                <div>
                  <div className="flex items-center justify-between">
                    <label className="block text-sm font-medium text-ink-secondary">{t("choose_resources")}</label>
                    <Link href="/resources" className="text-xs text-brand-600 hover:underline">
                      {t("manage")}
                    </Link>
                  </div>
                  <div className="mt-1 rounded-[var(--radius-control)] border border-line p-2">{materialPicker}</div>
                </div>
              )}

              <Field label={`${t("upload_material")} (${t("upload_material_formats")})`}>
                <FileInput multiple accept={FILE_TYPES} label={t("choose_files")} files={files} onFiles={setFiles} />
              </Field>
            </Card>

            <Card className="space-y-4">
              <h2 className="text-sm font-semibold text-ink">{t("step_goal")}</h2>
              <Field label={t("assess_purpose")}>{purposeChips}</Field>
              <div className="flex flex-wrap items-end gap-4">
                <div className="grow">
                  <Field label={t("difficulty")}>{difficultyChips}</Field>
                </div>
                <Field label={t("question_count")}>
                  <CountInput min={1} max={50} allowEmpty className={`${controlClasses} w-24 text-base sm:text-sm`} value={d.total} onChange={setTotal} />
                </Field>
              </div>

              {/* Balance preview */}
              {effectiveTotal > 0 && (
                <div className="rounded-[var(--radius-control)] border border-line bg-surface-subtle p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                      {t("balance_title")}
                      {d.mixSet && <span className="ml-1 normal-case">({t("balance_custom")})</span>}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAdvanced((s) => !s)}
                      className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
                    >
                      <Settings2 size={13} /> {t("customize")}
                    </button>
                  </div>
                  <div className="mt-2 flex h-2.5 w-full overflow-hidden rounded-full">
                    {QUESTION_TYPES.map((type) =>
                      (counts[type] ?? 0) > 0 ? (
                        <div key={type} className={TYPE_COLORS[type]} style={{ width: `${((counts[type] ?? 0) / effectiveTotal) * 100}%` }} />
                      ) : null,
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
                    {QUESTION_TYPES.map((type) =>
                      (counts[type] ?? 0) > 0 ? (
                        <span key={type} className="flex items-center gap-1 text-xs text-ink-secondary">
                          <span className={`h-2 w-2 rounded-full ${TYPE_COLORS[type]}`} />
                          {counts[type]} {typeLabel(type)}
                        </span>
                      ) : null,
                    )}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {BLOOM_LEVELS.map((level) =>
                      (bloom[level] ?? 0) > 0 ? (
                        <span key={level} className="rounded-full bg-surface px-2 py-0.5 text-[11px] text-ink-muted" title={t("bloom_hint")}>
                          {bloom[level]}% {bloomLabel(level)}
                        </span>
                      ) : null,
                    )}
                  </div>
                </div>
              )}

              {/* Instructions win over the balance (the API reads them into the mix). */}
              <Field label={`${t("extra_instructions")} (${t("optional")})`} hint={t("instructions_mix_hint")}>
                <Textarea
                  value={d.instructions}
                  onChange={(e) => set({ instructions: e.target.value })}
                  rows={3}
                  placeholder={t("instructions_ph")}
                  className="text-base sm:text-sm"
                />
                {suggested && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] bg-brand-50 px-3 py-2 text-sm text-brand-800">
                    <span className="min-w-0">{t("like_suggest").replace("{title}", suggested.title)}</span>
                    <Button type="button" size="sm" onClick={() => addRef(suggested.id, suggested.title)}>
                      {t("like_yes")}
                    </Button>
                  </div>
                )}
              </Field>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field label={t("num_variants")} hint={variants > 1 ? t("num_variants_hint") : undefined}>
                  <CountInput min={1} max={10} allowEmpty className={`${controlClasses} text-base sm:text-sm`} value={d.variants} onChange={(v) => set({ variants: v })} />
                </Field>
                <Field label={t("test_language")}>{languageControl}</Field>
              </div>

              <Field label={t("sector")}>
                <Select value={d.sector} onChange={(e) => set({ sector: e.target.value as Sector })} aria-label={t("sector")}>
                  <option value="">—</option>
                  {SECTORS.map((x) => (
                    <option key={x} value={x}>
                      {t(`sector_${x}` as MessageKey)}
                    </option>
                  ))}
                </Select>
              </Field>

              <div className="overflow-hidden rounded-[var(--radius-control)] border border-line">
                <button
                  type="button"
                  onClick={() => setShowAdvanced((s) => !s)}
                  aria-expanded={showAdvanced}
                  className={`flex w-full items-center justify-between px-3 py-2 text-sm font-medium text-ink-secondary transition-colors hover:bg-surface-subtle ${
                    showAdvanced ? "border-b border-line" : ""
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Settings2 size={15} /> {t("advanced")}
                  </span>
                  <ChevronDown size={15} className={`transition-transform ${showAdvanced ? "rotate-180" : ""}`} />
                </button>

                {showAdvanced && (
                  <div className="space-y-4 p-3">
                    <div>
                      <label className="block text-sm font-medium text-ink-secondary">{t("type_mix")}</label>
                      <div className="mt-2">{typeMix(true)}</div>
                    </div>

                    {/* Reading block. Off = nothing; on = the teacher may paste the
                        text and say how many questions hang off it. */}
                    <div className={`-m-2 rounded-lg p-2 transition-colors ${usePassage ? "bg-brand-50/70" : ""}`}>
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-medium text-ink-secondary">{t("use_passage")}</div>
                          <div className="text-xs text-ink-muted">{t("use_passage_hint")}</div>
                        </div>
                        <Switch checked={usePassage} onChange={setUsePassage} />
                      </div>
                      {usePassage && (
                        <div className="mt-3 space-y-3 rounded-lg border border-line bg-surface px-3 py-2.5">
                          <div>
                            <label htmlFor={passageTextId} className="block text-xs font-medium text-ink-secondary">
                              {t("passage_text_label")} <span className="font-normal text-ink-muted">({t("passage_optional")})</span>
                            </label>
                            <Textarea
                              id={passageTextId}
                              rows={4}
                              maxLength={PASSAGE_MAX}
                              value={passageText}
                              onChange={(e) => setPassageText(e.target.value)}
                              placeholder={t("passage_text_ph")}
                              className="resize-y text-base sm:text-sm"
                            />
                            {passageText.length > 0 && (
                              <p className={`mt-1 text-right text-xs ${passageText.length >= PASSAGE_MAX ? "text-danger" : "text-ink-muted"}`}>
                                {passageText.length} / {PASSAGE_MAX}
                              </p>
                            )}
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <label htmlFor={passageCountId} className="min-w-0">
                              <span className="block text-xs font-medium text-ink-secondary">{t("passage_count_label")}</span>
                              <span className="block text-xs text-ink-muted">{t("passage_count_hint")}</span>
                            </label>
                            <span className="flex shrink-0 items-center gap-1 text-sm text-ink-muted">
                              <CountInput
                                id={passageCountId}
                                min={1}
                                max={Math.max(1, effectiveTotal)}
                                value={Math.max(1, Math.min(passageCount, effectiveTotal || 1))}
                                onChange={(n) => setPassageCount(n === "" ? 1 : n)}
                                className="w-12 rounded border border-line px-1.5 py-0.5 text-right text-base text-ink outline-none focus:border-brand-500 sm:text-sm"
                              />
                              <span>/ {effectiveTotal}</span>
                            </span>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Theory vs practice: one slider, because two numbers that sum to 100 are one number. */}
                    <div className={`-m-2 rounded-lg p-2 transition-colors ${practicePct !== null ? "bg-brand-50/70" : ""}`}>
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-medium text-ink-secondary">{t("theory_practice")}</div>
                          <div className="text-xs text-ink-muted">{t("theory_practice_hint")}</div>
                        </div>
                        <Switch checked={practicePct !== null} onChange={(on) => setPracticePct(on ? 50 : null)} />
                      </div>
                      {practicePct !== null && (
                        <div className="mt-3 rounded-lg border border-line px-3 py-2.5">
                          <div className="flex items-center justify-between text-xs font-medium">
                            <span className="text-ink-secondary">
                              {t("theory_label")} {100 - practicePct}%
                            </span>
                            <span className="text-brand-700">
                              {t("practice_label")} {practicePct}%
                            </span>
                          </div>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={10}
                            value={practicePct}
                            onChange={(e) => setPracticePct(Number(e.target.value))}
                            aria-label={t("theory_practice")}
                            className="mt-2 w-full accent-brand-600"
                          />
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-ink-secondary">
                        {t("bloom_mix")} <span className="font-normal text-ink-muted">({t("bloom_hint")})</span>
                      </label>
                      <div className="mt-2 grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 lg:grid-cols-3">
                        {BLOOM_LEVELS.map((level) => (
                          <label key={level} title={bloomLabel(level)} className="flex items-center justify-between gap-2 rounded border border-line px-2 py-1.5 text-sm">
                            <span className="min-w-0 truncate text-ink-secondary">{bloomLabel(level)}</span>
                            <span className="flex shrink-0 items-center rounded border border-line pr-1 focus-within:border-brand-500">
                              <CountInput
                                min={0}
                                max={100}
                                value={bloom[level] ?? 0}
                                onChange={(n) => set({ bloom: { ...bloom, [level]: Math.max(0, Math.min(100, n === "" ? 0 : n)) } })}
                                className="w-11 rounded bg-transparent py-0.5 pl-0.5 text-right text-base outline-none sm:text-sm"
                              />
                              <span className="text-xs text-ink-muted">%</span>
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </Card>
          </div>
        )}

        {/* ⑤ The one next step. Sticks above the tab bar on phones while the
            settings are open, and rests in place under the box otherwise. */}
        <div className="sticky bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-20 -mx-4 mt-5 bg-gradient-to-t from-background via-background/95 to-background/0 px-4 pb-3 pt-3 lg:bottom-0">
          {FEATURES.credits && (
            <p className="mb-2 text-sm text-ink-secondary">
              {t("cost")}:{" "}
              <strong className="text-ink">
                {cost} {t("credits")}
              </strong>{" "}
              · {t("you_have")} {user?.credits ?? 0}
              {notEnough && <span className="ml-2 font-medium text-danger">{t("not_enough")}</span>}
            </p>
          )}
          <Button
            type="submit"
            size="lg"
            loading={submitting}
            disabled={notEnough || (!clean && !hasAttachments)}
            iconLeft={<Sparkles size={18} />}
            className="w-full py-3.5 text-lg sm:w-auto sm:min-w-64"
          >
            {t(purpose === "homework" ? "nb_go_hw" : "nb_go")}
          </Button>
        </div>
      </form>

      {/* ── Sheets: one small control each ─────────────────────────────── */}
      <Modal open={sheet === "attach"} onClose={() => setSheet(null)} title={t("nb_attach_title")} sheet>
        <div className="space-y-2">
          <AttachOption icon={<Upload size={18} />} label={t("nb_attach_file")} hint={t("upload_material_formats")} onClick={pickFiles} />
          {resources.length > 0 && (
            <AttachOption
              icon={<BookOpen size={18} />}
              label={t("nb_attach_material")}
              hint={t("nb_attach_material_hint")}
              onClick={() => setSheet("materials")}
            />
          )}
          {(tests?.length ?? 0) > 0 && (
            <AttachOption
              icon={<History size={18} />}
              label={t("nb_attach_test")}
              hint={t("nb_attach_test_hint")}
              onClick={() => setSheet("tests")}
            />
          )}
        </div>
      </Modal>

      <Modal open={sheet === "materials"} onClose={() => setSheet(null)} title={t("nb_attach_material")} sheet>
        {materialPicker}
        <SheetDone label={t("nb_done")} onClick={() => setSheet(null)} />
      </Modal>

      <Modal open={sheet === "tests"} onClose={() => setSheet(null)} title={t("nb_attach_test")} sheet>
        <p className="-mt-2 mb-3 text-sm text-ink-muted">{t("like_hint")}</p>
        {testPicker}
        <SheetDone label={t("nb_done")} onClick={() => setSheet(null)} />
      </Modal>

      <Modal open={sheet === "subject"} onClose={() => setSheet(null)} title={t("nb_edit_subject")} sheet>
        {subjectControl}
        <SheetDone label={t("nb_done")} onClick={() => setSheet(null)} />
      </Modal>

      <Modal open={sheet === "grade"} onClose={() => setSheet(null)} title={t("grade")} sheet>
        {gradeButtons}
      </Modal>

      <Modal open={sheet === "count"} onClose={() => setSheet(null)} title={t("nb_edit_count")} sheet>
        <CountInput
          min={1}
          max={50}
          allowEmpty
          aria-label={t("nb_edit_count")}
          className={`${controlClasses} w-28 text-center text-xl font-semibold`}
          value={d.total === "" ? "" : effectiveTotal}
          onChange={setTotal}
        />
        <div className="mt-4 flex items-center justify-between gap-2">
          <span className="text-sm font-medium text-ink-secondary">{t("nb_edit_mix")}</span>
          {d.mixSet && (
            <button type="button" onClick={() => set({ counts: null })} className="text-xs font-medium text-brand-600 hover:underline">
              {t("nb_auto")}
            </button>
          )}
        </div>
        {!d.mixSet && <p className="mt-1 text-xs text-ink-muted">{t("nb_mix_auto")}</p>}
        <div className="mt-2">{typeMix(false)}</div>
        <SheetDone label={t("nb_done")} onClick={() => setSheet(null)} />
      </Modal>

      <Modal open={sheet === "difficulty"} onClose={() => setSheet(null)} title={t("difficulty")} sheet>
        {difficultyChips}
        <SheetDone label={t("nb_done")} onClick={() => setSheet(null)} />
      </Modal>

      <Modal open={sheet === "purpose"} onClose={() => setSheet(null)} title={t("assess_purpose")} sheet>
        {purposeChips}
        <SheetDone label={t("nb_done")} onClick={() => setSheet(null)} />
      </Modal>

      <Modal open={sheet === "lang"} onClose={() => setSheet(null)} title={t("test_language")} sheet>
        {languageControl}
        <SheetDone label={t("nb_done")} onClick={() => setSheet(null)} />
      </Modal>

      <Modal open={sheet === "variants"} onClose={() => setSheet(null)} title={t("num_variants")} sheet>
        <CountInput min={1} max={10} allowEmpty className={`${controlClasses} w-28 text-center text-xl font-semibold`} value={d.variants} onChange={(v) => set({ variants: v })} />
        <p className="mt-1 text-xs text-ink-muted">{t("num_variants_hint")}</p>
        <SheetDone label={t("nb_done")} onClick={() => setSheet(null)} />
      </Modal>
    </FadeIn>
  );
}

function AttachOption({ icon, label, hint, onClick }: { icon: React.ReactNode; label: string; hint: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-[var(--radius-control)] border border-line px-3 py-3 text-left transition-colors hover:border-brand-300 hover:bg-surface-subtle"
    >
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">{icon}</span>
      <span className="min-w-0">
        <span className="block text-base font-medium text-ink">{label}</span>
        <span className="block text-xs text-ink-muted">{hint}</span>
      </span>
    </button>
  );
}

function SheetDone({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button size="lg" className="mt-5 w-full" onClick={onClick}>
      {label}
    </Button>
  );
}

export default function NewExamPage() {
  return (
    <RequireRole roles={["teacher"]}>
      <Suspense fallback={null}>
        <NewExam />
      </Suspense>
    </RequireRole>
  );
}
