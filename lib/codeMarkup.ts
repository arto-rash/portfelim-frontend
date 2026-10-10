import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import cpp from "highlight.js/lib/languages/cpp";
import csharp from "highlight.js/lib/languages/csharp";
import css from "highlight.js/lib/languages/css";
import delphi from "highlight.js/lib/languages/delphi";
import go from "highlight.js/lib/languages/go";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import kotlin from "highlight.js/lib/languages/kotlin";
import php from "highlight.js/lib/languages/php";
import python from "highlight.js/lib/languages/python";
import ruby from "highlight.js/lib/languages/ruby";
import sql from "highlight.js/lib/languages/sql";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";

// Mirrors backend App\Support\CodeMarkup: ```python fenced blocks``` and
// `inline code` in exam content. Code is cut out before anything else reads a
// field — $…$ maths, ^{} / _{} and the LaTeX repairs would all mangle it — and
// put back as highlighted HTML (hljs-* classes, coloured in globals.css).

/** The grammars exams use; the editor (components/RichField) colours with the same set. */
export const GRAMMARS = { bash, cpp, csharp, css, delphi, go, java, javascript, kotlin, php, python, ruby, sql, typescript, xml };
for (const [name, grammar] of Object.entries(GRAMMARS)) hljs.registerLanguage(name, grammar);

/** The names a fence may give a language, as exams write them. */
export const ALIASES: Record<string, keyof typeof GRAMMARS> = {
  python: "python", py: "python", python3: "python",
  javascript: "javascript", js: "javascript", jsx: "javascript",
  typescript: "typescript", ts: "typescript",
  java: "java",
  c: "cpp", cpp: "cpp", "c++": "cpp", h: "cpp",
  csharp: "csharp", "c#": "csharp", cs: "csharp",
  sql: "sql", mysql: "sql", postgresql: "sql",
  html: "xml", xml: "xml",
  css: "css",
  bash: "bash", sh: "bash", shell: "bash",
  php: "php",
  go: "go", kotlin: "kotlin", ruby: "ruby", pascal: "delphi", delphi: "delphi",
};

/**
 * A block with no language is guessed among the languages schools teach, in
 * this order on a tie. CSS, Go, Kotlin… are left out: on short school code
 * (a C++ main, a Pascal begin…end) they won the guess with the wrong colours.
 * Mirrored in backend CodeMarkup::AUTO.
 */
export const AUTO_LANGUAGES: (keyof typeof GRAMMARS)[] = ["python", "cpp", "java", "csharp", "delphi", "javascript", "sql", "xml", "php", "bash"];

/** The weakest guess still coloured: a few keywords are enough inside a code block. */
export const AUTO_MIN_RELEVANCE = 2;

/** The editor's language choice for a code block, in the order a teacher looks for it. */
export const CODE_LANGUAGES: { value: string; label: string }[] = [
  { value: "python", label: "Python" },
  { value: "cpp", label: "C++" },
  { value: "c", label: "C" },
  { value: "java", label: "Java" },
  { value: "csharp", label: "C#" },
  { value: "delphi", label: "Pascal" },
  { value: "javascript", label: "JavaScript" },
  { value: "typescript", label: "TypeScript" },
  { value: "sql", label: "SQL" },
  { value: "xml", label: "HTML" },
  { value: "css", label: "CSS" },
  { value: "php", label: "PHP" },
  { value: "bash", label: "Bash" },
  { value: "go", label: "Go" },
  { value: "kotlin", label: "Kotlin" },
  { value: "ruby", label: "Ruby" },
];

/** Fence languages that mean "not code": a model wrapping its whole answer. */
const WRAPPERS = new Set(["", "json", "text", "txt", "markdown", "md", "latex", "tex", "math"]);

/** Fenced block (language optional, newline optional) or `inline`. */
const PATTERN = /```[ \t]*([A-Za-z0-9_+#.-]*)[ \t]*\r?\n([\s\S]*?)\r?\n?[ \t]*```|```([\s\S]+?)```|`([^`\n]+)`/g;

export type CodeSlot = { block: boolean; lang: string | null; code: string; raw: string };

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** A whole field wrapped in ```json … ``` or ```text … ``` is unwrapped; real code stays. */
export function unwrapFence(source: string): string {
  const trimmed = source.trim();
  const m = /^```[ \t]*([A-Za-z0-9_+#.-]*)[ \t]*\r?\n([\s\S]*?)\r?\n?[ \t]*```$/.exec(trimmed);
  if (m && WRAPPERS.has(m[1].toLowerCase()) && !m[2].includes("```")) return m[2].trim();

  return trimmed;
}

/** Swap every code span for a "\u0000C{n}\u0000" placeholder. */
export function extractCode(source: string): { text: string; slots: CodeSlot[] } {
  const slots: CodeSlot[] = [];
  if (!source.includes("`")) return { text: source, slots };

  const text = source.replace(PATTERN, (raw, lang: string, body: string, bare: string, inline: string) => {
    if (inline !== undefined) slots.push({ block: false, lang: null, code: inline, raw });
    else if (bare !== undefined) slots.push({ block: true, lang: null, code: bare.replace(/^[\r\n]+|[\r\n]+$/g, ""), raw });
    else slots.push({ block: true, lang: lang || null, code: body, raw });

    return `\u0000C${slots.length - 1}\u0000`;
  });

  return { text, slots };
}

/** Put the code back as written (for passes that only repair the text around it). */
export function restoreRaw(text: string, slots: CodeSlot[]): string {
  return slots.length === 0 ? text : text.replace(/\u0000C(\d+)\u0000/g, (_m, i: string) => slots[Number(i)]?.raw ?? "");
}

/** Put the code back, rendered; inline code in `inlineLang` (the question's language, lib/codeLanguage). */
export function restoreCode(html: string, slots: CodeSlot[], inlineLang: string | null = null): string {
  if (slots.length === 0) return html;

  return html.replace(/\u0000C(\d+)\u0000/g, (_m, i: string) => {
    const slot = slots[Number(i)];
    if (!slot) return "";

    return slot.block ? codeBlockHtml(slot.code, slot.lang) : inlineCodeHtml(slot.code, inlineLang);
  });
}

/** The text with code removed — for "is there maths / editor HTML in here?". */
export function withoutCode(source: string): string {
  return extractCode(source).text.replace(/\u0000C\d+\u0000/g, " ");
}

export function codeBlockHtml(code: string, lang: string | null): string {
  return `<pre class="fa-code"><code class="hljs">${highlightCode(code, lang)}</code></pre>`;
}

/**
 * Inline code, coloured only in a language it was given: a snippet like
 * `x = 5` is too short to guess, so without one it stays plain.
 */
export function inlineCodeHtml(code: string, lang: string | null = null): string {
  return `<code>${editorLanguage(lang) ? highlightCode(code, lang) : escapeHtml(code)}</code>`;
}

/** Escaped code with hljs-* spans; plain escaped text when the language is unknown. */
export function highlightCode(code: string, lang: string | null): string {
  code = code.replace(/\t/g, "    ").replace(/[\r\n]+$/, "");
  const language = ALIASES[(lang ?? "").trim().toLowerCase()];

  try {
    if (language) return hljs.highlight(code, { language, ignoreIllegals: true }).value;
    const auto = hljs.highlightAuto(code, AUTO_LANGUAGES);
    // No keyword at all (prose, a lone number) stays plain.
    return auto.relevance >= AUTO_MIN_RELEVANCE ? auto.value : escapeHtml(code);
  } catch {
    return escapeHtml(code);
  }
}

/** The language a code block with none is coloured as (the guess highlightCode makes), or null. */
export function guessLanguage(code: string): keyof typeof GRAMMARS | null {
  try {
    const auto = hljs.highlightAuto(code.replace(/\t/g, "    ").replace(/[\r\n]+$/, ""), AUTO_LANGUAGES);
    return auto.relevance >= AUTO_MIN_RELEVANCE ? ((auto.language as keyof typeof GRAMMARS | undefined) ?? null) : null;
  } catch {
    return null;
  }
}

/** The editor's language for a fence name, or null — it keeps the canonical name. */
export function editorLanguage(lang: string | null): keyof typeof GRAMMARS | null {
  return ALIASES[(lang ?? "").trim().toLowerCase()] ?? null;
}
