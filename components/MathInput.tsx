"use client";

import { useEffect, useRef } from "react";
import { createMathField, focusAtEnd, hideKeyboard, type MathFieldEl } from "./editor/mathField";
import { MatrixBar } from "./editor/MatrixBar";
import { hasMatrix } from "@/lib/matrixLatex";

type Props = { value: string; onChange: (latex: string) => void; onSubmit?: () => void };

/**
 * Visual math editor (MathLive) — teachers type naturally: "/" makes a fraction,
 * "^" a power, "sqrt" a root, etc. The underlying value is LaTeX (stored + rendered
 * elsewhere with KaTeX). Loaded client-side only. Made like a formula edited in
 * the text (editor/mathField): on a phone the math keyboard opens, Return inserts.
 */
export function MathInput({ value, onChange, onSubmit }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<MathFieldEl | null>(null);
  const onChangeRef = useRef(onChange);
  const onSubmitRef = useRef(onSubmit);
  useEffect(() => {
    onChangeRef.current = onChange;
    onSubmitRef.current = onSubmit;
  });
  const initial = useRef(value);

  useEffect(() => {
    let active = true;
    createMathField(initial.current, {
      onCommit: () => onSubmitRef.current?.(),
      style: { width: "100%", fontSize: "1.4rem", padding: "6px 8px" },
    }).then((mf) => {
      if (!active || !containerRef.current) return;
      mf.addEventListener("input", () => onChangeRef.current(mf.value));
      containerRef.current.replaceChildren(mf);
      fieldRef.current = mf;
      focusAtEnd(mf);
    });
    return () => {
      active = false;
      // The math keyboard belongs to this field: it goes when the dialog does.
      hideKeyboard();
    };
  }, []);

  // Sync external changes (e.g. opening the modal on an existing equation).
  useEffect(() => {
    const mf = fieldRef.current;
    if (mf && mf.value !== value) mf.value = value;
  }, [value]);

  return (
    <div>
      {/* A matrix grows and shrinks here: + / − row and column. */}
      {hasMatrix(value) && <MatrixBar field={() => fieldRef.current} />}
      <div ref={containerRef} className="overflow-x-auto rounded-lg border border-slate-300 bg-white" />
    </div>
  );
}
