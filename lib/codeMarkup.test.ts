import { test } from "node:test";
import assert from "node:assert/strict";
import { codeBlockHtml, highlightCode } from "./codeMarkup";

test("a code block without a language is guessed among school languages", () => {
  const cpp = highlightCode("int main() {\n  int a, b;\n  cin >> a >> b;\n  cout << a + b;\n  return 0;\n}", null);
  assert.match(cpp, /<span class="hljs-keyword">return<\/span>/);
  const pascal = highlightCode("var a: integer;\nbegin\n  readln(a);\n  writeln(a*2);\nend.", null);
  assert.match(pascal, /<span class="hljs-keyword">begin<\/span>/);
  const python = highlightCode("for i in range(5):\n    print(i)", null);
  assert.match(python, /<span class="hljs-keyword">for<\/span>/);
});

test("prose in a code block stays plain", () => {
  assert.equal(highlightCode("Bu sual haqqında düşünün.", null), "Bu sual haqqında düşünün.");
});

test("a named language and its aliases colour the same", () => {
  const code = "#include <iostream>\nint main() { return 0; }";
  assert.equal(highlightCode(code, "c"), highlightCode(code, "cpp"));
  assert.equal(highlightCode(code, "C++"), highlightCode(code, "cpp"));
  assert.match(codeBlockHtml(code, "cpp"), /^<pre class="fa-code"><code class="hljs">[\s\S]*hljs-keyword/);
});
