"use client";

import { useEffect, useRef } from "react";

/**
 * A function typed as it is written: MathLive shows "x²", "√x", a real
 * fraction, while the figure keeps the plain form the graph engine reads
 * ("x^2", "sqrt(x)", "(1)/(x-1)"). The buttons insert the pieces a keyboard
 * makes awkward.
 */

type Field = HTMLElement & {
  value: string;
  getValue: (format?: string) => string;
  setValue: (value: string, options?: { format?: string; silenceNotifications?: boolean }) => void;
  insert: (latex: string, options?: { focus?: boolean; selectionMode?: string }) => boolean;
  executeCommand: (command: string | [string, ...unknown[]]) => boolean;
  menuItems: unknown[];
  smartFence: boolean;
};

const BUTTONS: { label: string; latex: string; title: string }[] = [
  { label: "x²", latex: "#@^{2}", title: "x²" },
  { label: "xⁿ", latex: "#@^{#?}", title: "power" },
  { label: "√", latex: "\\sqrt{#0}", title: "square root" },
  { label: "a⁄b", latex: "\\frac{#@}{#?}", title: "fraction" },
  { label: "|x|", latex: "\\left|#0\\right|", title: "absolute value" },
  { label: "π", latex: "\\pi", title: "pi" },
  { label: "sin", latex: "\\sin\\left(#0\\right)", title: "sin" },
  { label: "cos", latex: "\\cos\\left(#0\\right)", title: "cos" },
  { label: "tan", latex: "\\tan\\left(#0\\right)", title: "tan" },
  { label: "ln", latex: "\\ln\\left(#0\\right)", title: "ln" },
  { label: "log", latex: "\\log\\left(#0\\right)", title: "log₁₀" },
  { label: "eˣ", latex: "e^{#0}", title: "exponential" },
];

/** MathLive's ASCII output into the engine's syntax: its operators, our names. */
export function fromAscii(ascii: string): string {
  return ascii
    .replace(/[⋅·×]/g, "*")
    .replace(/−/g, "-")
    .replace(/\bpi\b|π/g, "pi")
    .replace(/\s+/g, " ")
    .trim();
}

export function ExpressionInput({
  value,
  onChange,
  invalid = false,
  placeholder,
  compact = false,
  className,
}: {
  /** The engine's form, e.g. "x^2-4x+3". */
  value: string;
  onChange: (expr: string) => void;
  invalid?: boolean;
  placeholder?: string;
  /** A small field without the button row — for a curve's name. */
  compact?: boolean;
  /** The wrapper's width and place in its row, instead of the default. */
  className?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const field = useRef<Field | null>(null);
  const onChangeRef = useRef(onChange);
  const initial = useRef(value);
  /** The last value this field produced, so the sync below doesn't fight the typing. */
  const last = useRef(value);

  useEffect(() => {
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    let active = true;
    import("mathlive").then((mod) => {
      if (!active || !host.current) return;
      const MFE = (mod as { MathfieldElement?: { fontsDirectory: string | null; soundsDirectory: string | null } }).MathfieldElement;
      if (MFE) {
        MFE.fontsDirectory = "https://cdn.jsdelivr.net/npm/mathlive/dist/fonts/";
        MFE.soundsDirectory = null;
      }
      const mf = document.createElement("math-field") as Field;
      mf.setAttribute("math-virtual-keyboard-policy", "manual");
      if (placeholder) mf.setAttribute("placeholder", placeholder);
      mf.style.width = "100%";
      mf.style.fontSize = compact ? "0.95rem" : "1.15rem";
      mf.style.padding = "2px 6px";
      mf.style.border = "none";
      mf.style.setProperty("--contains-highlight-background-color", "transparent");
      mf.style.setProperty("--selection-background-color", "var(--brand-100)");
      try {
        mf.menuItems = [];
      } catch {
        /* older MathLive */
      }
      host.current.replaceChildren(mf);
      mf.setValue(initial.current, { format: "ascii-math", silenceNotifications: true });
      mf.addEventListener("input", () => {
        const expr = fromAscii(mf.getValue("ascii-math"));
        last.current = expr;
        onChangeRef.current(expr);
      });
      field.current = mf;
    });
    return () => {
      active = false;
    };
  }, [placeholder, compact]);

  // A value changed from outside (another control, an undo) is shown.
  useEffect(() => {
    const mf = field.current;
    if (mf && value !== last.current) {
      last.current = value;
      mf.setValue(value, { format: "ascii-math", silenceNotifications: true });
    }
  }, [value]);

  function insert(latex: string) {
    const mf = field.current;
    if (!mf) return;
    mf.focus();
    mf.insert(latex, { selectionMode: "placeholder" });
    mf.dispatchEvent(new Event("input"));
  }

  return (
    <div className={className ?? (compact ? "w-40 shrink-0" : "min-w-0 flex-1")}>
      <div
        ref={host}
        data-expression-input
        className={`${compact ? "min-h-[2rem]" : "min-h-[2.25rem]"} rounded border bg-white ${invalid ? "border-red-300" : "border-slate-200 focus-within:border-brand-500"}`}
      />
      {!compact && <div className="mt-1 flex flex-wrap gap-1">
        {BUTTONS.map((b) => (
          <button
            key={b.label}
            type="button"
            title={b.title}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => insert(b.latex)}
            className="min-w-[2rem] rounded border border-slate-200 bg-white px-1.5 py-0.5 text-xs text-slate-600 hover:border-brand-500 hover:text-brand-700"
          >
            {b.label}
          </button>
        ))}
      </div>}
    </div>
  );
}
