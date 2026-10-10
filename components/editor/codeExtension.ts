import { Extension, type Editor } from "@tiptap/core";
import { CodeBlockLowlight } from "@tiptap/extension-code-block-lowlight";
import type { Node as PmNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { createLowlight } from "lowlight";
import { ALIASES, AUTO_LANGUAGES, AUTO_MIN_RELEVANCE, GRAMMARS, editorLanguage } from "@/lib/codeMarkup";

/**
 * The editor's code block, coloured while typing with the grammars the views
 * and exports use (lib/codeMarkup). The block keeps its language as
 * <pre><code class="language-cpp">, as StarterKit's block did, so saved
 * content reads the same. A block without one is guessed the way
 * highlightCode guesses it: the same languages, the same weakest guess.
 */

const lowlight = createLowlight(GRAMMARS);
const aliases: Record<string, string[]> = {};
for (const [alias, name] of Object.entries(ALIASES)) {
  if (alias !== name) (aliases[name] ??= []).push(alias);
}
lowlight.registerAlias(aliases);

type Root = ReturnType<typeof lowlight.highlightAuto>;

const guessing = {
  highlight: lowlight.highlight,
  listLanguages: lowlight.listLanguages,
  registered: lowlight.registered,
  highlightAuto(code: string): Root {
    const guess = lowlight.highlightAuto(code, { subset: AUTO_LANGUAGES });
    if ((guess.data?.relevance ?? 0) >= AUTO_MIN_RELEVANCE) return guess;

    return { type: "root", children: [{ type: "text", value: code }], data: { language: undefined, relevance: 0 } };
  },
};

export const CodeBlock = CodeBlockLowlight.configure({ lowlight: guessing });

/**
 * Inline code coloured in the question's language (lib/codeLanguage), as the
 * views and exports colour it. The field is told the language with
 * setInlineCodeLanguage; until then (and with none) inline code stays plain.
 */
type InlineState = { lang: string | null; decorations: DecorationSet };

const inlineKey = new PluginKey<InlineState>("inlineCodeColours");

type Hast = { type: string; value?: string; children?: Hast[]; properties?: { className?: string[] } };

/** The highlighted text as runs, each with the hljs-* classes around it. */
function runs(nodes: Hast[], classes: string[] = []): { text: string; classes: string[] }[] {
  return nodes.flatMap((n) => {
    const own = [...classes, ...(n.properties?.className ?? [])];
    return n.children ? runs(n.children, own) : [{ text: n.value ?? "", classes: own }];
  });
}

function inlineDecorations(doc: PmNode, lang: string | null): DecorationSet {
  if (!lang) return DecorationSet.empty;
  const decorations: Decoration[] = [];
  const colour = (from: number, text: string) => {
    let at = from;
    for (const run of runs(lowlight.highlight(lang, text).children as Hast[])) {
      if (run.classes.length) decorations.push(Decoration.inline(at, at + run.text.length, { class: run.classes.join(" ") }));
      at += run.text.length;
    }
  };

  doc.descendants((node, pos) => {
    if (!node.isTextblock || node.type.name === "codeBlock") return true;
    // One span of inline code may be several text nodes: coloured as one.
    let start = -1;
    let text = "";
    node.forEach((child, offset) => {
      if (child.isText && child.marks.some((m) => m.type.name === "code")) {
        if (start < 0) start = pos + 1 + offset;
        text += child.text ?? "";
      } else if (start >= 0) {
        colour(start, text);
        start = -1;
        text = "";
      }
    });
    if (start >= 0) colour(start, text);

    return false;
  });

  return DecorationSet.create(doc, decorations);
}

export const InlineCodeColours = Extension.create({
  name: "inlineCodeColours",
  addProseMirrorPlugins() {
    return [
      new Plugin<InlineState>({
        key: inlineKey,
        state: {
          init: () => ({ lang: null, decorations: DecorationSet.empty }),
          apply(tr, prev) {
            const asked = tr.getMeta(inlineKey) as string | null | undefined;
            const lang = asked === undefined ? prev.lang : asked;
            if (lang === prev.lang && !tr.docChanged) return prev;

            return { lang, decorations: inlineDecorations(tr.doc, lang) };
          },
        },
        props: { decorations: (state) => inlineKey.getState(state)?.decorations },
      }),
    ];
  },
});

/** Colour the field's inline code in `lang` (a fence name or alias), or not at all with null. */
export function setInlineCodeLanguage(editor: Editor, lang: string | null): void {
  const name = editorLanguage(lang);
  if (editor.isDestroyed || (inlineKey.getState(editor.state)?.lang ?? null) === name) return;
  editor.view.dispatch(editor.state.tr.setMeta(inlineKey, name));
}
