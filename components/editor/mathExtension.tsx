"use client";

import { Node, mergeAttributes } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import katex from "katex";

function MathView({ node, selected }: NodeViewProps) {
  const latex = (node.attrs.latex as string) || "";
  let html = "";
  try {
    html = katex.renderToString(latex, { throwOnError: false, displayMode: false });
  } catch {
    html = "";
  }

  return (
    <NodeViewWrapper as="span" className="math-node-wrap">
      <span
        contentEditable={false}
        className={`math-node${selected ? " math-node--selected" : ""}`}
        dangerouslySetInnerHTML={{ __html: html || `$${latex}$` }}
      />
    </NodeViewWrapper>
  );
}

/** Inline equation node. Stores LaTeX in data-latex; renders with KaTeX. */
export const MathInline = Node.create({
  name: "mathInline",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      latex: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-latex") || "",
        renderHTML: (attrs) => ({ "data-latex": attrs.latex }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-latex]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["span", mergeAttributes(HTMLAttributes, { class: "math-node" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(MathView);
  },

  // Backspace right after an equation deletes it in one press (and Delete before it).
  addKeyboardShortcuts() {
    return {
      Backspace: () => {
        const { selection } = this.editor.state;
        const { $from, empty } = selection;
        if (empty && $from.nodeBefore?.type.name === this.name) {
          return this.editor
            .chain()
            .deleteRange({ from: $from.pos - $from.nodeBefore.nodeSize, to: $from.pos })
            .run();
        }
        return false;
      },
      Delete: () => {
        const { selection } = this.editor.state;
        const { $from, empty } = selection;
        if (empty && $from.nodeAfter?.type.name === this.name) {
          return this.editor
            .chain()
            .deleteRange({ from: $from.pos, to: $from.pos + $from.nodeAfter.nodeSize })
            .run();
        }
        return false;
      },
    };
  },
});
