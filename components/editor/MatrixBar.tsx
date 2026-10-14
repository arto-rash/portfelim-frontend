"use client";

import { Minus, Plus } from "lucide-react";
import { useI18n } from "@/lib/i18n";
import type { MathFieldEl } from "./mathField";
import { resizeMatrix, type MatrixEdit } from "@/lib/matrixLatex";

/**
 * + / − row (at the bottom) and column (on the right) for the formula's
 * matrix, done on its LaTeX (lib/matrixLatex): MathLive's own commands act on
 * the whole formula when the caret is outside the matrix. Pressing a button
 * keeps the focus in the formula, so the phone's math keyboard stays open.
 */
export function MatrixBar({ field }: { field: () => MathFieldEl | null }) {
  const { t } = useI18n();
  const run = (edit: MatrixEdit) => {
    const mf = field();
    if (!mf) return;
    const next = resizeMatrix(mf.value, edit);
    if (next === mf.value) return;
    mf.value = next;
    mf.dispatchEvent(new Event("input", { bubbles: true }));
    // On to the first empty cell (a new one), so typing simply goes on.
    try {
      mf.executeCommand?.("moveToMathfieldStart");
      if (next.includes("\\placeholder")) mf.executeCommand?.("moveToNextPlaceholder");
      else mf.executeCommand?.("moveToMathfieldEnd");
    } catch {
      /* noop */
    }
  };
  const btn =
    "inline-flex min-h-11 items-center gap-1 rounded-md border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 hover:border-brand-400 md:min-h-8 md:px-2";
  return (
    <span contentEditable={false} className="flex flex-wrap gap-1 py-1" data-matrix-bar onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
      <button type="button" className={btn} onClick={() => run("addRow")}>
        <Plus size={14} /> {t("tbl_row")}
      </button>
      <button type="button" className={btn} onClick={() => run("addCol")}>
        <Plus size={14} /> {t("tbl_col")}
      </button>
      <button type="button" className={btn} onClick={() => run("removeRow")}>
        <Minus size={14} /> {t("tbl_row")}
      </button>
      <button type="button" className={btn} onClick={() => run("removeCol")}>
        <Minus size={14} /> {t("tbl_col")}
      </button>
    </span>
  );
}
