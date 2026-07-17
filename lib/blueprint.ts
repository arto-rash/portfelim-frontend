import type { AssessmentType, BloomLevel, Difficulty, QuestionType } from "@/lib/api";

/**
 * Auto-balance: propose a question-type mix and a Bloom's-taxonomy
 * distribution from the teacher's purpose + difficulty + total count.
 * Pure and deterministic — the same module feeds the live preview and the
 * blueprint submitted to the API. The teacher can override everything in
 * the advanced panel.
 */

export type Balance = {
  counts: Partial<Record<QuestionType, number>>;
  bloom: Partial<Record<BloomLevel, number>>;
};

/** Type weights per purpose — tuned to what each assessment is FOR. */
const TYPE_WEIGHTS: Record<AssessmentType, Partial<Record<QuestionType, number>>> = {
  // Probe recall + misconceptions quickly: lots of objective items.
  diagnostic: { mcq: 40, true_false: 20, fill_blank: 15, matching: 10, ordering: 5, open: 10 },
  // Practice that reveals gaps: varied, low-stakes.
  formative: { mcq: 35, true_false: 15, fill_blank: 15, matching: 10, ordering: 10, open: 15 },
  // Final grading: broader coverage, more constructed response.
  summative: { mcq: 40, true_false: 10, fill_blank: 10, matching: 10, ordering: 5, open: 25 },
  // Mirror real exam formats: mostly mcq + open.
  exam_prep: { mcq: 50, true_false: 5, fill_blank: 10, matching: 5, ordering: 5, open: 25 },
  // Self-contained practice at home.
  homework: { mcq: 30, true_false: 15, fill_blank: 20, matching: 10, ordering: 10, open: 15 },
  // Non-routine, multi-step problems.
  competition: { mcq: 30, true_false: 0, fill_blank: 10, matching: 0, ordering: 10, open: 50 },
};

/** Bloom distribution per difficulty (percentages, sum 100). */
const BLOOM_WEIGHTS: Record<Difficulty, Partial<Record<BloomLevel, number>>> = {
  easy: { remember: 40, understand: 35, apply: 20, analyze: 5 },
  // ~Azerbaijani curriculum guidance: 20% simple / 30% medium / 30% apply / 20% higher.
  medium: { remember: 20, understand: 30, apply: 30, analyze: 15, evaluate: 5 },
  hard: { remember: 10, understand: 20, apply: 30, analyze: 25, evaluate: 10, create: 5 },
  olympiad: { understand: 10, apply: 25, analyze: 30, evaluate: 20, create: 15 },
};

export const QUESTION_TYPES: QuestionType[] = ["mcq", "true_false", "fill_blank", "matching", "ordering", "open"];

export const BLOOM_LEVELS: BloomLevel[] = ["remember", "understand", "apply", "analyze", "evaluate", "create"];

/**
 * Largest-remainder apportionment of `total` items over percentage weights —
 * counts always sum exactly to `total`, no drift from rounding.
 */
function apportion<K extends string>(total: number, weights: Partial<Record<K, number>>): Partial<Record<K, number>> {
  const entries = Object.entries(weights).filter(([, w]) => (w as number) > 0) as [K, number][];
  const sum = entries.reduce((acc, [, w]) => acc + w, 0);
  if (total <= 0 || sum <= 0) return {};

  const exact = entries.map(([k, w]) => ({ k, share: (w / sum) * total }));
  const counts = new Map<K, number>(exact.map(({ k, share }) => [k, Math.floor(share)]));
  let assigned = [...counts.values()].reduce((a, b) => a + b, 0);

  const byRemainder = [...exact].sort((a, b) => (b.share % 1) - (a.share % 1));
  for (const { k } of byRemainder) {
    if (assigned >= total) break;
    counts.set(k, (counts.get(k) ?? 0) + 1);
    assigned++;
  }

  const result: Partial<Record<K, number>> = {};
  for (const [k, n] of counts) if (n > 0) result[k] = n;
  return result;
}

export function proposeBalance(purpose: AssessmentType, difficulty: Difficulty, total: number): Balance {
  const counts = apportion(total, TYPE_WEIGHTS[purpose] ?? TYPE_WEIGHTS.formative);
  // Matching/ordering questions need ≥2 sub-items to make sense; with very few
  // questions the apportionment already drops them (weights are low), but a
  // single stray 1-count matching question is fine — it holds 3-6 pairs.
  const bloom = BLOOM_WEIGHTS[difficulty] ?? BLOOM_WEIGHTS.medium;
  return { counts, bloom: { ...bloom } };
}

export function totalOf(counts: Partial<Record<QuestionType, number>>): number {
  return Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);
}
