"use client";

import { useEffect, useRef, useState } from "react";
import { Node, mergeAttributes } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import katex from "katex";

type Field = HTMLElement & { value: string; executeCommand?: (cmd: string) => void; menuItems?: unknown[] };

/**
 * A formula in the text. Clicked, it turns into a formula field right where
 * it stands (MathLive, as in the Σ dialog): Enter or a click elsewhere keeps
 * the change, Esc drops it, emptying it removes the formula.
 *
 * MathLive's on-screen keyboard lives outside the field and takes focus while
 * it is used; using it is still editing, so only a press outside both the
 * field and the keyboard ends the edit.
 */

/** Inside MathLive's on-screen keyboard (it is added to the page, not the field). */
const inKeyboard = (el: EventTarget | null) => !!(el as Element | null)?.closest?.(".ML__keyboard");

function hideKeyboard() {
  try {
    (window as unknown as { mathVirtualKeyboard?: { hide?: () => void } }).mathVirtualKeyboard?.hide?.();
  } catch {
    /* no keyboard */
  }
}
function MathView({ node, selected, updateAttributes, deleteNode, editor, getPos }: NodeViewProps) {
  const latex = (node.attrs.latex as string) || "";
  const [editing, setEditing] = useState(false);
  const host = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!editing) return;
    let active = true;
    let mf: Field | null = null;
    let done = false;
    let outside: ((e: PointerEvent) => void) | null = null;

    const finish = (keep: boolean) => {
      if (done || !mf) return;
      done = true;
      const value = mf.value.trim();
      if (outside) document.removeEventListener("pointerdown", outside, true);
      hideKeyboard();
      setEditing(false);
      if (keep && value === "") deleteNode();
      else if (keep && value !== latex) updateAttributes({ latex: value });
      // The caret goes on after the formula, so typing simply continues.
      const pos = typeof getPos === "function" ? getPos() : undefined;
      if (typeof pos === "number") editor.chain().focus(keep && value === "" ? pos : pos + node.nodeSize).run();
    };

    import("mathlive").then((mod) => {
      if (!active || !host.current) return;
      const MFE = (mod as { MathfieldElement?: { fontsDirectory: string | null; soundsDirectory: string | null } }).MathfieldElement;
      if (MFE) {
        MFE.fontsDirectory = "https://cdn.jsdelivr.net/npm/mathlive/dist/fonts/";
        MFE.soundsDirectory = null;
      }
      mf = document.createElement("math-field") as Field;
      mf.value = latex;
      mf.setAttribute("math-virtual-keyboard-policy", "manual");
      mf.style.display = "inline-block";
      mf.style.minWidth = "3em";
      mf.style.fontSize = "1.05em";
      mf.style.padding = "0 4px";
      mf.style.border = "1px solid var(--color-brand-500, #6366f1)";
      mf.style.borderRadius = "6px";
      mf.style.setProperty("--contains-highlight-background-color", "transparent");
      mf.style.setProperty("--selection-background-color", "var(--brand-100)");
      try {
        mf.menuItems = [];
      } catch {
        /* older MathLive */
      }
      mf.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          finish(true);
        } else if (e.key === "Escape") {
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
        if (inKeyboard(e.target) || (target && (mf?.contains(target) || target === mf || host.current?.contains(target)))) return;
        finish(true);
      };
      document.addEventListener("pointerdown", outside, true);
      host.current.replaceChildren(mf);
      requestAnimationFrame(() => {
        mf?.focus();
        try {
          mf?.executeCommand?.("moveToMathfieldEnd");
        } catch {
          /* noop */
        }
      });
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
        <span ref={host} contentEditable={false} className="math-node math-node--editing" />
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
        onMouseUp={() => editor.isEditable && setEditing(true)}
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
