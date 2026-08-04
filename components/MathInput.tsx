"use client";

import { useEffect, useRef } from "react";

type Props = { value: string; onChange: (latex: string) => void };

type Field = HTMLElement & { value: string };

/**
 * Visual math editor (MathLive) — teachers type naturally: "/" makes a fraction,
 * "^" a power, "sqrt" a root, etc. The underlying value is LaTeX (stored + rendered
 * elsewhere with KaTeX). Loaded client-side only.
 */
export function MathInput({ value, onChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<Field | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const initial = useRef(value);

  useEffect(() => {
    let active = true;
    import("mathlive").then((mod) => {
      if (!active || !containerRef.current) return;
      const MFE = (mod as { MathfieldElement?: { fontsDirectory: string | null; soundsDirectory: string | null } })
        .MathfieldElement;
      if (MFE) {
        MFE.fontsDirectory = "https://cdn.jsdelivr.net/npm/mathlive/dist/fonts/";
        MFE.soundsDirectory = null;
      }
      const mf = document.createElement("math-field") as Field;
      mf.value = initial.current;
      mf.style.width = "100%";
      mf.style.fontSize = "1.4rem";
      mf.style.padding = "6px 8px";
      // Remove MathLive's grey "containing group" box and darken-on-select look.
      mf.style.setProperty("--contains-highlight-background-color", "transparent");
      mf.style.setProperty("--selection-background-color", "var(--brand-100)");
      // Drop MathLive's (untranslated) right-click/hamburger menu.
      try {
        (mf as unknown as { menuItems: unknown[] }).menuItems = [];
      } catch {
        /* noop */
      }
      mf.addEventListener("input", () => onChangeRef.current(mf.value));
      containerRef.current.replaceChildren(mf);
      fieldRef.current = mf;
      requestAnimationFrame(() => {
        mf.focus();
        // Place the caret at the end instead of selecting the whole expression.
        try {
          (mf as unknown as { executeCommand?: (cmd: string) => void }).executeCommand?.("moveToMathfieldEnd");
        } catch {
          /* noop */
        }
      });
    });
    return () => {
      active = false;
    };
  }, []);

  // Sync external changes (e.g. opening the modal on an existing equation).
  useEffect(() => {
    const mf = fieldRef.current;
    if (mf && mf.value !== value) mf.value = value;
  }, [value]);

  return <div ref={containerRef} className="rounded-lg border border-slate-300 bg-white" />;
}
