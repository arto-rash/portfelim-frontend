"use client";

import "katex/dist/katex.min.css";
import { memo, useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { Extension } from "@tiptap/core";
import Placeholder from "@tiptap/extension-placeholder";
import { Fragment, Slice, type Node as PmNode, type Schema } from "@tiptap/pm/model";
import { Plugin } from "@tiptap/pm/state";
import StarterKit from "@tiptap/starter-kit";
import Superscript from "@tiptap/extension-superscript";
import Subscript from "@tiptap/extension-subscript";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Table from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";
import {
  Bold,
  Italic,
  Underline as UnderlineIcon,
  Strikethrough,
  Code,
  SquareCode,
  Superscript as SupIcon,
  Subscript as SubIcon,
  List,
  ListOrdered,
  Quote,
  Table as TableIcon,
  Link2,
  Minus,
  Sigma,
  FlaskConical,
  Brackets,
  Plus,
  Trash2,
  ImageIcon,
  Loader2,
} from "lucide-react";
import { MathInline } from "./editor/mathExtension";
import { PICTURE_WIDTHS, PictureInline } from "./editor/pictureExtension";
import { CodeBlock, InlineCodeColours, setInlineCodeLanguage } from "./editor/codeExtension";
import { useCodeLanguage } from "./CodeLanguage";
import { api } from "@/lib/api";
import { MathInput } from "./MathInput";
import { ChemModalBody, chemText } from "@/components/editor/ChemModal";
import { tidyChem } from "@/lib/katex";
import { augmentedLatex, identityLatex, matrixLatex, tidyFormula, type Brackets as MatrixBrackets } from "@/lib/matrixLatex";
import { looksLikeHtml, markupToEditorHtml } from "@/lib/examMarkup";
import { ALIASES, CODE_LANGUAGES } from "@/lib/codeMarkup";
import { useI18n } from "@/lib/i18n";

/**
 * The one text field of the question editor, in two sizes:
 *
 * - Block (default): the question, the reading passage, the model answer and
 *   the explanation — formulas, code blocks (coloured), inline code, lists,
 *   tables, pictures (with `pictures`), bold/italic/sup/sub.
 * - Line (`compact`): choices, matching sides, ordering items, a fill-in's
 *   answers — formulas, inline code, bold/italic/sup/sub, one paragraph.
 *   Lists, code blocks, tables and quotes cannot get in: their shortcuts do
 *   nothing, Enter is a line break, and pasted blocks become lines.
 *
 * The toolbar shows only while the field is being edited, right under it,
 * so the field never moves and nothing above it is covered; on a phone it is
 * one row that scrolls sideways, with finger-sized buttons.
 */
type Props = {
  value: string;
  onChange: (value: string) => void;
  /** Block size only: the empty field is this many lines tall. */
  rows?: number;
  /** Shown in the empty field, and its accessible name. */
  placeholder?: string;
  className?: string;
  compact?: boolean;
  /** Allow pictures inside the text (uploaded to our store): question text and explanations. */
  pictures?: boolean;
};

function toEditorHtml(value: string): string {
  return looksLikeHtml(value) ? value : markupToEditorHtml(value);
}

// Backspace at the very start of a list item lifts it out of the list (so an
// empty/first bullet escapes to a normal paragraph instead of staying indented).
const ListEscape = Extension.create({
  name: "listEscape",
  addKeyboardShortcuts() {
    const liftOut = () => {
      const { selection } = this.editor.state;
      const { $from, empty } = selection;
      if (!empty || $from.parentOffset !== 0) return false;
      if (!this.editor.isActive("listItem")) return false;
      return this.editor.chain().liftListItem("listItem").run();
    };
    return { Backspace: liftOut };
  },
});

/** Pasted or dropped blocks (paragraphs, lists, code, tables) as lines of one paragraph. */
function asOneLine(slice: Slice, schema: Schema): Slice {
  const only = slice.content.childCount === 1 ? slice.content.firstChild : null;
  if (!slice.content.firstChild?.isBlock || only?.type.name === "paragraph") return slice;

  const inline: PmNode[] = [];
  const lineBreak = () => {
    if (inline.length) inline.push(schema.nodes.hardBreak.create());
  };
  slice.content.descendants((node) => {
    if (node.type.name === "codeBlock") {
      // Each line of the code as inline code.
      for (const line of node.textContent.split("\n")) {
        lineBreak();
        if (line) inline.push(schema.text(line, [schema.marks.code.create()]));
      }
      return false;
    }
    if (node.isTextblock) {
      lineBreak();
      node.forEach((child) => void inline.push(child));
      return false;
    }
    return true;
  });

  return inline.length ? new Slice(Fragment.from(schema.nodes.paragraph.create(null, inline)), 1, 1) : Slice.empty;
}

// The line size: one paragraph. The schema is the block size's (so a choice
// saved with a code block in it still opens whole), but nothing makes a block.
const LineOnly = Extension.create({
  name: "lineOnly",
  priority: 1000,
  addKeyboardShortcuts() {
    const nothing = () => true;
    return {
      Enter: () => this.editor.commands.setHardBreak(),
      "Mod-Enter": () => this.editor.commands.setHardBreak(),
      "Mod-Shift-7": nothing, // numbered list
      "Mod-Shift-8": nothing, // bullet list
      "Mod-Shift-b": nothing, // quote
      "Mod-Alt-c": nothing, // code block
      Tab: nothing,
    };
  },
  addProseMirrorPlugins() {
    return [new Plugin({ props: { transformPasted: (slice, view) => asOneLine(slice, view.state.schema) } })];
  },
});

/** Whether a pointer is down anywhere on the page (a field losing focus to a press waits for it to end). */
let pressing = false;
if (typeof document !== "undefined") {
  document.addEventListener("pointerdown", () => (pressing = true), true);
  document.addEventListener("pointerup", () => setTimeout(() => (pressing = false), 0), true);
  document.addEventListener("pointercancel", () => (pressing = false), true);
}

function RichFieldInner({ value, onChange, className, compact = false, pictures = false, placeholder = "", rows }: Props) {
  const { t } = useI18n();
  const [eq, setEq] = useState({ open: false, latex: "", editing: false });
  const [chem, setChem] = useState({ open: false, text: "", editing: false });
  const [link, setLink] = useState({ open: false, url: "" });
  const [tableGrid, setTableGrid] = useState(false);
  const [matrixGrid, setMatrixGrid] = useState(false);
  const [picture, setPicture] = useState<{ busy: boolean; error: string }>({ busy: false, error: "" });
  const pictureInput = useRef<HTMLInputElement>(null);
  // The editor's paste and drop handlers are fixed when it is made; they reach the upload through this.
  const uploadRef = useRef<(file: File, at?: number) => void>(() => {});
  const picturesRef = useRef(pictures);
  // Toolbar is shown only while this field (editor or its toolbar) has focus,
  // so a page full of questions isn't a wall of toolbars.
  const [focused, setFocused] = useState(false);

  // Keep onChange in a ref so the editor always calls the latest one without the
  // component depending on its identity — lets us memo away sibling re-renders.
  const onChangeRef = useRef(onChange);
  const placeholderRef = useRef(placeholder);

  const editor = useEditor({
    immediatelyRender: false,
    // No markdown auto-formatting: typing "`", "```", "- ", "> " etc. must NOT
    // transform the text (it surprised teachers and mangled formulas). All
    // formatting is explicit via the toolbar.
    enableInputRules: false,
    enablePasteRules: false,
    extensions: [
      // Code blocks keep a language ("language-python"), which the views and
      // exports highlight by; the editor colours them as they are typed.
      StarterKit.configure({ heading: false, codeBlock: false }),
      CodeBlock,
      InlineCodeColours,
      Underline,
      Link.configure({ openOnClick: false, autolink: false, HTMLAttributes: { rel: "noopener noreferrer" } }),
      Superscript,
      Subscript,
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      MathInline,
      PictureInline,
      ListEscape,
      Placeholder.configure({ placeholder: () => placeholderRef.current }),
      ...(compact ? [LineOnly] : []),
    ],
    // A picture pasted or dropped in is uploaded to our store and placed where it lands.
    editorProps: {
      attributes: {
        class: compact ? "rich-line" : "rich-block",
        ...(placeholder ? { "aria-label": placeholder } : {}),
        // A block field is as tall as the lines it is for, before anything is typed.
        ...(!compact && rows ? { style: `min-height: calc(${rows} * 1.6em + 1rem)` } : {}),
      },
      handlePaste: (_view, event) => {
        const file = [...(event.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
        if (!file || !picturesRef.current) return false;
        uploadRef.current(file);
        return true;
      },
      handleDrop: (view, event) => {
        const file = [...((event as DragEvent).dataTransfer?.files ?? [])].find((f) => f.type.startsWith("image/"));
        if (!file || !picturesRef.current) return false;
        // Where it was dropped, not where the cursor happened to be.
        const at = view.posAtCoords({ left: (event as DragEvent).clientX, top: (event as DragEvent).clientY })?.pos;
        uploadRef.current(file, at);
        return true;
      },
    },
    content: toEditorHtml(value),
    onUpdate: ({ editor }) => onChangeRef.current(editor.getHTML()),
  });

  useEffect(() => {
    if (!editor) return;
    const incoming = toEditorHtml(value);
    if (!editor.isFocused && incoming !== editor.getHTML()) {
      editor.commands.setContent(incoming, false);
    }
  }, [value, editor]);

  // Inline code takes the question's language (components/CodeLanguage), live:
  // a code block added anywhere in the question recolours every field of it.
  const codeLang = useCodeLanguage();
  useEffect(() => {
    if (editor) setInlineCodeLanguage(editor, codeLang);
  }, [editor, codeLang]);

  // The editor reads these through refs: always the latest callback, setting and upload.
  useEffect(() => {
    onChangeRef.current = onChange;
    picturesRef.current = pictures;
    if (placeholderRef.current !== placeholder) {
      placeholderRef.current = placeholder;
      // The placeholder is drawn by a decoration: redraw it in the new words.
      if (editor && !editor.isDestroyed) editor.view.dispatch(editor.state.tr);
    }
    uploadRef.current = (file, at) => void uploadPicture(file, at);
  });

  // A chemistry formula clicked in the text opens the chemistry dialog (the formula keyboard cannot edit \ce).
  useEffect(() => {
    if (!editor) return;
    const dom = editor.view.dom;
    const onChem = () => setChem({ open: true, editing: true, text: chemText((editor.getAttributes("mathInline").latex as string) || "") ?? "" });
    dom.addEventListener("chem-edit", onChem);
    return () => dom.removeEventListener("chem-edit", onChem);
  }, [editor]);

  if (!editor) return null;
  const e = editor;

  function openChem() {
    const active = e.isActive("mathInline") && chemText((e.getAttributes("mathInline").latex as string) || "") !== null;
    setChem({ open: true, editing: active, text: active ? (chemText(e.getAttributes("mathInline").latex as string) ?? "") : "" });
  }
  function submitChem() {
    const text = tidyChem(chem.text.trim());
    if (text) {
      const latex = `\\ce{${text}}`;
      if (chem.editing) e.chain().focus().updateAttributes("mathInline", { latex }).run();
      else e.chain().focus().insertContent({ type: "mathInline", attrs: { latex } }).run();
    }
    setChem((c) => ({ ...c, open: false }));
  }
  function openEquation() {
    // A chemistry formula is edited in its own dialog.
    if (e.isActive("mathInline") && chemText((e.getAttributes("mathInline").latex as string) || "") !== null) return openChem();
    const active = e.isActive("mathInline");
    setEq({ open: true, editing: active, latex: active ? (e.getAttributes("mathInline").latex as string) || "" : "" });
  }
  function submitEquation() {
    const latex = tidyFormula(eq.latex).trim();
    if (latex) {
      if (eq.editing) e.chain().focus().updateAttributes("mathInline", { latex }).run();
      else e.chain().focus().insertContent({ type: "mathInline", attrs: { latex } }).run();
    }
    setEq((s) => ({ ...s, open: false }));
  }

  /** Our copy of the picture (resized, checked — the same upload as figure pictures), placed at the cursor. */
  async function uploadPicture(file: File, at?: number) {
    if (file.size > 5 * 1024 * 1024) {
      setPicture({ busy: false, error: t("pic_too_big") });
      return;
    }
    if (!editor) return;
    setPicture({ busy: true, error: "" });
    try {
      const form = new FormData();
      form.append("file", file);
      const stored = await api.uploadFigurePicture(form);
      const width = Math.min(PICTURE_WIDTHS.m, stored.width ?? PICTURE_WIDTHS.m);
      const node = { type: "pictureInline", attrs: { file: stored.file, width } };
      if (at !== undefined) editor.chain().focus().insertContentAt(Math.min(at, editor.state.doc.content.size), node).run();
      else editor.chain().focus().insertContent(node).run();
      setPicture({ busy: false, error: "" });
    } catch {
      setPicture({ busy: false, error: t("fig_picture_failed") });
    }
  }
  function openLink() {
    setLink({ open: true, url: (e.getAttributes("link").href as string) || "" });
  }
  function submitLink() {
    const url = link.url.trim();
    if (url) e.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
    else e.chain().focus().extendMarkRange("link").unsetLink().run();
    setLink({ open: false, url: "" });
  }

  const keep = (ev: React.MouseEvent) => ev.preventDefault();
  const tableActive = !compact && e.isActive("table");
  const codeBlockActive = !compact && e.isActive("codeBlock");
  const pictureActive = e.isActive("pictureInline");

  return (
    <div
      className={className}
      onFocus={() => setFocused(true)}
      onBlur={(ev) => {
        if (ev.currentTarget.contains(ev.relatedTarget as Node)) return;
        const close = () => {
          setFocused(false);
          setTableGrid(false);
          setMatrixGrid(false);
        };
        // A press elsewhere takes the focus on its way down: the toolbar goes once the press is over,
        // or the page under the finger would jump up and the tap land on something else.
        if (pressing) document.addEventListener("pointerup", () => setTimeout(close, 0), { once: true, capture: true });
        else close();
      }}
    >
      <div className="flex min-w-0 flex-col">
        {focused && (
          // Opens under the field (order-last): the field itself never moves,
          // and nothing above it — the previous option, a label — gets covered.
          // Reversed, so the main row sits right under the field and its extra
          // rows (table, code language, picture size) follow.
          // preventDefault on mousedown keeps the editor focused when a button
          // is pressed (so the toolbar doesn't vanish mid-click).
          <div className="order-last mt-1 flex min-w-0 flex-col-reverse items-start gap-1">
            {matrixGrid && (
              <MatrixPicker
                onPick={(latex) => {
                  // Opens in the formula window with empty cells: Tab goes cell to cell.
                  setMatrixGrid(false);
                  setEq({ open: true, editing: false, latex });
                }}
                onClose={() => setMatrixGrid(false)}
              />
            )}
            {tableGrid && (
              <TableGridPicker
                onPick={(r, c) => {
                  e.chain().focus().insertTable({ rows: r, cols: c, withHeaderRow: true }).run();
                  setTableGrid(false);
                }}
                onClose={() => setTableGrid(false)}
              />
            )}
            {tableActive && <TableControls editor={e} t={t} />}
            {codeBlockActive && <CodeLanguage editor={e} t={t} />}
            {pictureActive && (
              <div className={SUB_ROW} onMouseDown={keep}>
                {(Object.entries(PICTURE_WIDTHS) as [keyof typeof PICTURE_WIDTHS, number][]).map(([size, width]) => (
                  <button
                    key={size}
                    type="button"
                    onClick={() => e.chain().focus().updateAttributes("pictureInline", { width }).run()}
                    className={`${SUB_BTN} border ${e.getAttributes("pictureInline").width === width ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 bg-white"}`}
                  >
                    {t(`pic_size_${size}` as "pic_size_s")}
                  </button>
                ))}
                <button type="button" onClick={() => e.chain().focus().deleteSelection().run()} className={`${SUB_BTN} text-slate-500 hover:text-red-600`}>
                  <Trash2 size={14} /> {t("fig_remove")}
                </button>
              </div>
            )}

            <div
              role="toolbar"
              aria-label={t("editor_toolbar")}
              className="flex w-max max-w-full items-center gap-0.5 overflow-x-auto overscroll-x-contain rounded-lg border border-slate-200 bg-white p-0.5 shadow-md [scrollbar-width:none] md:flex-wrap md:overflow-visible [&::-webkit-scrollbar]:hidden"
              onMouseDown={keep}
            >
              {/* Formula (and picture) first: on a phone the row scrolls, and these are what fields need most. */}
              <Btn active={e.isActive("mathInline")} onClick={openEquation} title={t("tt_equation")}>
                <Sigma size={16} />
              </Btn>
              <Btn active={chem.open} onClick={openChem} title={t("tt_chem")}>
                <FlaskConical size={16} />
              </Btn>
              <span data-matrix-toggle className="contents">
                <Btn active={matrixGrid} onClick={() => setMatrixGrid((v) => !v)} title={t("tt_matrix")}>
                  <Brackets size={16} />
                </Btn>
              </span>
              {pictures && (
                <Btn active={pictureActive} onClick={() => pictureInput.current?.click()} title={t("tt_picture")}>
                  {picture.busy ? <Loader2 size={16} className="animate-spin" /> : <ImageIcon size={16} />}
                </Btn>
              )}
              <Sep />
              <Btn active={e.isActive("bold")} onClick={() => e.chain().focus().toggleBold().run()} title={t("tt_bold")}>
                <Bold size={16} />
              </Btn>
              <Btn active={e.isActive("italic")} onClick={() => e.chain().focus().toggleItalic().run()} title={t("tt_italic")}>
                <Italic size={16} />
              </Btn>
              <Btn active={e.isActive("superscript")} onClick={() => e.chain().focus().toggleSuperscript().run()} title={t("tt_sup")}>
                <SupIcon size={16} />
              </Btn>
              <Btn active={e.isActive("subscript")} onClick={() => e.chain().focus().toggleSubscript().run()} title={t("tt_sub")}>
                <SubIcon size={16} />
              </Btn>
              <Btn active={e.isActive("code")} onClick={() => e.chain().focus().toggleCode().run()} title={t("tt_code")}>
                <Code size={16} />
              </Btn>

              {!compact && (
                <>
                  <Btn active={e.isActive("codeBlock")} onClick={() => e.chain().focus().toggleCodeBlock().run()} title={t("tt_code_block")}>
                    <SquareCode size={16} />
                  </Btn>
                  <Sep />
                  <Btn active={e.isActive("underline")} onClick={() => e.chain().focus().toggleUnderline().run()} title={t("tt_underline")}>
                    <UnderlineIcon size={16} />
                  </Btn>
                  <Btn active={e.isActive("strike")} onClick={() => e.chain().focus().toggleStrike().run()} title={t("tt_strike")}>
                    <Strikethrough size={16} />
                  </Btn>
                  <Sep />
                  <Btn active={e.isActive("bulletList")} onClick={() => e.chain().focus().toggleBulletList().run()} title={t("tt_bullet")}>
                    <List size={16} />
                  </Btn>
                  <Btn active={e.isActive("orderedList")} onClick={() => e.chain().focus().toggleOrderedList().run()} title={t("tt_ordered")}>
                    <ListOrdered size={16} />
                  </Btn>
                  <Btn active={e.isActive("blockquote")} onClick={() => e.chain().focus().toggleBlockquote().run()} title={t("tt_quote")}>
                    <Quote size={16} />
                  </Btn>
                  <Sep />
                  <span data-table-toggle className="contents">
                    <Btn active={e.isActive("table") || tableGrid} onClick={() => setTableGrid((v) => !v)} title={t("tt_table")}>
                      <TableIcon size={16} />
                    </Btn>
                  </span>
                  <Btn active={e.isActive("link")} onClick={openLink} title={t("tt_link")}>
                    <Link2 size={16} />
                  </Btn>
                  <Btn onClick={() => e.chain().focus().setHorizontalRule().run()} title={t("tt_divider")}>
                    <Minus size={16} />
                  </Btn>
                </>
              )}
            </div>
          </div>
        )}
        <input
          ref={pictureInput}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="hidden"
          onChange={(ev) => {
            const file = ev.target.files?.[0];
            ev.target.value = "";
            if (file) void uploadPicture(file);
          }}
        />

        <div className="rounded-[var(--radius-control)] border border-line-strong bg-surface transition-colors focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-100">
          <EditorContent editor={editor} />
        </div>
      </div>
      {picture.error && (
        <p className="mt-1 text-xs text-red-600" role="alert">
          {picture.error}
        </p>
      )}

      {eq.open && (
        <EquationModal
          latex={eq.latex}
          editing={eq.editing}
          onChange={(latex) => setEq((s) => ({ ...s, latex }))}
          onSubmit={submitEquation}
          onClose={() => setEq((s) => ({ ...s, open: false }))}
        />
      )}
      {chem.open && (
        <Modal onClose={() => setChem((c) => ({ ...c, open: false }))}>
          <h3 className="text-sm font-semibold text-slate-800">{chem.editing ? t("chem_edit") : t("chem_insert")}</h3>
          <ChemModalBody text={chem.text} onChange={(text) => setChem((c) => ({ ...c, text }))} onSubmit={submitChem} />
          <ModalButtons onClose={() => setChem((c) => ({ ...c, open: false }))} onSubmit={submitChem} submitLabel={chem.editing ? t("update_btn") : t("insert_btn")} cancel={t("cancel")} />
        </Modal>
      )}
      {link.open && (
        <LinkModal
          url={link.url}
          onChange={(url) => setLink((s) => ({ ...s, url }))}
          onSubmit={submitLink}
          onClose={() => setLink({ open: false, url: "" })}
        />
      )}
    </div>
  );
}

// Memoized on content (not onChange identity) so typing in one field doesn't
// re-render every other RichField on the page — the editor reads onChange via a ref.
export const RichField = memo(
  RichFieldInner,
  (a, b) =>
    a.value === b.value &&
    a.compact === b.compact &&
    a.pictures === b.pictures &&
    a.className === b.className &&
    a.placeholder === b.placeholder &&
    a.rows === b.rows,
);

// Finger-sized (44px) on a phone, the compact 32px on a computer.
const SUB_ROW = "flex max-w-full flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 text-xs text-slate-600 shadow-md";
const SUB_BTN = "inline-flex min-h-11 items-center gap-1 rounded-md px-3 text-xs font-medium hover:bg-white md:min-h-8 md:px-2";

function Btn({
  children,
  onClick,
  active,
  title,
}: {
  children: React.ReactNode;
  onClick: () => void;
  active?: boolean;
  title?: string;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      onClick={onClick}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-md md:h-8 md:w-8 ${
        active ? "bg-brand-100 text-brand-700" : "text-slate-600 hover:bg-slate-100"
      }`}
    >
      {children}
    </button>
  );
}

function Sep() {
  return <span className="mx-0.5 h-6 w-px shrink-0 bg-slate-200 md:h-5" aria-hidden />;
}

function TableGridPicker({ onPick, onClose }: { onPick: (r: number, c: number) => void; onClose: () => void }) {
  const [hover, setHover] = useState({ r: 1, c: 1 });
  const N = 8;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function onDoc(ev: MouseEvent) {
      const target = ev.target as Element | null;
      // The table button toggles it itself.
      if (target?.closest?.("[data-table-toggle]")) return;
      if (ref.current && !ref.current.contains(target as Node)) onClose();
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [onClose]);
  return (
    <div ref={ref} className="rounded-lg border border-slate-200 bg-white p-2 shadow-lg" onMouseDown={(ev) => ev.preventDefault()}>
      {/* Cells big enough for a finger on a phone. */}
      <div className="grid grid-cols-[repeat(8,1.75rem)] gap-1 md:grid-cols-[repeat(8,1rem)]">
        {Array.from({ length: N * N }).map((_, i) => {
          const r = Math.floor(i / N) + 1;
          const c = (i % N) + 1;
          const on = r <= hover.r && c <= hover.c;
          return (
            <button
              key={i}
              type="button"
              aria-label={`${r} × ${c}`}
              onMouseEnter={() => setHover({ r, c })}
              onClick={() => onPick(r, c)}
              className={`h-7 w-7 rounded-[3px] border md:h-4 md:w-4 md:rounded-[2px] ${
                on ? "border-brand-500 bg-brand-300" : "border-slate-200 bg-white"
              }`}
            />
          );
        })}
      </div>
      <p className="mt-1.5 text-center text-xs text-slate-500">
        {hover.r} × {hover.c}
      </p>
    </div>
  );
}

/**
 * A matrix by size, like the table grid: pick the brackets — ( ), [ ] or
 * | | for a determinant — then the size. The usual shapes are one tap away.
 */
function MatrixPicker({ onPick, onClose }: { onPick: (latex: string) => void; onClose: () => void }) {
  const { t } = useI18n();
  const [hover, setHover] = useState({ r: 2, c: 2 });
  const [brackets, setBrackets] = useState<MatrixBrackets>("p");
  const N = 5;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function onDoc(ev: MouseEvent) {
      const target = ev.target as Element | null;
      if (target?.closest?.("[data-matrix-toggle]")) return;
      if (ref.current && !ref.current.contains(target as Node)) onClose();
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [onClose]);
  const chip = (on: boolean) =>
    `inline-flex min-h-11 min-w-11 items-center justify-center rounded-md border px-2 text-sm md:min-h-8 md:min-w-8 ${on ? "border-brand-500 bg-brand-50 text-brand-700" : "border-slate-200 bg-white text-slate-600"}`;
  return (
    <div ref={ref} className="rounded-lg border border-slate-200 bg-white p-2 shadow-lg" onMouseDown={(ev) => ev.preventDefault()}>
      <div className="mb-2 flex gap-1">
        {([["p", "( )"], ["b", "[ ]"], ["v", "| |"]] as const).map(([k, label]) => (
          <button key={k} type="button" title={k === "v" ? t("mx_det") : undefined} onClick={() => setBrackets(k)} className={chip(brackets === k)}>
            {label}
          </button>
        ))}
      </div>
      <div className="grid grid-cols-[repeat(5,2.25rem)] gap-1 md:grid-cols-[repeat(5,1.25rem)]">
        {Array.from({ length: N * N }).map((_, i) => {
          const r = Math.floor(i / N) + 1;
          const c = (i % N) + 1;
          const on = r <= hover.r && c <= hover.c;
          return (
            <button
              key={i}
              type="button"
              aria-label={`${r} × ${c}`}
              onMouseEnter={() => setHover({ r, c })}
              onClick={() => onPick(matrixLatex(r, c, brackets))}
              className={`h-9 w-9 rounded-[3px] border md:h-5 md:w-5 ${on ? "border-brand-500 bg-brand-300" : "border-slate-200 bg-white"}`}
            />
          );
        })}
      </div>
      <p className="mt-1.5 text-center text-xs text-slate-500">
        {hover.r} × {hover.c}
      </p>
      <div className="mt-2 flex flex-wrap gap-1 border-t border-slate-100 pt-2">
        <button type="button" className={chip(false)} onClick={() => onPick(matrixLatex(3, 1, brackets))}>
          {t("mx_vector")}
        </button>
        <button type="button" className={chip(false)} onClick={() => onPick(augmentedLatex(3, 3))}>
          {t("mx_augmented")}
        </button>
        <button type="button" className={chip(false)} onClick={() => onPick(identityLatex(3, brackets === "v" ? "p" : brackets))}>
          {t("mx_identity")}
        </button>
      </div>
    </div>
  );
}

function TableControls({ editor, t }: { editor: Editor; t: (k: never) => string }) {
  const tt = t as unknown as (k: string) => string;
  return (
    <div className={SUB_ROW} onMouseDown={(ev) => ev.preventDefault()}>
      <button type="button" className={SUB_BTN} onClick={() => editor.chain().focus().addRowAfter().run()}>
        <Plus size={14} /> {tt("tbl_row")}
      </button>
      <button type="button" className={SUB_BTN} onClick={() => editor.chain().focus().addColumnAfter().run()}>
        <Plus size={14} /> {tt("tbl_col")}
      </button>
      <button type="button" className={SUB_BTN} onClick={() => editor.chain().focus().deleteRow().run()}>
        <Minus size={14} /> {tt("tbl_row")}
      </button>
      <button type="button" className={SUB_BTN} onClick={() => editor.chain().focus().deleteColumn().run()}>
        <Minus size={14} /> {tt("tbl_col")}
      </button>
      <button type="button" className={`${SUB_BTN} text-red-600`} onClick={() => editor.chain().focus().deleteTable().run()}>
        <Trash2 size={14} /> {tt("tbl_delete")}
      </button>
    </div>
  );
}

/** The code block's language: "Avtomatik" guesses it, a choice is saved as language-xxx. */
function CodeLanguage({ editor, t }: { editor: Editor; t: (k: never) => string }) {
  const tt = t as unknown as (k: string) => string;
  const lang = ((editor.getAttributes("codeBlock").language as string | null) ?? "").toLowerCase();
  // An older or AI-written name (py, c++) shows as its language.
  const value = CODE_LANGUAGES.some((l) => l.value === lang) ? lang : (ALIASES[lang] ?? "");
  return (
    <label className={`${SUB_ROW} gap-1.5 px-2`}>
      {tt("tt_code_lang")}:
      <select
        value={value}
        onChange={(ev) => editor.chain().focus().updateAttributes("codeBlock", { language: ev.target.value || null }).run()}
        className="min-h-11 rounded-md border border-slate-200 bg-white px-2 text-sm text-slate-700 outline-none focus:border-brand-500 md:min-h-8"
      >
        <option value="">{tt("code_lang_auto")}</option>
        {CODE_LANGUAGES.map((l) => (
          <option key={l.value} value={l.value}>
            {l.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function EquationModal({
  latex,
  editing,
  onChange,
  onSubmit,
  onClose,
}: {
  latex: string;
  editing: boolean;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <Modal onClose={onClose}>
      <h3 className="text-sm font-semibold text-slate-800">{editing ? t("eq_edit") : t("eq_insert")}</h3>
      <p className="mt-1 text-xs text-slate-500">{t("eq_hint")}</p>
      <div className="mt-3">
        <MathInput value={latex} onChange={onChange} onSubmit={onSubmit} />
      </div>
      <ModalButtons onClose={onClose} onSubmit={onSubmit} submitLabel={editing ? t("update_btn") : t("insert_btn")} cancel={t("cancel")} />
    </Modal>
  );
}

function LinkModal({
  url,
  onChange,
  onSubmit,
  onClose,
}: {
  url: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <Modal onClose={onClose}>
      <h3 className="text-sm font-semibold text-slate-800">{t("link_title")}</h3>
      <input
        autoFocus
        value={url}
        onChange={(ev) => onChange(ev.target.value)}
        onKeyDown={(ev) => ev.key === "Enter" && onSubmit()}
        placeholder="https://…"
        className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-brand-500"
      />
      <ModalButtons onClose={onClose} onSubmit={onSubmit} submitLabel={t("insert_btn")} cancel={t("cancel")} />
    </Modal>
  );
}

function Modal({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    // Near the top on a phone: the math keyboard takes the bottom of the screen.
    <div className="fixed inset-0 z-50 grid items-start justify-items-center bg-black/40 p-4 pt-[8vh] sm:items-center sm:pt-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl" onClick={(ev) => ev.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

function ModalButtons({
  onClose,
  onSubmit,
  submitLabel,
  cancel,
}: {
  onClose: () => void;
  onSubmit: () => void;
  submitLabel: string;
  cancel: string;
}) {
  return (
    <div className="mt-4 flex justify-end gap-2">
      <button onClick={onClose} className="min-h-11 rounded-lg px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100 md:min-h-0">
        {cancel}
      </button>
      <button
        onClick={onSubmit}
        className="min-h-11 rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700 md:min-h-0"
      >
        {submitLabel}
      </button>
    </div>
  );
}
