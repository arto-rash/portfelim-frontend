"use client";

import "katex/dist/katex.min.css";
import { memo, useEffect, useRef, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { Extension } from "@tiptap/core";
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
  Plus,
  Trash2,
} from "lucide-react";
import { MathInline } from "./editor/mathExtension";
import { MathInput } from "./MathInput";
import { looksLikeHtml, markupToEditorHtml } from "@/lib/examMarkup";
import { useI18n } from "@/lib/i18n";

type Props = {
  value: string;
  onChange: (value: string) => void;
  rows?: number;
  placeholder?: string;
  className?: string;
  compact?: boolean;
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

function RichFieldInner({ value, onChange, className, compact }: Props) {
  const { t } = useI18n();
  const [eq, setEq] = useState({ open: false, latex: "", editing: false });
  const [link, setLink] = useState({ open: false, url: "" });
  const [tableGrid, setTableGrid] = useState(false);
  // Toolbar is shown only while this field (editor or its toolbar) has focus,
  // so a page full of questions isn't a wall of toolbars.
  const [focused, setFocused] = useState(false);

  // Keep onChange in a ref so the editor always calls the latest one without the
  // component depending on its identity — lets us memo away sibling re-renders.
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const editor = useEditor({
    immediatelyRender: false,
    // No markdown auto-formatting: typing "`", "```", "- ", "> " etc. must NOT
    // transform the text (it surprised teachers and mangled formulas). All
    // formatting is explicit via the toolbar.
    enableInputRules: false,
    enablePasteRules: false,
    extensions: [
      // Code blocks keep a language ("language-python"), which the views and
      // exports highlight by.
      StarterKit.configure({ heading: false }),
      Underline,
      Link.configure({ openOnClick: false, autolink: false, HTMLAttributes: { rel: "noopener noreferrer" } }),
      Superscript,
      Subscript,
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      MathInline,
      ListEscape,
    ],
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

  if (!editor) return null;
  const e = editor;

  function openEquation() {
    const active = e.isActive("mathInline");
    setEq({ open: true, editing: active, latex: active ? (e.getAttributes("mathInline").latex as string) || "" : "" });
  }
  function submitEquation() {
    const latex = eq.latex.trim();
    if (latex) {
      if (eq.editing) e.chain().focus().updateAttributes("mathInline", { latex }).run();
      else e.chain().focus().insertContent({ type: "mathInline", attrs: { latex } }).run();
    }
    setEq((s) => ({ ...s, open: false }));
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

  return (
    <div
      className={className}
      onFocus={() => setFocused(true)}
      onBlur={(ev) => {
        if (!ev.currentTarget.contains(ev.relatedTarget as Node)) setFocused(false);
      }}
    >
      {focused && (
        <>
      {/* preventDefault on mousedown keeps the editor focused when a toolbar
          button is clicked (so the toolbar doesn't vanish mid-click). */}
      <div
        className="mb-1 flex flex-wrap items-center gap-0.5"
        onMouseDown={(ev) => ev.preventDefault()}
      >
        <Btn active={e.isActive("bold")} onClick={() => e.chain().focus().toggleBold().run()} title={t("tt_bold")}>
          <Bold size={15} />
        </Btn>
        <Btn active={e.isActive("italic")} onClick={() => e.chain().focus().toggleItalic().run()} title={t("tt_italic")}>
          <Italic size={15} />
        </Btn>
        <Btn
          active={e.isActive("superscript")}
          onClick={() => e.chain().focus().toggleSuperscript().run()}
          title={t("tt_sup")}
        >
          <SupIcon size={15} />
        </Btn>
        <Btn
          active={e.isActive("subscript")}
          onClick={() => e.chain().focus().toggleSubscript().run()}
          title={t("tt_sub")}
        >
          <SubIcon size={15} />
        </Btn>

        {!compact && (
          <>
            <Sep />
            <Btn
              active={e.isActive("underline")}
              onClick={() => e.chain().focus().toggleUnderline().run()}
              title={t("tt_underline")}
            >
              <UnderlineIcon size={15} />
            </Btn>
            <Btn
              active={e.isActive("strike")}
              onClick={() => e.chain().focus().toggleStrike().run()}
              title={t("tt_strike")}
            >
              <Strikethrough size={15} />
            </Btn>
            <Btn active={e.isActive("code")} onClick={() => e.chain().focus().toggleCode().run()} title={t("tt_code")}>
              <Code size={15} />
            </Btn>
            <Btn
              active={e.isActive("codeBlock")}
              onClick={() => e.chain().focus().toggleCodeBlock().run()}
              title={t("tt_code_block")}
            >
              <SquareCode size={15} />
            </Btn>
            <Sep />
            <Btn
              active={e.isActive("bulletList")}
              onClick={() => e.chain().focus().toggleBulletList().run()}
              title={t("tt_bullet")}
            >
              <List size={15} />
            </Btn>
            <Btn
              active={e.isActive("orderedList")}
              onClick={() => e.chain().focus().toggleOrderedList().run()}
              title={t("tt_ordered")}
            >
              <ListOrdered size={15} />
            </Btn>
            <Btn
              active={e.isActive("blockquote")}
              onClick={() => e.chain().focus().toggleBlockquote().run()}
              title={t("tt_quote")}
            >
              <Quote size={15} />
            </Btn>
            <Sep />
            <div className="relative">
              <Btn active={e.isActive("table")} onClick={() => setTableGrid((v) => !v)} title={t("tt_table")}>
                <TableIcon size={15} />
              </Btn>
              {tableGrid && (
                <TableGridPicker
                  onPick={(r, c) => {
                    e.chain().focus().insertTable({ rows: r, cols: c, withHeaderRow: true }).run();
                    setTableGrid(false);
                  }}
                  onClose={() => setTableGrid(false)}
                />
              )}
            </div>
            <Btn active={e.isActive("link")} onClick={openLink} title={t("tt_link")}>
              <Link2 size={15} />
            </Btn>
            <Btn onClick={() => e.chain().focus().setHorizontalRule().run()} title={t("tt_divider")}>
              <Minus size={15} />
            </Btn>
          </>
        )}
        <Sep />
        <Btn active={e.isActive("mathInline")} onClick={openEquation} title={t("tt_equation")}>
          <Sigma size={15} />
        </Btn>
      </div>

      {e.isActive("table") && <TableControls editor={e} t={t} />}
        </>
      )}

      <div className="rounded-lg border border-slate-200 focus-within:border-brand-500">
        <EditorContent editor={editor} />
      </div>

      {eq.open && (
        <EquationModal
          latex={eq.latex}
          editing={eq.editing}
          onChange={(latex) => setEq((s) => ({ ...s, latex }))}
          onSubmit={submitEquation}
          onClose={() => setEq((s) => ({ ...s, open: false }))}
        />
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
    a.className === b.className &&
    a.placeholder === b.placeholder,
);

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
      onClick={onClick}
      className={`grid h-7 w-7 place-items-center rounded ${
        active ? "bg-brand-100 text-brand-700" : "text-slate-600 hover:bg-slate-100"
      }`}
    >
      {children}
    </button>
  );
}

function Sep() {
  return <span className="mx-0.5 h-5 w-px bg-slate-200" />;
}

function TableGridPicker({ onPick, onClose }: { onPick: (r: number, c: number) => void; onClose: () => void }) {
  const [hover, setHover] = useState({ r: 1, c: 1 });
  const N = 8;
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function onDoc(ev: MouseEvent) {
      if (ref.current && !ref.current.contains(ev.target as Node)) onClose();
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [onClose]);
  return (
    <div
      ref={ref}
      className="absolute left-0 z-50 mt-1 rounded-lg border border-slate-200 bg-white p-2 shadow-lg"
      style={{ width: "max-content" }}
    >
      <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(8, 1rem)" }}>
        {Array.from({ length: N * N }).map((_, i) => {
          const r = Math.floor(i / N) + 1;
          const c = (i % N) + 1;
          const on = r <= hover.r && c <= hover.c;
          return (
            <button
              key={i}
              type="button"
              onMouseEnter={() => setHover({ r, c })}
              onClick={() => onPick(r, c)}
              className={`h-4 w-4 rounded-[2px] border ${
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

function TableControls({ editor, t }: { editor: Editor; t: (k: never) => string }) {
  const tt = t as unknown as (k: string) => string;
  const item = "flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium text-slate-600 hover:bg-white";
  return (
    <div
      className="mb-1 flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1"
      onMouseDown={(ev) => ev.preventDefault()}
    >
      <button type="button" className={item} onClick={() => editor.chain().focus().addRowAfter().run()}>
        <Plus size={13} /> {tt("tbl_row")}
      </button>
      <button type="button" className={item} onClick={() => editor.chain().focus().addColumnAfter().run()}>
        <Plus size={13} /> {tt("tbl_col")}
      </button>
      <button type="button" className={item} onClick={() => editor.chain().focus().deleteRow().run()}>
        <Minus size={13} /> {tt("tbl_row")}
      </button>
      <button type="button" className={item} onClick={() => editor.chain().focus().deleteColumn().run()}>
        <Minus size={13} /> {tt("tbl_col")}
      </button>
      <button
        type="button"
        className={`${item} text-red-600 hover:bg-white`}
        onClick={() => editor.chain().focus().deleteTable().run()}
      >
        <Trash2 size={13} /> {tt("tbl_delete")}
      </button>
    </div>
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
        <MathInput value={latex} onChange={onChange} />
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
    <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" onClick={onClose}>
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
      <button onClick={onClose} className="rounded-lg px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-100">
        {cancel}
      </button>
      <button
        onClick={onSubmit}
        className="rounded-lg bg-brand-600 px-3 py-1.5 text-sm font-semibold text-white hover:bg-brand-700"
      >
        {submitLabel}
      </button>
    </div>
  );
}
