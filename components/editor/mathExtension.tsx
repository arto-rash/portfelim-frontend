"use client";

import { useEffect, useRef, useState } from "react";
import { Node, mergeAttributes } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import katex from "@/lib/katex";
import { createMathField, focusAtEnd, hideKeyboard, inKeyboard, type MathFieldEl } from "./mathField";
import { MatrixBar } from "./MatrixBar";
import { hasMatrix, tidyFormula } from "@/lib/matrixLatex";

/**
 * A formula in the text. Clicked, it turns into a formula field right where
 * it stands — made exactly like the Σ dialog's (editor/mathField): on a phone
 * the math keyboard opens by itself. Return or a click elsewhere keeps the
 * change, Esc drops it, emptying it removes the formula.
 *
 * MathLive's on-screen keyboard lives outside the field and takes focus while
 * it is used; using it is still editing, so only a press outside both the
 * field and the keyboard ends the edit.
 */
function MathView({ node, selected, updateAttributes, deleteNode, editor, getPos }: NodeViewProps) {
  const latex = (node.attrs.latex as string) || "";
  const [editing, setEditing] = useState(false);
  const host = useRef<HTMLSpanElement>(null);
  const box = useRef<HTMLSpanElement>(null);
  const fieldRef = useRef<MathFieldEl | null>(null);

  useEffect(() => {
    if (!editing) return;
    let active = true;
    let mf: MathFieldEl | null = null;
    let done = false;
    let outside: ((e: PointerEvent) => void) | null = null;

    const finish = (keep: boolean) => {
      if (done || !mf) return;
      done = true;
      const value = tidyFormula(mf.value).trim();
      if (outside) document.removeEventListener("pointerdown", outside, true);
      hideKeyboard();
      setEditing(false);
      if (keep && value === "") deleteNode();
      else if (keep && value !== latex) updateAttributes({ latex: value });
      // The caret goes on after the formula, so typing simply continues.
      const pos = typeof getPos === "function" ? getPos() : undefined;
      if (typeof pos === "number") editor.chain().focus(keep && value === "" ? pos : pos + node.nodeSize).run();
    };

    createMathField(latex, {
      onCommit: () => finish(true),
      style: {
        display: "inline-block",
        minWidth: "3em",
        fontSize: "1.05em",
        padding: "0 4px",
        border: "1px solid var(--color-brand-500, #6366f1)",
        borderRadius: "6px",
      },
    }).then((field) => {
      if (!active || !host.current) return;
      mf = field;
      fieldRef.current = field;
      mf.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          finish(false);
        }
      });
      // Focus going to the on-screen keyboard is not leaving the formula; anywhere else is.
      mf.addEventListener("focusout", (e) => {
        if (inKeyboard(e.relatedTarget)) return;
        setTimeout(() => {
          const now = document.activeElement;
          if (!done && now !== mf && !inKeyboard(now)) finish(true);
        }, 0);
      });
      // While the keyboard holds focus, a press elsewhere on the page still ends the edit.
      outside = (e: PointerEvent) => {
        const target = e.target as HTMLElement | null;
        if (inKeyboard(e.target) || (target && (mf?.contains(target) || target === mf || box.current?.contains(target)))) return;
        finish(true);
      };
      document.addEventListener("pointerdown", outside, true);
      host.current.replaceChildren(mf);
      focusAtEnd(mf);
    });
    return () => {
      active = false;
      if (outside) document.removeEventListener("pointerdown", outside, true);
    };
    // Set up once per editing session; the latest props are read when it ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  if (editing) {
    return (
      <NodeViewWrapper as="span" className="math-node-wrap">
        <span ref={box} contentEditable={false} className={hasMatrix(latex) ? "inline-flex max-w-full flex-col align-middle" : "contents"}>
          {hasMatrix(latex) && <MatrixBar field={() => fieldRef.current} />}
          <span ref={host} className="math-node math-node--editing" />
        </span>
      </NodeViewWrapper>
    );
  }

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
        title={editor.isEditable ? "✎" : undefined}
        onMouseUp={() => {
          if (!editor.isEditable) return;
          // A chemistry formula: selected, and the field opens its chemistry dialog.
          if (/^\s*\\ce\s*\{/.test(latex)) {
            const pos = typeof getPos === "function" ? getPos() : undefined;
            if (typeof pos === "number") editor.commands.setNodeSelection(pos);
            editor.view.dom.dispatchEvent(new CustomEvent("chem-edit", { bubbles: true }));
            return;
          }
          setEditing(true);
        }}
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
    return ReactNodeViewRenderer(MathView, {
      // Keys and clicks inside the formula field are the field's, not the text editor's.
      stopEvent: ({ event }) => !!(event.target as HTMLElement | null)?.closest?.("math-field, .math-node--editing"),
      ignoreMutation: () => true,
    });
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
