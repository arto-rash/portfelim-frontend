"use client";

import { useLayoutEffect, useMemo, useRef } from "react";
import katex from "@/lib/katex";
import { useI18n } from "@/lib/i18n";

/**
 * A chemistry formula or equation typed as plain text — "2H2 + O2 -> 2H2O",
 * "Fe^3+", "N2 + 3H2 <=> 2NH3" — shown as it will look while typing (mhchem
 * \ce: upright letters, subscripts, charges, arrows). The chips put in what is
 * awkward to type; the text goes into \ce{…} in the field.
 */

/** The text inside a \ce{…} formula, or null for any other formula. */
export const chemText = (latex: string): string | null => {
  const m = /^\s*\\ce\s*\{([\s\S]*)\}\s*$/.exec(latex);
  return m ? m[1] : null;
};

const CHIPS: { label: string; insert: string }[] = [
  { label: "→", insert: " -> " },
  { label: "⇌", insert: " <=> " },
  { label: "→ t°", insert: " ->[t°] " },
  { label: "→ kat.", insert: " ->[kat.] " },
  { label: "↑", insert: " ^" },
  { label: "↓", insert: " v" },
  { label: "⁺", insert: "^+" },
  { label: "⁻", insert: "^-" },
  { label: "·", insert: " * " },
  { label: "(aq)", insert: "(aq)" },
  { label: "(g)", insert: "(g)" },
  { label: "(s)", insert: "(s)" },
  { label: "(l)", insert: "(l)" },
];

export function ChemModalBody({ text, onChange, onSubmit }: { text: string; onChange: (v: string) => void; onSubmit: () => void }) {
  const { t } = useI18n();
  const input = useRef<HTMLInputElement>(null);
  /** Where the cursor goes once a chip's text is in: set in the same render, so the next key lands after it. */
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (caret.current === null || !input.current) return;
    input.current.focus();
    input.current.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  }, [text]);
  const preview = useMemo(() => {
    if (!text.trim()) return "";
    try {
      return katex.renderToString(`\\ce{${text}}`, { throwOnError: false, displayMode: true });
    } catch {
      return "";
    }
  }, [text]);

  /** A chip's text at the cursor (or over the selection), the cursor after it. */
  const put = (insert: string) => {
    const el = input.current;
    const [a, b] = el ? [el.selectionStart ?? text.length, el.selectionEnd ?? text.length] : [text.length, text.length];
    caret.current = a + insert.length;
    onChange(text.slice(0, a) + insert + text.slice(b));
  };

  return (
    <div className="mt-3 space-y-3">
      <input
        ref={input}
        autoFocus
        value={text}
        onChange={(ev) => onChange(ev.target.value)}
        onKeyDown={(ev) => ev.key === "Enter" && onSubmit()}
        placeholder="2H2 + O2 -> 2H2O"
        spellCheck={false}
        autoCapitalize="off"
        autoCorrect="off"
        className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-base outline-none focus:border-brand-500"
      />
      <div className="flex flex-wrap gap-1.5">
        {CHIPS.map((c) => (
          <button key={c.label} type="button" onMouseDown={(ev) => ev.preventDefault()} onClick={() => put(c.insert)} className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 text-sm font-medium text-slate-700 hover:border-brand-400 hover:text-brand-700 md:min-h-8">
            {c.label}
          </button>
        ))}
      </div>
      <div className="min-h-14 overflow-x-auto rounded-lg bg-slate-50 px-3 py-2 text-center [&_.katex-display]:my-1">
        {preview ? <span dangerouslySetInnerHTML={{ __html: preview }} /> : <span className="text-xs text-slate-400">{t("chem_preview_empty")}</span>}
      </div>
      <p className="text-xs text-slate-500">{t("chem_hint")}</p>
    </div>
  );
}
