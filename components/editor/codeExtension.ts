import { CodeBlockLowlight } from "@tiptap/extension-code-block-lowlight";
import { createLowlight } from "lowlight";
import { ALIASES, AUTO_LANGUAGES, AUTO_MIN_RELEVANCE, GRAMMARS } from "@/lib/codeMarkup";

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
