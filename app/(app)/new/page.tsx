"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useId, useMemo, useState } from "react";
import { BookCheck, ChevronDown, Search, Settings2, X } from "lucide-react";
import { api, ApiError, type AssessmentType, type BankTest, type BloomLevel, type CurriculumLookup, type Difficulty, type QuestionSet, type QuestionType, type Resource } from "@/lib/api";
import { BLOOM_LEVELS, QUESTION_TYPES, proposeBalance, totalOf } from "@/lib/blueprint";
import { useAuth } from "@/lib/auth";
import { EXAM_LANGUAGES } from "@/lib/examLanguages";
import { labelsIn, useI18n, type MessageKey } from "@/lib/i18n";
import { RequireRole } from "@/components/RequireRole";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Chips } from "@/components/ui/Chips";
import { Field, Input, Select, Textarea, controlClasses } from "@/components/ui/Field";
import { CountInput } from "@/components/ui/CountInput";
import { FileInput } from "@/components/ui/FileInput";
import { Switch } from "@/components/ui/Switch";
import { FadeIn } from "@/components/ui/motion";
import { FEATURES } from "@/lib/features";

const AUTO = "auto";
/** Mirrors the `passage_text` max on the API, so the box stops where it stops. */
const PASSAGE_MAX = 5000;
const OTHER = "__other__";

const SUBJECT_KEYS: MessageKey[] = [
  "subj_math", "subj_azlang", "subj_azlit", "subj_english", "subj_russian",
  "subj_physics", "subj_chemistry", "subj_biology", "subj_history", "subj_geography",
  "subj_informatics", "subj_science",
];

/** School subjects are grounded in the national curriculum's textbooks. */
const NATIONAL_CURRICULUM = "Azerbaijani national curriculum";

/**
 * Standardized exams, offered as a second group in the Fənn dropdown. The slug
 * is the contract with the API's config/exams.php, which holds each exam's
 * format for the model. An exam with subjects asks which one in the place of
 * Sinif; `language` pre-sets the test language (still editable).
 */
const EXAM_PREFIX = "exam:";
const EXAMS: { slug: string; key: MessageKey; subjects?: MessageKey[]; language?: string }[] = [
  { slug: "buraxilis-9", key: "exam_buraxilis_9", subjects: ["subj_math", "subj_azlang", "subj_english"] },
  { slug: "buraxilis-11", key: "exam_buraxilis_11", subjects: ["subj_math", "subj_azlang", "subj_english"] },
  { slug: "qebul-1", key: "exam_qebul_1", subjects: ["subj_math", "subj_physics", "subj_chemistry", "subj_informatics"] },
  { slug: "qebul-2", key: "exam_qebul_2", subjects: ["subj_math", "subj_geography", "subj_history"] },
  { slug: "qebul-3", key: "exam_qebul_3", subjects: ["subj_azlang", "subj_history", "subj_azlit", "subj_geography"] },
  { slug: "qebul-4", key: "exam_qebul_4", subjects: ["subj_biology", "subj_chemistry", "subj_physics"] },
  {
    slug: "miq",
    key: "exam_miq",
    subjects: [
      "subj_math", "subj_azlang", "subj_azlit", "subj_english", "subj_russian", "subj_physics",
      "subj_chemistry", "subj_biology", "subj_history", "subj_geography", "subj_informatics",
    ],
  },
  { slug: "ielts", key: "exam_ielts", language: "English" },
  { slug: "toefl", key: "exam_toefl", language: "English" },
  { slug: "sat-math", key: "exam_sat_math", language: "English" },
  { slug: "sat-rw", key: "exam_sat_rw", language: "English" },
  { slug: "gre", key: "exam_gre", language: "English" },
  {
    slug: "olimpiada",
    key: "exam_olimpiada",
    subjects: [
      "subj_math", "subj_physics", "subj_chemistry", "subj_biology", "subj_informatics",
      "subj_azlang", "subj_english", "subj_history", "subj_geography",
    ],
  },
];

const PURPOSES: AssessmentType[] = ["diagnostic", "formative", "summative", "exam_prep", "homework", "competition"];
const DIFFICULTIES: Difficulty[] = ["easy", "medium", "hard", "olympiad"];

/** Stable segment colors for the balance bar, one per question type. */
const TYPE_COLORS: Record<QuestionType, string> = {
  mcq: "bg-brand-600",
  true_false: "bg-sky-500",
  fill_blank: "bg-amber-500",
  matching: "bg-violet-500",
  ordering: "bg-teal-500",
  open: "bg-rose-500",
};

/** At most this many earlier tests can be the model for a new one (the API agrees). */
const MAX_REFS = 3;

/** For matching what a teacher typed to a title: case, ə/e, ı/i and punctuation aside. */
function norm(s: string): string {
  return s
    .toLocaleLowerCase("az")
    .replace(/ə/g, "e")
    .replace(/ı/g, "i")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/**
 * The teacher's test the instructions point at: its exact title anywhere
 * ("Kəsrlər — 6-cı sinif"), or the words before "kimi"/"bənzər" when they
 * begin one ("Kəsrlər testim kimi, amma…"). An exact title repeated picks
 * the newest test (the list comes newest first).
 */
function mentionedTest(text: string, tests: BankTest[]): BankTest | null {
  const said = ` ${norm(text)} `;
  if (said.trim().length < 3) return null;
  const exact = tests.find((x) => {
    const n = norm(x.title);
    return n.length >= 3 && said.includes(` ${n} `);
  });
  if (exact) return exact;
  for (const m of said.matchAll(/ (kimi|benzer)/g)) {
    const words = said.slice(0, m.index).trim().split(" ");
    while (words.length && /^(test|imtahan)/.test(words[words.length - 1])) words.pop();
    for (let k = Math.min(4, words.length); k >= 1; k--) {
      const named = words.slice(-k).join(" ");
      if (named.length < 4) continue;
      // Of several that fit ("Kəsrlər" and "Kəsrlər (yeni)"), the closest: the shortest title.
      const hit = tests
        .filter((x) => ` ${norm(x.title)}`.includes(` ${named}`))
        .reduce<BankTest | null>((best, x) => (!best || x.title.length < best.title.length ? x : best), null);
      if (hit) return hit;
    }
  }
  return null;
}

function NewExam() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, refresh } = useAuth();
  const { t } = useI18n();

  // Same generator, two products: exams and homework (smaller by default).
  const purpose = searchParams.get("purpose") === "homework" ? "homework" : "exam";

  // ── What ──────────────────────────────────────────────────────────────
  // A school subject's label, OTHER, or `exam:<slug>` for a standardized exam.
  const [subject, setSubject] = useState("");
  const [customSubject, setCustomSubject] = useState("");
  const [examSubject, setExamSubject] = useState<MessageKey | "">("");
  const [grade, setGrade] = useState("");
  const [topic, setTopic] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  // Earlier tests of the teacher's to model this one on ("like my X, but…").
  const [tests, setTests] = useState<BankTest[] | null>(null);
  const [refs, setRefs] = useState<{ id: number; title: string }[]>([]);
  const [showRefs, setShowRefs] = useState(false);
  const [refQuery, setRefQuery] = useState("");

  // ── How ───────────────────────────────────────────────────────────────
  const [assessType, setAssessType] = useState<AssessmentType>(purpose === "homework" ? "homework" : "formative");
  const [difficulty, setDifficulty] = useState<Difficulty>("medium");
  const [total, setTotal] = useState<number | "">(purpose === "homework" ? 8 : 12);

  // Balance: auto-proposed until the teacher edits it in the advanced panel.
  const [customCounts, setCustomCounts] = useState<Partial<Record<QuestionType, number>> | null>(null);
  const [customBloom, setCustomBloom] = useState<Partial<Record<BloomLevel, number>> | null>(null);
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

  // ── Advanced ──────────────────────────────────────────────────────────
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [langChoice, setLangChoice] = useState(AUTO);
  const [customLang, setCustomLang] = useState("");
  const language = (langChoice === OTHER ? customLang : langChoice).trim();
  // True while the language is the one an exam chose, so leaving the exam
  // puts it back to automatic; a teacher's own choice is never undone.
  const [langFromExam, setLangFromExam] = useState(false);
  const [numVariants, setNumVariants] = useState<number | "">(1);
  const [instructions, setInstructions] = useState("");

  // ── Official curriculum grounding ─────────────────────────────────────
  const [curriculumInfo, setCurriculumInfo] = useState<CurriculumLookup | null>(null);
  const [useCurriculum, setUseCurriculum] = useState(true);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const exam = subject.startsWith(EXAM_PREFIX)
    ? EXAMS.find((e) => EXAM_PREFIX + e.slug === subject) ?? null
    : null;
  const subjectValue = exam
    ? examSubject ? t(examSubject) : ""
    : (subject === OTHER ? customSubject : subject).trim();

  function pickSubject(value: string) {
    setSubject(value);
    const picked = EXAMS.find((e) => EXAM_PREFIX + e.slug === value);
    setExamSubject(picked?.subjects?.[0] ?? "");
    if (picked?.language) {
      setLangChoice(picked.language);
      setLangFromExam(true);
    } else if (langFromExam) {
      setLangChoice(AUTO);
      setLangFromExam(false);
    }
  }

  useEffect(() => {
    api.listResources().then(setResources).catch(() => {});
    api.questionBankTests().then(setTests).catch(() => setTests([]));
  }, []);

  /**
   * The form filled from the first reference — only what the teacher has not
   * set: subject or exam, grade, language, then purpose, difficulty and the
   * question mix. The mix goes last, so the purpose/difficulty reset of the
   * counts (in their own handlers) never runs over it. The topic stays empty:
   * what changes is theirs to say.
   */
  function prefillFrom(set: QuestionSet) {
    if (subject === "") {
      const examDef = set.exam ? EXAMS.find((e) => e.slug === set.exam) : undefined;
      if (examDef) {
        pickSubject(EXAM_PREFIX + examDef.slug);
        const key = examDef.subjects?.find((k) => set.subject && labelsIn(k).includes(set.subject));
        if (key) setExamSubject(key);
      } else if (set.subject) {
        const key = SUBJECT_KEYS.find((k) => labelsIn(k).includes(set.subject as string));
        if (key) {
          setSubject(t(key));
        } else {
          setSubject(OTHER);
          setCustomSubject(set.subject);
        }
      }
    }
    if (grade === "" && !set.exam && set.grade && /^(\d{1,2}|university)$/.test(set.grade)) setGrade(set.grade);
    if (langChoice === AUTO && set.language && set.language.toLowerCase() !== AUTO) {
      if (EXAM_LANGUAGES.some((l) => l.value === set.language)) {
        setLangChoice(set.language);
      } else {
        setLangChoice(OTHER);
        setCustomLang(set.language);
      }
      setLangFromExam(false);
    }
    const untouched =
      assessType === (purpose === "homework" ? "homework" : "formative") &&
      difficulty === "medium" &&
      total === (purpose === "homework" ? 8 : 12) &&
      customCounts === null;
    if (untouched) {
      if (set.assessment_type) setAssessType(set.assessment_type);
      if (set.difficulty) setDifficulty(set.difficulty);
      const mix: Partial<Record<QuestionType, number>> = {};
      for (const q of set.questions ?? []) {
        if (QUESTION_TYPES.includes(q.type)) mix[q.type] = (mix[q.type] ?? 0) + 1;
      }
      const n = totalOf(mix);
      if (n > 0 && n <= 50) {
        setTotal(n);
        setCustomCounts(mix);
      }
    }
  }

  function addRef(id: number, title: string) {
    if (refs.some((r) => r.id === id) || refs.length >= MAX_REFS) return;
    setRefs([...refs, { id, title }]);
    if (refs.length === 0) api.getSet(id).then(prefillFrom).catch(() => {});
  }

  // "Bənzərini yarat" on a test lands here with ?like=<id>.
  const likeId = Number(searchParams.get("like")) || 0;
  useEffect(() => {
    if (!likeId) return;
    let cancelled = false;
    api
      .getSet(likeId)
      .then((set) => {
        if (cancelled || set.status !== "completed") return;
        setRefs([{ id: set.id, title: set.title }]);
        prefillFrom(set);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
    // Once per link: later edits of the form are the teacher's.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [likeId]);

  // A test named in the instructions, offered as the model in one tap.
  const suggested = useMemo(
    () => (refs.length === 0 && tests?.length && instructions.trim() ? mentionedTest(instructions, tests) : null),
    [refs.length, tests, instructions],
  );
  const shownTests = useMemo(() => {
    const q = norm(refQuery);
    return (tests ?? []).filter((x) => !q || norm(`${x.title} ${x.subject ?? ""}`).includes(q));
  }, [tests, refQuery]);

  // Is there an official textbook for this subject + grade? (national curriculum)
  useEffect(() => {
    const gradeNum = Number(grade);
    // An exam has no grade and brings its own format, so no textbook.
    if (exam || !subjectValue || !gradeNum) {
      setCurriculumInfo(null);
      return;
    }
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
  }, [subjectValue, grade, exam]);

  const totalNum = total === "" ? 0 : total;
  const proposed = useMemo(
    () => proposeBalance(assessType, difficulty, totalNum),
    [assessType, difficulty, totalNum],
  );
  const counts = customCounts ?? proposed.counts;
  const bloom = customBloom ?? proposed.bloom;
  const effectiveTotal = totalOf(counts);
  // Shrinking the exam under the block size must not send an impossible request,
  // so the displayed and submitted value is always the clamped one.
  const passageQs = Math.max(1, Math.min(passageCount, effectiveTotal || 1));

  const variants = numVariants === "" ? 1 : numVariants;
  const cost = Math.max(1, effectiveTotal) * variants;
  // Nothing is charged during the free-usage period, so nothing can be short.
  const notEnough = FEATURES.credits && (user?.credits ?? 0) < cost;
  const canGenerate = topic.trim() !== "" || files.length > 0 || selectedIds.length > 0 || refs.length > 0;

  function setCount(type: QuestionType, n: number) {
    setCustomCounts({ ...counts, [type]: Math.max(0, Math.min(50, n)) });
  }

  function setBloomPct(level: BloomLevel, n: number) {
    setCustomBloom({ ...bloom, [level]: Math.max(0, Math.min(100, n)) });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (effectiveTotal < 1) {
      setError(t("need_one_question"));
      return;
    }
    if (!canGenerate) {
      setError(t("need_topic_or_material"));
      return;
    }
    if (langChoice === OTHER && !customLang.trim()) {
      setError(t("specify_language"));
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      // No topic typed beside a model test: named after it, "(yeni)" once.
      const likeTitle = refs[0]
        ? refs[0].title.endsWith(t("like_title").replace("{title}", ""))
          ? refs[0].title
          : t("like_title").replace("{title}", refs[0].title)
        : "";
      fd.append("title", topic.trim() || likeTitle || subjectValue || t("new_exam"));
      fd.append("purpose", purpose);
      fd.append("language", language);
      if (subjectValue) fd.append("subject", subjectValue);
      if (exam) {
        fd.append("exam", exam.slug);
      } else {
        if (grade) fd.append("grade", grade);
        fd.append("curriculum", NATIONAL_CURRICULUM);
      }
      fd.append("assessment_type", assessType);
      fd.append("difficulty", difficulty);
      for (const type of QUESTION_TYPES) {
        const n = counts[type] ?? 0;
        if (n > 0) fd.append(`counts[${type}]`, String(n));
      }
      for (const level of BLOOM_LEVELS) {
        const pct = bloom[level] ?? 0;
        if (pct > 0) fd.append(`bloom[${level}]`, String(pct));
      }
      fd.append("use_passage", usePassage ? "1" : "0");
      if (usePassage) {
        if (passageText.trim()) fd.append("passage_text", passageText.trim());
        fd.append("passage_count", String(passageQs));
      }
      if (practicePct !== null) fd.append("practice_pct", String(practicePct));
      fd.append("use_curriculum", curriculumInfo?.available && useCurriculum ? "1" : "0");
      if (instructions) fd.append("instructions", instructions);
      fd.append("num_variants", String(variants));
      files.forEach((f) => fd.append("files[]", f));
      selectedIds.forEach((id) => fd.append("document_ids[]", String(id)));
      refs.forEach((r) => fd.append("reference_set_ids[]", String(r.id)));

      await api.createSet(fd);
      await refresh();
      // Generation runs in the background; status shows on the library page.
      router.push(purpose === "homework" ? "/homework" : "/exams");
    } catch (err) {
      if (err instanceof ApiError && err.errors) {
        setError(Object.values(err.errors).flat().join(" "));
      } else {
        setError(err instanceof ApiError ? err.message : "Generation failed. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const stepBadge = (n: number) => (
    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-600 text-xs font-bold text-white">
      {n}
    </span>
  );

  const typeLabel = (type: QuestionType) => t(`qt_${type}` as MessageKey);
  const bloomLabel = (level: BloomLevel) => t(`bloom_${level}` as MessageKey);

  return (
    <FadeIn className="mx-auto max-w-2xl px-4 py-8 pb-28">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
        {purpose === "homework" ? (
          t("new_homework")
        ) : (
          <>
            {t("new_exam_pre")} <span className="mark-swipe">{t("new_exam_em")}</span>
          </>
        )}
      </h1>
      <p className="mt-1 text-sm text-ink-muted">
        {purpose === "homework" ? t("new_homework_sub") : t("new_exam_sub")}
      </p>

      <form id="new-exam-form" onSubmit={handleSubmit} className="mt-6 space-y-5">
        {error && <div className="rounded-lg bg-danger-bg px-3 py-2 text-sm text-danger">{error}</div>}

        {/* ① What are you teaching? */}
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2.5 text-sm font-semibold text-ink">
            {stepBadge(1)} {t("step_what")}
          </h2>

          <div className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-4 sm:grid-cols-2">
            {/* Exams sit in the same list as subjects: one choice, and the
                field beside it follows (Sinif, or the exam's own subjects).
                Exam names are long, so on a phone each gets the full row. */}
            <div className={exam ? (exam.subjects ? "col-span-2 sm:col-span-1" : "col-span-2") : ""}>
              <Field label={t("subject")}>
                <Select value={subject} onChange={(e) => pickSubject(e.target.value)}>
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
                {subject === OTHER && (
                  <Input
                    type="text"
                    value={customSubject}
                    onChange={(e) => setCustomSubject(e.target.value)}
                    placeholder={t("subject")}
                    className="mt-2"
                  />
                )}
              </Field>
            </div>
            {exam ? (
              exam.subjects && (
                <div className="col-span-2 sm:col-span-1">
                  <Field label={t("exam_subject")}>
                    <Select value={examSubject} onChange={(e) => setExamSubject(e.target.value as MessageKey)}>
                      {exam.subjects.map((key) => (
                        <option key={key} value={key}>
                          {t(key)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
              )
            ) : (
              <Field label={t("grade")}>
                <Select value={grade} onChange={(e) => setGrade(e.target.value)}>
                  <option value="">–</option>
                  {Array.from({ length: 11 }, (_, i) => String(i + 1)).map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                  <option value="university">{t("grade_university")}</option>
                </Select>
              </Field>
            )}
          </div>

          <Field label={t("topic_label")} hint={t("topic_hint")}>
            <Input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder={t(refs.length ? "like_topic_ph" : exam ? (exam.language ? "topic_ph_exam_intl" : "topic_ph_exam_local") : "topic_ph")}
            />
          </Field>

          {/* "Like my earlier test": a quiet link until it is used, then the
              chosen tests as chips. Hidden for a teacher with no finished
              test, where it could only lead to an empty list. */}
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
                        onClick={() => setRefs(refs.filter((x) => x.id !== r.id))}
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
              {showRefs && (
                <div className="rounded-[var(--radius-control)] border border-line p-2">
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
                  <div className="max-h-56 space-y-0.5 overflow-y-auto">
                    {shownTests.map((x) => {
                      const checked = refs.some((r) => r.id === x.id);
                      const full = !checked && refs.length >= MAX_REFS;
                      return (
                        <label
                          key={x.id}
                          className={`flex items-center gap-2 rounded px-2 py-1.5 text-sm transition-colors ${
                            full ? "opacity-50" : "hover:bg-surface-subtle"
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            disabled={full}
                            onChange={(e) =>
                              e.target.checked ? addRef(x.id, x.title) : setRefs(refs.filter((r) => r.id !== x.id))
                            }
                            className="h-4 w-4 shrink-0 accent-brand-600"
                          />
                          <span className="min-w-0">
                            <span className="block truncate text-ink-secondary">{x.title}</span>
                            <span className="block truncate text-xs text-ink-muted">
                              {[x.subject, t("bank_n_questions").replace("{n}", String(x.questions_count))]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          </span>
                        </label>
                      );
                    })}
                  </div>
                  {refs.length >= MAX_REFS && <p className="mt-1 px-2 text-xs text-ink-muted">{t("like_max")}</p>}
                </div>
              )}
            </div>
          )}

          {/* Official curriculum grounding — auto-detected for national curriculum */}
          {curriculumInfo?.available && !exam && (
            <div className="flex items-start justify-between gap-3 rounded-[var(--radius-control)] border border-success/30 bg-success-bg px-3 py-2.5">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-medium text-success">
                  <BookCheck size={15} className="shrink-0" />
                  {t("curriculum_using")
                    .replace("{grade}", String(grade))
                    .replace("{subject}", subjectValue)}
                </div>
                <div className="mt-0.5 truncate text-xs text-ink-muted">
                  {curriculumInfo.topic_count} {t("curriculum_topics")}
                  {curriculumInfo.sample_topics?.length
                    ? ` · ${curriculumInfo.sample_topics.slice(0, 2).join(", ")}…`
                    : ""}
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
              <div className="mt-1 max-h-44 space-y-1 overflow-y-auto rounded-[var(--radius-control)] border border-line p-2">
                {resources.map((r) => (
                  <label
                    key={r.id}
                    className="flex items-center gap-2 rounded px-2 py-1 text-sm transition-colors hover:bg-surface-subtle"
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(r.id)}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked ? [...prev, r.id] : prev.filter((id) => id !== r.id),
                        )
                      }
                      className="h-4 w-4 accent-brand-600"
                    />
                    <span className="truncate text-ink-secondary">{r.title || r.original_name}</span>
                    {r.is_global && (
                      <span className="rounded bg-warning-bg px-1 text-xs text-warning">shared</span>
                    )}
                  </label>
                ))}
              </div>
            </div>
          )}

          <Field label={`${t("upload_material")} (${t("upload_material_formats")})`}>
            <FileInput
              multiple
              accept="image/*,application/pdf,.docx,.pptx"
              label={t("choose_files")}
              files={files}
              onFiles={setFiles}
            />
          </Field>
        </Card>

        {/* ② Assessment goal + balance */}
        <Card className="space-y-4">
          <h2 className="flex items-center gap-2.5 text-sm font-semibold text-ink">
            {stepBadge(2)} {t("step_goal")}
          </h2>

          <Field label={t("assess_purpose")}>
            <Chips
              options={PURPOSES.map((p) => ({ id: p, label: t(`ap_${p}` as MessageKey) }))}
              value={assessType}
              onChange={(v) => {
                setAssessType(v);
                setCustomCounts(null);
                setCustomBloom(null);
              }}
            />
          </Field>

          <div className="flex flex-wrap items-end gap-4">
            <div className="grow">
              <Field label={t("difficulty")}>
                <Chips
                  options={DIFFICULTIES.map((d) => ({ id: d, label: t(`diff_${d}` as MessageKey) }))}
                  value={difficulty}
                  onChange={(v) => {
                    setDifficulty(v);
                    setCustomBloom(null);
                  }}
                />
              </Field>
            </div>
            <Field label={t("question_count")}>
              <CountInput
                min={1}
                max={50}
                allowEmpty
                className={`${controlClasses} w-24`}
                value={total}
                onChange={(n) => {
                  setTotal(n);
                  setCustomCounts(null);
                }}
              />
            </Field>
          </div>

          {/* Balance preview — always visible, edits live in Advanced */}
          {effectiveTotal > 0 && (
            <div className="rounded-[var(--radius-control)] border border-line bg-surface-subtle p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                  {t("balance_title")}
                  {customCounts && <span className="ml-1 normal-case">({t("balance_custom")})</span>}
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
                    <div
                      key={type}
                      className={TYPE_COLORS[type]}
                      style={{ width: `${((counts[type] ?? 0) / effectiveTotal) * 100}%` }}
                    />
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
                    <span
                      key={level}
                      className="rounded-full bg-surface px-2 py-0.5 text-[11px] text-ink-muted"
                      title={t("bloom_hint")}
                    >
                      {bloom[level]}% {bloomLabel(level)}
                    </span>
                  ) : null,
                )}
              </div>
            </div>
          )}

          {/* The teacher's own words to the model – the highest-leverage input
              on the page, so it sits in the main flow rather than buried in
              the advanced panel. */}
          {/* Instructions win over the balance (the API reads them into the mix). */}
          <Field label={`${t("extra_instructions")} (${t("optional")})`} hint={t("instructions_mix_hint")}>
            <Textarea
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              rows={3}
              placeholder={t("instructions_ph")}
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
              <CountInput
                min={1}
                max={10}
                allowEmpty
                className={controlClasses}
                value={numVariants}
                onChange={setNumVariants}
              />
            </Field>
            <Field label={t("test_language")}>
              <Select
                value={langChoice}
                onChange={(e) => {
                  setLangChoice(e.target.value);
                  setLangFromExam(false);
                }}
              >
                <option value={AUTO}>{t("auto_detect")}</option>
                {EXAM_LANGUAGES.map((l) => (
                  <option key={l.value} value={l.value}>
                    {t(l.key)}
                  </option>
                ))}
                <option value={OTHER}>{t("other_lang")}</option>
              </Select>
              {langChoice === OTHER && (
                <Input
                  type="text"
                  value={customLang}
                  onChange={(e) => setCustomLang(e.target.value)}
                  placeholder={t("specify_language")}
                  className="mt-2"
                />
              )}
            </Field>
          </div>

          {/* Advanced — progressive disclosure. The header and the panel it
              opens share one border, so the chevron stays attached to the
              thing it reveals instead of floating above a separate box. */}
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
                  <div className="mt-2 grid grid-cols-1 gap-2 min-[400px]:grid-cols-2 lg:grid-cols-3">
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
                          className="w-10 shrink-0 rounded border border-line px-1.5 py-0.5 text-right text-sm outline-none focus:border-brand-500"
                        />
                      </label>
                    ))}
                  </div>
                </div>

                {/* Reading block. Off = nothing; on = the teacher may paste the
                    text and say how many questions hang off it. Both are
                    optional: an empty text means the model writes one. */}
                <div
                  className={`-m-2 rounded-lg p-2 transition-colors ${
                    usePassage ? "bg-brand-50/70" : ""
                  }`}
                >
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
                          {t("passage_text_label")}{" "}
                          <span className="font-normal text-ink-muted">({t("passage_optional")})</span>
                        </label>
                        <Textarea
                          id={passageTextId}
                          rows={4}
                          maxLength={PASSAGE_MAX}
                          value={passageText}
                          onChange={(e) => setPassageText(e.target.value)}
                          placeholder={t("passage_text_ph")}
                          className="resize-y"
                        />
                        {passageText.length > 0 && (
                          <p className={`mt-1 text-right text-xs ${
                            passageText.length >= PASSAGE_MAX ? "text-danger" : "text-ink-muted"
                          }`}>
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
                            value={passageQs}
                            onChange={(n) => setPassageCount(n === "" ? 1 : n)}
                            className="w-12 rounded border border-line px-1.5 py-0.5 text-right text-sm text-ink outline-none focus:border-brand-500"
                          />
                          <span>/ {effectiveTotal}</span>
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Theory vs practice. Off = the model judges from the material;
                    on = one slider, because two numbers that must sum to 100 are
                    one number. */}
                <div
                  className={`-m-2 rounded-lg p-2 transition-colors ${
                    practicePct !== null ? "bg-brand-50/70" : ""
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-sm font-medium text-ink-secondary">{t("theory_practice")}</div>
                      <div className="text-xs text-ink-muted">{t("theory_practice_hint")}</div>
                    </div>
                    <Switch
                      checked={practicePct !== null}
                      onChange={(on) => setPracticePct(on ? 50 : null)}
                    />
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
                            onChange={(n) => setBloomPct(level, n === "" ? 0 : n)}
                            className="w-11 rounded bg-transparent py-0.5 pl-0.5 text-right text-sm outline-none"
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
      </form>

      {/* ③ Sticky cost + generate bar */}
      {/* Sits flush on the tab bar. The old bottom-16 was a guess that
          left a gap on phones without a home indicator and slid under
          the bar on phones with one. */}
      <div className="fixed inset-x-0 bottom-[calc(var(--tabbar-h)+env(safe-area-inset-bottom))] z-30 border-t border-line bg-surface/90 backdrop-blur lg:bottom-0 lg:left-60 lg:right-0">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3">
          <div className="text-sm text-ink-secondary">
            {FEATURES.credits ? (
              <>
                {t("cost")}:{" "}
                <strong className="text-ink">
                  {cost} {t("credits")}
                </strong>{" "}
                · {t("you_have")} {user?.credits ?? 0}
                {notEnough && <span className="ml-2 font-medium text-danger">{t("not_enough")}</span>}
              </>
            ) : (
              // The bar still says what is about to be generated — it is the
              // last thing read before submitting, and an empty half looks
              // like something failed to load.
              <>
                {t("question_count")}: <strong className="text-ink">{effectiveTotal}</strong>
                {variants > 1 && ` · ${t("num_variants")}: ${variants}`}
              </>
            )}
          </div>
          <Button
            type="submit"
            form="new-exam-form"
            size="lg"
            loading={submitting}
            disabled={notEnough || !canGenerate}
            title={!canGenerate ? t("need_topic_or_material") : undefined}
          >
            {submitting ? t("generating") : t("generate")}
          </Button>
        </div>
      </div>
    </FadeIn>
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
