import { test } from "node:test";
import assert from "node:assert/strict";
import { blockLanguage, codeLanguageAt, codeLanguages, questionCodeLanguage } from "./codeLanguage";
import { inlineCodeHtml } from "./codeMarkup";
import { markupToHtml } from "./examMarkup";

const INPUT = "`num = int(input('Ədəd daxil edin: '))`";

test("inline code in a language is coloured: Python input(), int() and the string", () => {
  const html = markupToHtml(`A) ${INPUT}`, "python");
  assert.match(html, /<code>num = <span class="hljs-built_in">int<\/span>\(<span class="hljs-built_in">input<\/span>\(<span class="hljs-string">&#x27;Ədəd daxil edin: &#x27;<\/span>\)\)<\/code>/);
  // Aliases and fence names work the same.
  assert.equal(markupToHtml(INPUT, "py"), markupToHtml(INPUT, "python"));
});

test("inline code without a language stays plain: a short snippet is never guessed", () => {
  assert.equal(markupToHtml(INPUT), "<code>num = int(input('Ədəd daxil edin: '))</code>");
  assert.equal(inlineCodeHtml("x < 5", "text"), "<code>x &lt; 5</code>");
});

test("a field's block language: named, from the editor's HTML, or guessed", () => {
  assert.equal(blockLanguage("Nə çap olunur?\n```py\nprint(1)\n```"), "python");
  assert.equal(blockLanguage('<p>Kod:</p><pre><code class="language-cpp">int a;</code></pre>'), "cpp");
  assert.equal(blockLanguage("Nə çap olunur?\n```\nfor i in range(5):\n    print(i)\n```"), "python");
  assert.equal(blockLanguage("Yalnız `x = 1` var."), null);
  assert.equal(blockLanguage(""), null);
});

test("a question's language is its first code block's, wherever it is", () => {
  assert.equal(questionCodeLanguage({ prompt: "Nə çap olunur?", options: ["`a`", "`b`"], explanation: "```java\nint a = 1;\n```" }), "java");
  assert.equal(questionCodeLanguage({ prompt: "```python\nx = 1\n```", passage: "```cpp\nint a;\n```" }), "python");
  assert.equal(questionCodeLanguage({ prompt: "Sual", options: [{ l: "`a`", r: "```sql\nSELECT 1\n```" }] }), "sql");
});

test("without a block of its own, the test's most common language; none anywhere, none", () => {
  const block = (lang: string) => "```" + lang + "\nx\n```";
  const langs = codeLanguages([
    { prompt: block("python") },
    { prompt: "Hansı doğrudur?", options: [INPUT, "`print(num)`"] },
    { prompt: block("cpp") },
    { prompt: block("python") },
  ]);
  assert.deepEqual(langs, ["python", "python", "cpp", "python"]);
  assert.deepEqual(codeLanguages([{ prompt: "Sual", options: [INPUT] }]), [null]);
});

test("the server's code_lang is taken as is", () => {
  const qs = [{ prompt: "```cpp\nint a;\n```", code_lang: "python" }, { prompt: "Sual", code_lang: null }];
  assert.deepEqual(codeLanguages(qs), ["python", null]);
  assert.equal(codeLanguageAt(qs, 0), "python");
});
