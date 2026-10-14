/**
 * Reading passages: a run of consecutive questions carrying the same text
 * (spaces around it aside) shares one passage, shown once above the run.
 * Mirrors backend App\Support\Passages.
 */

/** Where each run starts → the index of its last question ([0 → 3]: questions 1–4). */
export function passageRuns(questions: { passage?: string | null }[]): Map<number, number> {
  const runs = new Map<number, number>();
  let start: number | null = null;
  let prev = "";
  questions.forEach((q, i) => {
    const text = (q.passage ?? "").trim();
    if (text !== prev || text === "") start = text === "" ? null : i;
    if (start !== null) runs.set(start, i);
    prev = text;
  });
  return runs;
}

/** The run a question belongs to, 1-based as printed, or null. */
export function passageRunOf(questions: { passage?: string | null }[], index: number): { from: number; to: number } | null {
  for (const [start, end] of passageRuns(questions)) if (index >= start && index <= end) return { from: start + 1, to: end + 1 };
  return null;
}

/** Azerbaijani ordinal in digits, by the vowel of the last spoken word: 1-ci, 3-cü, 6-cı, 9-cu, 10-cu, 40-cı, 100-cü. */
export function azOrdinal(n: number): string {
  const units = ["cı", "ci", "ci", "cü", "cü", "ci", "cı", "ci", "ci", "cu"];
  const tens = ["", "cu", "ci", "cu", "cı", "ci", "cı", "ci", "ci", "cı"];
  const a = Math.abs(n);
  const suffix = a % 10 !== 0 || a === 0 ? units[a % 10] : a % 100 !== 0 ? tens[(a % 100) / 10] : a % 1000 !== 0 ? "cü" : "ci";
  return `${n}-${suffix}`;
}

/** Fills "{from}–{to_ord} suallar…" (or the one-question line) for a run. */
export function passageRangeText(one: string, range: string, from: number, to: number): string {
  return (from === to ? one : range)
    .replace("{n_ord}", azOrdinal(from))
    .replace("{to_ord}", azOrdinal(to))
    .replace("{n}", String(from))
    .replace("{from}", String(from))
    .replace("{to}", String(to));
}
