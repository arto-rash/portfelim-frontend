import { editorLanguage, extractCode, guessLanguage, unwrapFence } from "./codeMarkup";
import { looksLikeHtml } from "./examMarkup";

// Which language a question's `inline code` is coloured in. A snippet like
// `num = int(input())` is too short to guess, so it borrows a language:
//   1. the first code block in the question (prompt, passage, choices, explanation, answer);
//   2. else the test's most common one (one vote per question that has a block);
//   3. else none — inline code stays plain.
// Mirrored in backend App\Support\CodeLanguage (PDF and Word), which also sends
// the result as `code_lang` where a payload lacks fields the rule reads.

type Lang = NonNullable<ReturnType<typeof editorLanguage>>;

/** A question as any screen holds it: only these fields are read, in this order. */
export type CodeQuestion = {
  prompt?: string | null;
  passage?: string | null;
  left?: unknown;
  options?: unknown;
  pairs?: unknown;
  explanation?: string | null;
  answer?: string | null;
  correct_answer?: string | null;
  /** Resolved by the server (with the test's fallback); used as is when present. */
  code_lang?: string | null;
};

/** Fields are re-read on every keystroke in the editor: each one is worked out once. */
const cache = new Map<string, Lang | null>();

/** The language of a field's first code block that has one (named, or guessed as it is coloured). */
export function blockLanguage(source: string | null | undefined): Lang | null {
  if (!source || !(source.includes("```") || /<pre\b/i.test(source))) return null;
  const known = cache.get(source);
  if (known !== undefined) return known;

  let found: Lang | null = null;
  if (looksLikeHtml(source)) {
    // The editor's <pre><code class="language-python">…</code></pre>.
    for (const m of source.matchAll(/<pre[^>]*>\s*(?:<code([^>]*)>)?([\s\S]*?)(?:<\/code>)?\s*<\/pre>/gi)) {
      const named = /language-([A-Za-z0-9_+#-]+)/.exec(m[1] ?? "")?.[1] ?? null;
      found = named ? editorLanguage(named) : guessLanguage(htmlText(m[2]));
      if (found) break;
    }
  } else {
    for (const slot of extractCode(unwrapFence(source)).slots) {
      if (!slot.block) continue;
      found = slot.lang ? editorLanguage(slot.lang) : guessLanguage(slot.code);
      if (found) break;
    }
  }

  if (cache.size > 2000) cache.clear();
  cache.set(source, found);

  return found;
}

function htmlText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function texts(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (!Array.isArray(value)) return [];

  return value.flatMap((v) => (typeof v === "string" ? [v] : v && typeof v === "object" ? [String((v as { l?: unknown }).l ?? ""), String((v as { r?: unknown }).r ?? "")] : []));
}

/** The question's own language: its first code block's, or null. */
export function questionCodeLanguage(q: CodeQuestion): Lang | null {
  const fields = [q.prompt, q.passage, q.left, q.options, q.pairs, q.explanation, q.answer, q.correct_answer];
  for (const field of fields) {
    for (const text of texts(field)) {
      const lang = blockLanguage(text);
      if (lang) return lang;
    }
  }

  return null;
}

/** The test's most common block language (the first seen on a tie), or null. */
export function testCodeLanguage(own: (Lang | null)[]): Lang | null {
  const votes = new Map<Lang, number>();
  for (const lang of own) if (lang) votes.set(lang, (votes.get(lang) ?? 0) + 1);
  let best: Lang | null = null;
  for (const [lang, n] of votes) if (best === null || n > (votes.get(best) ?? 0)) best = lang;

  return best;
}

/** Each question's inline-code language, in order: its own, else the test's, else null. */
export function codeLanguages(questions: CodeQuestion[]): (string | null)[] {
  const own = questions.map((q) => (q.code_lang !== undefined ? editorLanguage(q.code_lang) : questionCodeLanguage(q)));
  const test = testCodeLanguage(own);

  return questions.map((q, i) => (q.code_lang !== undefined ? own[i] : (own[i] ?? test)));
}

const lists = new WeakMap<CodeQuestion[], (string | null)[]>();

/** codeLanguages(questions)[i], worked out once per list — for lists rendered inside a loop, where no hook can memo. */
export function codeLanguageAt(questions: CodeQuestion[], i: number): string | null {
  let langs = lists.get(questions);
  if (!langs) lists.set(questions, (langs = codeLanguages(questions)));

  return langs[i] ?? null;
}
