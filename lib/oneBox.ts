import type { AssessmentType, BankTest, Difficulty, QuestionType } from "./api";
import type { MessageKey } from "./i18n";

/**
 * The pure half of the one-box "Yeni imtahan" page: what the page knows about
 * subjects and exams, and the small rules that turn a teacher's sentence (as
 * read by POST /question-sets/interpret) into the same fields the full form
 * has always submitted. No React here, so node:test can cover it.
 */

export const AUTO = "auto";
export const OTHER = "__other__";
export const EXAM_PREFIX = "exam:";
/** At most this many earlier tests can be the model for a new one (the API agrees). */
export const MAX_REFS = 3;

export const SUBJECT_KEYS: MessageKey[] = [
  "subj_math", "subj_azlang", "subj_azlit", "subj_english", "subj_russian",
  "subj_physics", "subj_chemistry", "subj_biology", "subj_history", "subj_geography",
  "subj_informatics", "subj_science",
];

/**
 * Standardized exams, offered as a second group in the Fənn dropdown. The slug
 * is the contract with the API's config/exams.php, which holds each exam's
 * format for the model. An exam with subjects asks which one in the place of
 * Sinif; `language` pre-sets the test language (still editable).
 */
export const EXAMS: { slug: string; key: MessageKey; subjects?: MessageKey[]; language?: string }[] = [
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

export type Mix = Partial<Record<QuestionType, number>>;

/** What POST /question-sets/interpret answers. Null = the sentence did not say. */
export type Interpretation = {
  understood: boolean;
  subject: string | null;
  exam: string | null;
  exam_subject: string | null;
  grade: string | null;
  topic: string | null;
  total: number | null;
  counts: Mix | null;
  difficulty: Difficulty | null;
  assessment_type: AssessmentType | null;
  purpose: "homework" | null;
  language: string | null;
  sentence_language: string | null;
  reference_set_ids: number[];
  references: { id: number; title: string }[];
  instructions: string | null;
  needs: string | null;
};

/** For matching what a teacher typed to a title: case, ə/e, ı/i and punctuation aside. */
export function norm(s: string): string {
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
export function mentionedTest<T extends Pick<BankTest, "title">>(text: string, tests: T[]): T | null {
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
        .reduce<T | null>((best, x) => (!best || x.title.length < best.title.length ? x : best), null);
      if (hit) return hit;
    }
  }
  return null;
}

export function totalOfMix(mix: Mix): number {
  return Object.values(mix).reduce<number>((a, n) => a + (n ?? 0), 0);
}

/**
 * The same mix at another size, proportions kept (largest remainder, so it
 * adds up exactly). "12 test + 3 açıq" at 20 is 16 + 4.
 */
export function resizeMix(mix: Mix, total: number): Mix {
  const entries = (Object.entries(mix) as [QuestionType, number][]).filter(([, n]) => n > 0);
  const sum = entries.reduce((a, [, n]) => a + n, 0);
  if (total <= 0 || sum <= 0) return {};
  if (sum === total) return Object.fromEntries(entries) as Mix;
  const exact = entries.map(([k, n]) => ({ k, share: (n / sum) * total }));
  const out: Mix = {};
  let given = 0;
  for (const { k, share } of exact) {
    out[k] = Math.floor(share);
    given += out[k] ?? 0;
  }
  for (const { k } of [...exact].sort((a, b) => (b.share % 1) - (a.share % 1))) {
    if (given >= total) break;
    out[k] = (out[k] ?? 0) + 1;
    given++;
  }
  for (const k of Object.keys(out) as QuestionType[]) if (!out[k]) delete out[k];
  return out;
}

/** Azerbaijani ordinal suffix: 1-ci, 3-cü, 6-cı, 9-cu, 10-cu… (vowel harmony of the number's last word). */
export function azOrdinal(n: number): string {
  const last = n % 10;
  const suffix =
    n % 100 === 0 ? "cü" // 100 (yüz) — not a grade, but stays correct
    : n % 10 === 0 ? ({ 10: "cu", 20: "ci", 30: "cu", 40: "cı", 50: "ci", 60: "cı", 70: "ci", 80: "ci", 90: "cı" } as Record<number, string>)[n % 100] ?? "cu"
    : ({ 1: "ci", 2: "ci", 3: "cü", 4: "cü", 5: "ci", 6: "cı", 7: "ci", 8: "ci", 9: "cu" } as Record<number, string>)[last];
  return `${n}-${suffix}`;
}

/** "9-cu sinif", "9 класс", "Grade 9". The university is its own label. */
export function gradeLabel(lang: "az" | "ru" | "en", grade: string, university: string): string {
  if (grade === "university") return university;
  const n = Number(grade);
  if (!n) return grade;
  if (lang === "az") return `${azOrdinal(n)} sinif`;
  if (lang === "ru") return `${n} класс`;
  return `Grade ${n}`;
}

/**
 * When the interpreter cannot be reached: the sentence itself is the brief.
 * Its start (to the first comma or full stop, at most ~60 characters) names
 * the test; the whole sentence goes to the model as instructions when there
 * is more to it than that.
 */
export function fallbackRead(text: string): { topic: string; instructions: string } {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return { topic: "", instructions: "" };
  let topic = clean.split(/[,.;:!?\n]/)[0].trim() || clean;
  if (topic.length > 60) {
    const cut = topic.slice(0, 60);
    topic = (cut.includes(" ") ? cut.slice(0, cut.lastIndexOf(" ")) : cut).trim() + "…";
  }
  return { topic, instructions: clean.length > topic.length ? clean : "" };
}

/**
 * The test's language when nothing chose one: material decides when there is
 * some (auto); a language subject is written in that language; otherwise the
 * language the teacher wrote the sentence in, else the interface's.
 */
export function defaultLanguage(opts: {
  subjectKey: MessageKey | null;
  hasMaterial: boolean;
  sentenceLanguage: string | null;
  uiLang: "az" | "ru" | "en";
}): string {
  if (opts.hasMaterial) return AUTO;
  if (opts.subjectKey === "subj_english") return "English";
  if (opts.subjectKey === "subj_russian") return "Russian";
  if (opts.sentenceLanguage) return opts.sentenceLanguage;
  return { az: "Azerbaijani", ru: "Russian", en: "English" }[opts.uiLang];
}

/** A test's title without the "(yeni)" a copy gets, for offering its topic again. */
export function baseTitle(title: string): string {
  return title.replace(/(\s*\((yeni|new|новый)\))+\s*$/iu, "").trim();
}

/** Up to `max` of the teacher's recent topics, newest first, each once. */
export function recentTopics(tests: Pick<BankTest, "title">[], max = 3): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const x of tests) {
    const title = baseTitle(x.title);
    const key = norm(title);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(title);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Which step of the honest progress list is current: reading starts, writing
 * follows after a few seconds, checking once writing has had a fair share of
 * the expected time. The last step stays current until the set is done.
 */
export function progressStage(elapsedMs: number, questions: number): 0 | 1 | 2 {
  if (elapsedMs < 6000) return 0;
  const writing = Math.max(25000, questions * 3000);
  return elapsedMs < 6000 + writing ? 1 : 2;
}

/** Placeholder examples rotate every few seconds while the box is empty. */
export function rotatingIndex(elapsedMs: number, count: number, everyMs = 3500): number {
  return count > 0 ? Math.floor(elapsedMs / everyMs) % count : 0;
}

/**
 * Layers, lowest first: the page's defaults, what a model test brings, what
 * the sentence says, what the teacher set by hand. Undefined and null in the
 * lower layers mean "not said"; in the hand layer only undefined does, so a
 * hand-set "automatic" (null) holds.
 */
export function layered<T extends object>(defaults: T, base: Partial<T>, read: Partial<T>, manual: Partial<T>): T {
  const out = { ...defaults } as T;
  for (const layer of [base, read]) {
    for (const [k, v] of Object.entries(layer)) {
      if (v !== undefined && v !== null && v !== "") (out as Record<string, unknown>)[k] = v;
    }
  }
  for (const [k, v] of Object.entries(manual)) {
    if (v !== undefined) (out as Record<string, unknown>)[k] = v;
  }
  return out;
}
