"use client";

import { Minus, Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import type { MathFieldEl } from "./mathField";

/**
 * + / − row and column for the matrix the caret is in (MathLive's own menu is
 * off). Pressing a button keeps the focus in the formula, so the caret stays
 * in its cell and the phone's math keyboard stays open.
 */
export function MatrixBar({ field }: { field: () => MathFieldEl | null }) {
  const { t } = useI18n();
  const run = (cmd: string) => {
    const mf = field();
    if (!mf) return;
    const before = mf.value;
    try {
      mf.executeCommand?.(cmd);
      // The caret was outside the matrix (after it): MathLive then adds a line
      // to the whole formula, or does nothing. Undo, step into the matrix, do it there.
      if (mf.value === before || (mf.value.includes("\\displaylines") && !before.includes("\\displaylines"))) {
        mf.value = before;
        mf.executeCommand?.("moveToMathfieldStart");
        mf.executeCommand?.("moveToNextChar");
        mf.executeCommand?.(cmd);
      }
    } catch {
      /* caret not in a matrix */
    }
    mf.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const btn =
    "inline-flex min-h-11 items-center gap-1 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:border-brand-400 md:min-h-8 md:px-2";
  return (
    <span contentEditable={false} className="flex flex-wrap gap-1 py-1" data-matrix-bar onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
      <button type="button" className={btn} onClick={() => run("addRowAfter")}>
        <Plus size={14} /> {t("tbl_row")}
      </button>
      <button type="button" className={btn} onClick={() => run("addColumnAfter")}>
        <Plus size={14} /> {t("tbl_col")}
      </button>
      <button type="button" className={btn} onClick={() => run("removeRow")}>
        <Minus size={14} /> {t("tbl_row")}
      </button>
      <button type="button" className={btn} onClick={() => run("removeColumn")}>
        <Minus size={14} /> {t("tbl_col")}
      </button>
    </span>
  );
}
