import { test } from "node:test";
import assert from "node:assert/strict";
import { clearedField, editorHtmlToMarkup, markupToEditorHtml, markupToHtml, paragraphBreaks } from "./examMarkup";

test("the editor's paragraphs keep their line breaks, as in the PDF and Word", () => {
  assert.equal(paragraphBreaks("<p>Birinci sətir</p><p>İkinci sətir</p>"), "<p>Birinci sətir<br>İkinci sətir</p>");
  // A blank line typed between them stays a blank line.
  assert.equal(paragraphBreaks("<p>a</p><p></p><p>b</p>"), "<p>a<br><br>b</p>");
  assert.equal(paragraphBreaks('<p>a</p>\n  <p class="x">b</p>'), "<p>a<br>b</p>");
  // One paragraph is untouched: it still renders inline beside the number.
  assert.equal(paragraphBreaks("<p>Tək sətir</p>"), "<p>Tək sətir</p>");
  // Blocks keep their own lines; code text is never read as a paragraph.
  assert.equal(paragraphBreaks("<p>Kod:</p><pre><code>&lt;/p&gt;&lt;p&gt;</code></pre>"), "<p>Kod:</p><pre><code>&lt;/p&gt;&lt;p&gt;</code></pre>");
});

test("plain markup (from the AI) keeps its line breaks too", () => {
  assert.equal(markupToHtml("a\nb"), "a<br />b");
});

test("a fill-in's answer from the one-line field is stored as plain markup", () => {
  assert.equal(editorHtmlToMarkup("<p>4</p>"), "4");
  assert.equal(editorHtmlToMarkup('<p><span data-latex="x^2" class="math-node"></span></p>'), "$x^2$");
  assert.equal(editorHtmlToMarkup('<p>a <span data-latex="\\frac{1}{2}&lt;x"></span> b</p>'), "a $\\frac{1}{2}<x$ b");
  assert.equal(editorHtmlToMarkup("<p>H<sub>2</sub>O, x<sup>2</sup></p>"), "H_{2}O, x^{2}");
  assert.equal(editorHtmlToMarkup("<p><code>a &lt; b</code> &amp; <strong>c</strong></p>"), "`a < b` & c");
  assert.equal(editorHtmlToMarkup("<p>a</p><p>b<br>c</p>"), "a\nb\nc");
  assert.equal(editorHtmlToMarkup("<p></p>"), "");
  // Plain text (an old answer, or the AI's) is left exactly as it is.
  assert.equal(editorHtmlToMarkup("x < 5 & $y$"), "x < 5 & $y$");
});

test("the markup round-trips through the editor's own HTML", () => {
  for (const markup of ["$x^2$", "H_{2}O", "`print(x)`", "a $\\sqrt{2}$ b"]) {
    assert.equal(editorHtmlToMarkup(`<p>${markupToEditorHtml(markup)}</p>`), markup);
  }
});

test("an emptied editor field is no text at all", () => {
  for (const empty of ["", "<p></p>", "<p><br></p>", "<p></p><p></p>"]) assert.equal(clearedField(empty), "");
  assert.equal(clearedField("<p>x</p>"), "<p>x</p>");
});
